using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography.X509Certificates;

namespace Sqm.Api.Operations;

/// <summary>When the certificate the web address shows people ends (ADR-042; ISMS service audit, row F2).</summary>
/// <remarks>
/// Read from the front door itself, by a TLS handshake, and not from the file: what nginx really presents is what a
/// browser refuses, also when somebody replaced the file and nginx never read it. Nothing is asked and nothing is
/// sent, and the certificate is not judged - a self-signed one ends on a day too.
/// </remarks>
public sealed partial class WebCertificate : IDisposable
{
    /// <summary>The setting that names the front door, as <c>host:port</c>. Empty: not watched, as on a developer's machine.</summary>
    public const string Setting = "Monitoring:WebCertificate";

    private static readonly TimeSpan Fresh = TimeSpan.FromHours(1);
    private static readonly TimeSpan Retry = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan Patience = TimeSpan.FromSeconds(5);

    private readonly (string Host, int Port)? _door;
    private readonly TimeProvider _clock;
    private readonly ILogger<WebCertificate> _logger;
    private readonly SemaphoreSlim _reading = new(1, 1);
    private DateTimeOffset _next = DateTimeOffset.MinValue;
    private DateTimeOffset? _endsAt;
    private bool _failedBefore;

    /// <summary>Creates the watch over <paramref name="address"/>, <c>host:port</c>.</summary>
    public WebCertificate(string? address, TimeProvider clock, ILogger<WebCertificate> logger)
    {
        _clock = clock;
        _logger = logger;

        if (string.IsNullOrWhiteSpace(address))
        {
            return;
        }

        var colon = address.LastIndexOf(':');
        _door = colon > 0 && ushort.TryParse(address.AsSpan(colon + 1), out var port) && port > 0
            ? (address[..colon], port)
            : throw new InvalidOperationException($"{Setting} must be host:port, as web:8443.");
    }

    [LoggerMessage(EventId = 4933, Level = LogLevel.Warning, Message = "The web address's certificate could not be read from {Host}:{Port}")]
    private partial void LogUnread(string host, int port, Exception exception);

    /// <summary>
    /// The certificate's last moment, from a reading at most an hour old; <see langword="null"/> when none was ever
    /// read. While the front door does not answer, the last reading stands.
    /// </summary>
    public async Task<DateTimeOffset?> EndsAtAsync(CancellationToken ct)
    {
        if (_door is not { } door)
        {
            return null;
        }

        await _reading.WaitAsync(ct).ConfigureAwait(false);

        try
        {
            if (_clock.GetUtcNow() < _next)
            {
                return _endsAt;
            }

            try
            {
                _endsAt = await ReadAsync(door.Host, door.Port, ct).ConfigureAwait(false);
                _next = _clock.GetUtcNow() + Fresh;
                _failedBefore = false;
            }
            catch (Exception ex) when (!ct.IsCancellationRequested
                && ex is SocketException or IOException or AuthenticationException or OperationCanceledException)
            {
                // Once is no news: the front door waits for this process, so the first look after a start finds nobody.
                if (_failedBefore)
                {
                    LogUnread(door.Host, door.Port, ex);
                }

                _failedBefore = true;
                _next = _clock.GetUtcNow() + Retry;
            }

            return _endsAt;
        }
        finally
        {
            _reading.Release();
        }
    }

    /// <inheritdoc />
    public void Dispose() => _reading.Dispose();

    private static async Task<DateTimeOffset?> ReadAsync(string host, int port, CancellationToken ct)
    {
        using var patience = CancellationTokenSource.CreateLinkedTokenSource(ct);
        patience.CancelAfter(Patience);

        using var tcp = new TcpClient();
        await tcp.ConnectAsync(host, port, patience.Token).ConfigureAwait(false);

        DateTimeOffset? endsAt = null;
        await using var tls = new SslStream(tcp.GetStream(), leaveInnerStreamOpen: false);
        try
        {
            await tls.AuthenticateAsClientAsync(new SslClientAuthenticationOptions
            {
                TargetHost = host,
                RemoteCertificateValidationCallback = (_, certificate, _, _) =>
                {
                    endsAt = certificate is X509Certificate2 shown ? shown.NotAfter.ToUniversalTime() : null;
                    return false;
                },
            }, patience.Token).ConfigureAwait(false);
        }
        catch (AuthenticationException) when (endsAt is not null)
        {
            // Refused on purpose, whoever signed it: the end it shows is all this connection was for.
        }

        return endsAt;
    }
}
