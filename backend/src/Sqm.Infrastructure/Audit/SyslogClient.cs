using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography.X509Certificates;
using Sqm.Application.Audit;

namespace Sqm.Infrastructure.Audit;

/// <summary>A connection to a syslog collector: TLS, TCP or UDP (ADR-028).</summary>
/// <remarks>
/// <para>
/// Written here rather than taken from a logging library, because what matters is the one thing a
/// logging sink does not offer: knowing whether a batch was written, so the cursor moves only after
/// it was. A failed write throws, and the batch is sent again.
/// </para>
/// <para>
/// What TCP cannot tell: a collector that vanished without closing the connection still accepts
/// writes into the operating system's buffer for a while. Entries written into such a connection are
/// lost to the collector while the cursor moves on - which is why the connection is replaced after
/// it has been idle, why every message carries the chain's sequence number so a collector can see a
/// gap, and why an administrator can send everything again from any entry.
/// </para>
/// </remarks>
public sealed class SyslogClient : IAsyncDisposable
{
    private readonly SyslogOptions _options;
    private TcpClient? _tcp;
    private UdpClient? _udp;
    private Stream? _stream;

    /// <summary>Creates a client; nothing is connected until the first send.</summary>
    public SyslogClient(SyslogOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        _options = options;
    }

    /// <summary>Whether a connection is open.</summary>
    public bool IsConnected => _stream is not null || _udp is not null;

    /// <summary>Connects, if not connected.</summary>
    public async Task ConnectAsync(CancellationToken ct)
    {
        if (IsConnected)
        {
            return;
        }

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(_options.Timeout);

        if (_options.Protocol == SyslogProtocol.Udp)
        {
            var udp = new UdpClient();
            udp.Connect(_options.Host!, _options.EffectivePort);
            _udp = udp;
            return;
        }

        var tcp = new TcpClient { NoDelay = true };

        try
        {
            await tcp.ConnectAsync(_options.Host!, _options.EffectivePort, timeout.Token).ConfigureAwait(false);
            tcp.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.KeepAlive, true);

            Stream stream = tcp.GetStream();

            if (_options.Protocol == SyslogProtocol.Tls)
            {
                var tls = new SslStream(stream, leaveInnerStreamOpen: false);
                await tls.AuthenticateAsClientAsync(TlsOptions(), timeout.Token).ConfigureAwait(false);
                stream = tls;
            }

            _tcp = tcp;
            _stream = stream;
        }
        catch
        {
            tcp.Dispose();
            throw;
        }
    }

    /// <summary>Writes every message, framed, and returns once they are written.</summary>
    /// <exception cref="IOException">The collector could not be reached or closed the connection.</exception>
    public async Task SendAsync(IReadOnlyList<string> messages, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(messages);

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(_options.Timeout);

        try
        {
            await ConnectAsync(ct).ConfigureAwait(false);

            foreach (var message in messages)
            {
                var frame = SyslogMessage.Frame(message, _options.Protocol, _options.Framing);

                if (_udp is not null)
                {
                    await _udp.SendAsync(frame, timeout.Token).ConfigureAwait(false);
                }
                else
                {
                    await _stream!.WriteAsync(frame, timeout.Token).ConfigureAwait(false);
                }
            }

            if (_stream is not null)
            {
                await _stream.FlushAsync(timeout.Token).ConfigureAwait(false);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            await DisconnectAsync().ConfigureAwait(false);
            throw new IOException($"Sending to {_options.Describe()} failed: {ex.Message}", ex);
        }
    }

    /// <summary>Closes the connection; the next send opens a new one.</summary>
    /// <remarks>
    /// Closed gracefully: TLS's close_notify, then the socket's sending side, then whatever the collector still
    /// sends - a TLS 1.3 server's session tickets, its own close_notify - read and dropped until it closes, or
    /// the timeout. Closed at once with such data unread, the socket sends a reset instead, and a reset lets the
    /// collector throw away what it received and had not read yet: the batch this client had just counted as
    /// sent. Found as a test that failed under load (SyslogClientTests, 2026-11-29).
    /// </remarks>
    public async Task DisconnectAsync()
    {
        if (_stream is not null)
        {
            await CloseGracefullyAsync(_stream, _tcp).ConfigureAwait(false);
            await _stream.DisposeAsync().ConfigureAwait(false);
            _stream = null;
        }

        _tcp?.Dispose();
        _tcp = null;
        _udp?.Dispose();
        _udp = null;
    }

    /// <inheritdoc />
    public async ValueTask DisposeAsync() => await DisconnectAsync().ConfigureAwait(false);

    private async Task CloseGracefullyAsync(Stream stream, TcpClient? tcp)
    {
        using var timeout = new CancellationTokenSource(_options.Timeout);

        try
        {
            if (stream is SslStream tls)
            {
                await tls.ShutdownAsync().ConfigureAwait(false);
            }

            tcp?.Client.Shutdown(SocketShutdown.Send);

            var drain = new byte[4096];
            while (await stream.ReadAsync(drain, timeout.Token).ConfigureAwait(false) > 0)
            {
            }
        }
        catch (Exception ex) when (ex is IOException or SocketException or OperationCanceledException
            or ObjectDisposedException or InvalidOperationException or AuthenticationException)
        {
            // A collector already gone, or one that keeps the connection open past the timeout: closed as it is.
        }
    }

    private SslClientAuthenticationOptions TlsOptions()
    {
        var options = new SslClientAuthenticationOptions
        {
            TargetHost = _options.Host,
            EnabledSslProtocols = SslProtocols.Tls12 | SslProtocols.Tls13,
            CertificateRevocationCheckMode = X509RevocationMode.NoCheck,
        };

        if (!string.IsNullOrWhiteSpace(_options.ClientCertificatePath))
        {
            var certificate = X509Certificate2.CreateFromPemFile(
                _options.ClientCertificatePath, _options.ClientKeyPath);
            options.ClientCertificates = [certificate];
        }

        if (!string.IsNullOrWhiteSpace(_options.TrustedCaPath))
        {
            var authority = X509CertificateLoader.LoadCertificateFromFile(_options.TrustedCaPath);

            // The collector's certificate must chain to this CA and name the host: an internal CA the
            // system does not trust, trusted for this connection only and for nothing else.
            options.RemoteCertificateValidationCallback = (_, certificate, _, errors) =>
            {
                if (certificate is null || errors.HasFlag(SslPolicyErrors.RemoteCertificateNameMismatch)
                    || errors.HasFlag(SslPolicyErrors.RemoteCertificateNotAvailable))
                {
                    return false;
                }

                using var chain = new X509Chain();
                chain.ChainPolicy.TrustMode = X509ChainTrustMode.CustomRootTrust;
                chain.ChainPolicy.CustomTrustStore.Add(authority);
                chain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;

                return chain.Build(new X509Certificate2(certificate));
            };
        }

        return options;
    }
}
