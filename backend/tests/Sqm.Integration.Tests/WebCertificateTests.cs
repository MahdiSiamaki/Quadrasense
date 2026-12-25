using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Sqm.Api.Operations;

namespace Sqm.Integration.Tests;

/// <summary>The end of the web address's certificate, read from a server that presents one (ADR-042).</summary>
public sealed class WebCertificateTests
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static WebCertificate Watch(string? address, TimeProvider? clock = null) =>
        new(address, clock ?? TimeProvider.System, NullLogger<WebCertificate>.Instance);

    [Fact]
    public async Task The_end_is_read_from_what_the_server_presents_and_stands_while_it_does_not_answer()
    {
        var first = new DateTimeOffset(2027, 1, 20, 18, 4, 0, TimeSpan.Zero);
        var second = first.AddYears(1);
        var clock = new MovableClock();
        using var door = new Door(first);
        using var watch = Watch(door.Address, clock);

        Assert.Equal(first, await watch.EndsAtAsync(Ct));

        // Renewed: seen within the hour, and not asked for again before it.
        door.Present(second);
        clock.Advance(TimeSpan.FromMinutes(59));
        Assert.Equal(first, await watch.EndsAtAsync(Ct));
        clock.Advance(TimeSpan.FromMinutes(2));
        Assert.Equal(second, await watch.EndsAtAsync(Ct));
        Assert.Equal(2, door.Shown);

        door.Dispose();
        clock.Advance(TimeSpan.FromHours(2));
        Assert.Equal(second, await watch.EndsAtAsync(Ct));
    }

    [Fact]
    public async Task A_front_door_that_is_not_there_yet_has_no_end_and_only_its_second_silence_is_a_warning()
    {
        var closed = new Door(DateTimeOffset.UtcNow.AddDays(10));
        var address = closed.Address;
        closed.Dispose();

        var clock = new MovableClock();
        var warnings = new Warnings();
        using var watch = new WebCertificate(address, clock, warnings);

        // The front door starts after this process, in compose as on a cluster.
        Assert.Null(await watch.EndsAtAsync(Ct));
        Assert.Equal(0, warnings.Count);

        clock.Advance(TimeSpan.FromMinutes(4));
        Assert.Null(await watch.EndsAtAsync(Ct));
        Assert.Equal(0, warnings.Count);

        clock.Advance(TimeSpan.FromMinutes(2));
        Assert.Null(await watch.EndsAtAsync(Ct));
        Assert.Equal(1, warnings.Count);
    }

    [Fact]
    public async Task Without_an_address_nothing_is_watched_and_a_wrong_one_is_refused_at_the_start()
    {
        using var none = Watch(null);
        Assert.Null(await none.EndsAtAsync(Ct));

        Assert.Throws<InvalidOperationException>(() => Watch("web"));
        Assert.Throws<InvalidOperationException>(() => Watch("web:https"));
        Assert.Throws<InvalidOperationException>(() => Watch(":8443"));
    }

    private sealed class Warnings : ILogger<WebCertificate>
    {
        public int Count { get; private set; }

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Count += logLevel >= LogLevel.Warning ? 1 : 0;
    }

    /// <summary>A server that does the handshake and nothing after it.</summary>
    private sealed class Door : IDisposable
    {
        private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
        private readonly CancellationTokenSource _stop = new();
        private X509Certificate2 _certificate;
        private int _shown;

        public Door(DateTimeOffset endsAt)
        {
            _certificate = Certificate(endsAt);
            _listener.Start();
            _ = AnswerAsync();
        }

        public string Address => $"127.0.0.1:{((IPEndPoint)_listener.LocalEndpoint).Port}";

        public int Shown => Volatile.Read(ref _shown);

        public void Present(DateTimeOffset endsAt) => Volatile.Write(ref _certificate, Certificate(endsAt));

        public void Dispose()
        {
            _stop.Cancel();
            _listener.Stop();
        }

        private async Task AnswerAsync()
        {
            while (!_stop.IsCancellationRequested)
            {
                try
                {
                    using var tcp = await _listener.AcceptTcpClientAsync(_stop.Token);
                    Interlocked.Increment(ref _shown);
                    await using var tls = new SslStream(tcp.GetStream());
                    await tls.AuthenticateAsServerAsync(new SslServerAuthenticationOptions
                    {
                        ServerCertificate = Volatile.Read(ref _certificate),
                    }, _stop.Token);
                }
                catch (Exception ex) when (ex is OperationCanceledException or IOException or SocketException
                    or ObjectDisposedException or System.Security.Authentication.AuthenticationException)
                {
                    // The other side read the certificate and hung up, or the test is over.
                }
            }
        }

        private static X509Certificate2 Certificate(DateTimeOffset endsAt)
        {
            using var key = RSA.Create(2048);
            var request = new CertificateRequest("CN=web", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            using var created = request.CreateSelfSigned(endsAt.AddYears(-3), endsAt);
            return X509CertificateLoader.LoadPkcs12(created.Export(X509ContentType.Pfx), null);
        }
    }
}
