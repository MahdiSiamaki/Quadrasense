using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using Sqm.Application.Audit;
using Sqm.Infrastructure.Audit;

namespace Sqm.Integration.Tests;

/// <summary>
/// The syslog client against real sockets on this machine: TLS with an internal CA, plain TCP, UDP
/// (ADR-028). No database, so these run in CI too.
/// </summary>
public sealed class SyslogClientTests : IDisposable
{
    private readonly string _caFile = Path.Combine(Path.GetTempPath(), $"sqm-syslog-ca-{Guid.NewGuid():N}.pem");
    private readonly X509Certificate2 _server;

    public SyslogClientTests()
    {
        // A certificate for "localhost" that is its own CA: what an internal CA's leaf amounts to here.
        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest("CN=localhost", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        var names = new SubjectAlternativeNameBuilder();
        names.AddDnsName("localhost");
        request.CertificateExtensions.Add(names.Build());
        request.CertificateExtensions.Add(new X509BasicConstraintsExtension(true, false, 0, true));
        request.CertificateExtensions.Add(new X509KeyUsageExtension(
            X509KeyUsageFlags.DigitalSignature | X509KeyUsageFlags.KeyEncipherment | X509KeyUsageFlags.KeyCertSign, true));
        request.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension([new Oid("1.3.6.1.5.5.7.3.1")], false));

        using var created = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(1));
        _server = X509CertificateLoader.LoadPkcs12(created.Export(X509ContentType.Pfx), null);
        File.WriteAllText(_caFile, created.ExportCertificatePem());
    }

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public void Dispose()
    {
        _server.Dispose();
        File.Delete(_caFile);
    }

    private static SyslogOptions Options(int port, SyslogProtocol protocol, string host = "localhost",
        string? ca = null, SyslogFraming framing = SyslogFraming.OctetCounting) => new()
    {
        Host = host,
        Port = port,
        Protocol = protocol,
        Framing = framing,
        TrustedCaPath = ca,
        // No test here waits for it to run out. Five seconds were too few for a handshake while a starved runner
        // started everything at once (the pipeline's image, 2026-12-24).
        Timeout = TimeSpan.FromSeconds(30),
    };

    [Fact]
    public async Task Over_tls_the_collector_receives_each_message_octet_counted()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;

        var received = ReceiveTlsAsync(listener, expected: 2);

        await using (var client = new SyslogClient(Options(port, SyslogProtocol.Tls, ca: _caFile)))
        {
            await client.SendAsync(["first سلام", "second"], Ct);
        }

        Assert.Equal(["first سلام", "second"], await received);
    }

    /// <summary>
    /// A collector busy elsewhere reads late, and still gets every message - the batch the client counted as sent
    /// before it closed. Closed abruptly while data it never read was waiting - a TLS 1.3 server's session tickets
    /// - the client's socket sent a reset, and a reset lets the receiver throw away what it had not read yet: the
    /// test above failed that way under the load of the full runs of 2026-11-29.
    /// </summary>
    [Fact]
    public async Task A_collector_that_reads_late_still_gets_every_message()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;

        var received = ReceiveTlsAsync(listener, expected: 2, readAfter: TimeSpan.FromSeconds(1));

        await using (var client = new SyslogClient(Options(port, SyslogProtocol.Tls, ca: _caFile)))
        {
            await client.SendAsync(["first", "second"], Ct);
        }

        Assert.Equal(["first", "second"], await received);
    }

    [Fact]
    public async Task A_certificate_for_another_name_is_refused()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        _ = AcceptTlsQuietlyAsync(listener);

        await using var client = new SyslogClient(Options(port, SyslogProtocol.Tls, host: "127.0.0.1", ca: _caFile));

        await Assert.ThrowsAsync<IOException>(() => client.SendAsync(["refused"], Ct));
        Assert.False(client.IsConnected);
    }

    [Fact]
    public async Task A_certificate_from_a_ca_nobody_named_is_refused()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        _ = AcceptTlsQuietlyAsync(listener);

        await using var client = new SyslogClient(Options(port, SyslogProtocol.Tls));

        await Assert.ThrowsAsync<IOException>(() => client.SendAsync(["refused"], Ct));
    }

    [Fact]
    public async Task A_collector_that_is_not_there_is_an_io_failure_not_a_hang()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();

        await using var client = new SyslogClient(Options(port, SyslogProtocol.Tcp));

        await Assert.ThrowsAsync<IOException>(() => client.SendAsync(["nobody"], Ct));
    }

    [Fact]
    public async Task Over_plain_tcp_line_feed_framing_ends_each_message()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;

        var received = Task.Run(async () =>
        {
            using var socket = await listener.AcceptTcpClientAsync(Ct);
            using var reader = new StreamReader(socket.GetStream(), Encoding.UTF8);
            return new[] { await reader.ReadLineAsync(Ct) ?? string.Empty, await reader.ReadLineAsync(Ct) ?? string.Empty };
        }, Ct);

        await using (var client = new SyslogClient(Options(port, SyslogProtocol.Tcp, framing: SyslogFraming.LineFeed)))
        {
            await client.SendAsync(["one", "two"], Ct);
        }

        Assert.Equal(["one", "two"], await received);
    }

    [Fact]
    public async Task Over_udp_each_message_is_one_datagram()
    {
        using var collector = new UdpClient(new IPEndPoint(IPAddress.Loopback, 0));
        var port = ((IPEndPoint)collector.Client.LocalEndPoint!).Port;

        await using (var client = new SyslogClient(Options(port, SyslogProtocol.Udp, host: "127.0.0.1")))
        {
            await client.SendAsync(["datagram"], Ct);
        }

        var datagram = await collector.ReceiveAsync(Ct);
        Assert.Equal("datagram", Encoding.UTF8.GetString(datagram.Buffer));
    }

    private async Task<string[]> ReceiveTlsAsync(TcpListener listener, int expected, TimeSpan? readAfter = null)
    {
        using var socket = await listener.AcceptTcpClientAsync(Ct);
        await using var tls = new SslStream(socket.GetStream());
        await tls.AuthenticateAsServerAsync(_server, false, System.Security.Authentication.SslProtocols.Tls12 | System.Security.Authentication.SslProtocols.Tls13, false);

        if (readAfter is { } delay)
        {
            await Task.Delay(delay, Ct);
        }

        var messages = new List<string>();
        var buffer = new List<byte>();
        var chunk = new byte[4096];

        while (messages.Count < expected)
        {
            var read = await tls.ReadAsync(chunk, Ct);
            if (read == 0)
            {
                break;
            }

            buffer.AddRange(chunk.AsSpan(0, read).ToArray());

            // RFC 6587 octet counting: digits, a space, that many bytes.
            while (true)
            {
                var space = buffer.IndexOf((byte)' ');
                if (space < 0)
                {
                    break;
                }

                var length = int.Parse(Encoding.ASCII.GetString(buffer.GetRange(0, space).ToArray()), System.Globalization.CultureInfo.InvariantCulture);
                if (buffer.Count < space + 1 + length)
                {
                    break;
                }

                messages.Add(Encoding.UTF8.GetString(buffer.GetRange(space + 1, length).ToArray()));
                buffer.RemoveRange(0, space + 1 + length);
            }
        }

        return [.. messages];
    }

    private async Task AcceptTlsQuietlyAsync(TcpListener listener)
    {
        try
        {
            using var socket = await listener.AcceptTcpClientAsync(Ct);
            await using var tls = new SslStream(socket.GetStream());
            await tls.AuthenticateAsServerAsync(_server);
        }
        catch (Exception ex) when (ex is IOException or System.Security.Authentication.AuthenticationException
            or ObjectDisposedException or SocketException or OperationCanceledException)
        {
            // The client walks away mid-handshake; that is what these tests want.
        }
    }
}
