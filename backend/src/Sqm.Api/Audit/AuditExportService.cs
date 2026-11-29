using Microsoft.Extensions.Options;
using Sqm.Application.Audit;
using Sqm.Infrastructure.Audit;

namespace Sqm.Api.Audit;

/// <summary>
/// Sends every sealed audit entry to the SOC's syslog collector, in order, moving the cursor only after
/// each batch was written (MCI red line §2-4 row 1; ADR-028).
/// </summary>
/// <remarks>
/// Off until <c>Audit:Syslog:Host</c> is set. One replica sends at a time, by an advisory lock. While
/// the collector cannot be reached the entries wait in the database - nothing is dropped - and once it
/// has been down for <see cref="SyslogOptions.AlertAfter"/> the administrators are told (ADR-029).
/// </remarks>
public sealed partial class AuditExportService : BackgroundService
{
    private static readonly TimeSpan Idle = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan ReplaceIdleConnectionAfter = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan LongestBackoff = TimeSpan.FromMinutes(1);

    [LoggerMessage(EventId = 4920, Level = LogLevel.Information, Message = "Sending the audit trail to {Target}")]
    private partial void LogStarting(string target);

    [LoggerMessage(EventId = 4921, Level = LogLevel.Warning,
        Message = "The audit trail could not be sent to {Target}; retrying in {Delay}")]
    private partial void LogFailed(string target, TimeSpan delay, Exception exception);

    private readonly IAuditChainStore _store;
    private readonly SyslogOptions _options;
    private readonly ILogger<AuditExportService> _logger;

    /// <summary>Creates the service.</summary>
    public AuditExportService(
        IAuditChainStore store, IOptions<AuditOptions> options, ILogger<AuditExportService> logger)
    {
        ArgumentNullException.ThrowIfNull(options);

        _store = store;
        _options = options.Value.Syslog;
        _logger = logger;
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.IsConfigured)
        {
            return;
        }

        var target = _options.Describe();
        LogStarting(target);

        await using var client = new SyslogClient(_options);
        var hostname = string.IsNullOrWhiteSpace(_options.Hostname) ? Environment.MachineName : _options.Hostname;
        var lastWrite = DateTimeOffset.UtcNow;
        var backoff = TimeSpan.FromSeconds(5);

        while (!stoppingToken.IsCancellationRequested)
        {
            TimeSpan wait;

            try
            {
                // A connection idle this long is replaced, so a collector that went away without
                // closing it is found by the handshake rather than by writes it silently swallows.
                if (client.IsConnected && DateTimeOffset.UtcNow - lastWrite > ReplaceIdleConnectionAfter)
                {
                    await client.DisconnectAsync().ConfigureAwait(false);
                }

                var sent = await _store.ExportNextAsync(
                    _options.BatchSize,
                    (batch, ct) => client.SendAsync(
                        [.. batch.Select(e => SyslogMessage.Format(e, _options, hostname))], ct),
                    stoppingToken).ConfigureAwait(false);

                if (sent is null)
                {
                    // Another replica is sending.
                    wait = TimeSpan.FromSeconds(10);
                }
                else if (sent == 0)
                {
                    // Nothing to send: still connect, so "unreachable" is known before there is
                    // something to lose.
                    var wasConnected = client.IsConnected;
                    await client.ConnectAsync(stoppingToken).ConfigureAwait(false);

                    if (!wasConnected)
                    {
                        lastWrite = DateTimeOffset.UtcNow;
                        await _store.RecordExportReachableAsync(stoppingToken).ConfigureAwait(false);
                    }

                    wait = Idle;
                }
                else
                {
                    lastWrite = DateTimeOffset.UtcNow;
                    wait = sent == _options.BatchSize ? TimeSpan.Zero : Idle;
                }

                backoff = TimeSpan.FromSeconds(5);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                await client.DisconnectAsync().ConfigureAwait(false);

                try
                {
                    await _store.RecordExportFailureAsync(ex.Message, stoppingToken).ConfigureAwait(false);
                }
                catch (Exception recordFailure) when (recordFailure is not OperationCanceledException)
                {
                    // The database being down is reported by everything else that uses it.
                }

                LogFailed(target, backoff, ex);
                wait = backoff;
                backoff = TimeSpan.FromTicks(Math.Min(backoff.Ticks * 2, LongestBackoff.Ticks));
            }

            if (wait > TimeSpan.Zero)
            {
                try
                {
                    await Task.Delay(wait, stoppingToken).ConfigureAwait(false);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }
        }
    }
}
