using Microsoft.Extensions.Options;
using Sqm.Application.Audit;

namespace Sqm.Api.Audit;

/// <summary>
/// Seals new audit entries every few seconds, checks the whole chain hourly, and writes every sealed
/// entry to stdout as a JSON line (ADR-028).
/// </summary>
/// <remarks>
/// Runs in every API replica; an advisory lock lets one seal at a time. The worker writes import
/// entries and seals none: the API seals both tables, so the key lives in one kind of process.
/// </remarks>
public sealed partial class AuditChainService : BackgroundService
{
    /// <summary>Entries sealed per transaction.</summary>
    public const int Batch = 500;

    private static readonly TimeSpan SweepInterval = TimeSpan.FromHours(1);

    [LoggerMessage(EventId = 4900, Level = LogLevel.Information,
        Message = "Audit {Seq} {Action} by {Actor}: {Outcome} {Entry}")]
    private static partial void LogEntry(
        ILogger logger, long seq, string action, string actor, string outcome, string entry);

    [LoggerMessage(EventId = 4901, Level = LogLevel.Warning,
        Message = "The audit trail is not sealed: this server has no key (Auth:TwoStep:SecretKey)")]
    private static partial void LogNoKey(ILogger logger);

    [LoggerMessage(EventId = 4902, Level = LogLevel.Warning, Message = "Sealing audit entries failed")]
    private static partial void LogSealFailed(ILogger logger, Exception exception);

    [LoggerMessage(EventId = 4910, Level = LogLevel.Critical,
        Message = "The audit trail has been altered at seal {Seq}: {Problem}")]
    private static partial void LogBroken(ILogger logger, long? seq, string? problem);

    [LoggerMessage(EventId = 4911, Level = LogLevel.Information,
        Message = "Audit chain intact: {SealedCount} entries sealed, {Unsealed} waiting, {Unverifiable} under another key")]
    private static partial void LogIntact(ILogger logger, long sealedCount, long unsealed, long unverifiable);

    private readonly IAuditChainStore _store;
    private readonly AuditChainMonitor _monitor;
    private readonly AuditOptions _options;
    private readonly ILogger<AuditChainService> _logger;
    private readonly ILogger _stdout;

    /// <summary>Creates the service.</summary>
    public AuditChainService(
        IAuditChainStore store,
        AuditChainMonitor monitor,
        IOptions<AuditOptions> options,
        ILogger<AuditChainService> logger,
        ILoggerFactory loggers)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(loggers);

        _store = store;
        _monitor = monitor;
        _options = options.Value;
        _logger = logger;

        // Its own category, so a log collector can route the audit stream apart from the rest.
        _stdout = loggers.CreateLogger("Sqm.Audit");
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (_monitor.Key is not { } key || _monitor.KeyId is not { } keyId)
        {
            LogNoKey(_logger);
            await RecordUnavailableAsync(stoppingToken).ConfigureAwait(false);
            return;
        }

        // The whole trail on the first round - what came before the chain, or before this process -
        // then the last day each few seconds and the whole trail again hourly.
        var nextSweep = DateTimeOffset.UtcNow;
        var nextCheck = DateTimeOffset.UtcNow.AddMinutes(1);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var everything = DateTimeOffset.UtcNow >= nextSweep;
                await SealAllAsync(key, keyId, everything, stoppingToken).ConfigureAwait(false);

                if (everything)
                {
                    nextSweep = DateTimeOffset.UtcNow + SweepInterval;
                }

                if (DateTimeOffset.UtcNow >= nextCheck)
                {
                    var result = await _monitor.VerifyAsync(TimeSpan.Zero, stoppingToken).ConfigureAwait(false);
                    Report(result);
                    nextCheck = DateTimeOffset.UtcNow + _options.VerifyInterval;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogSealFailed(_logger, ex);
            }

            try
            {
                await Task.Delay(_options.SealInterval, stoppingToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    private async Task SealAllAsync(byte[] key, string keyId, bool everything, CancellationToken ct)
    {
        while (true)
        {
            var sealedEntries = await _store.SealPendingAsync(key, keyId, everything, Batch, ct)
                .ConfigureAwait(false);

            // Another replica holds the lock this round.
            if (sealedEntries is null)
            {
                return;
            }

            var writing = _stdout.IsEnabled(LogLevel.Information);

            foreach (var entry in sealedEntries)
            {
                _monitor.Saw(entry.Seq);

                if (writing)
                {
                    var line = AuditChain.Describe(entry);
                    LogEntry(_stdout, entry.Seq, entry.Entry.Action, entry.Entry.Actor, entry.Entry.Outcome, line);
                }
            }

            if (sealedEntries.Count < Batch)
            {
                return;
            }
        }
    }

    private void Report(AuditIntegrity result)
    {
        if (result.Status == AuditIntegrityStatus.Broken)
        {
            LogBroken(_logger, result.FirstBrokenSeq, result.Problem);
        }
        else
        {
            LogIntact(_logger, result.Sealed, result.Unsealed, result.Unverifiable);
        }
    }

    private async Task RecordUnavailableAsync(CancellationToken ct)
    {
        try
        {
            await _monitor.VerifyAsync(TimeSpan.Zero, ct).ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogSealFailed(_logger, ex);
        }
    }
}
