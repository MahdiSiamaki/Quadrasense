using System.Net;
using System.Net.Sockets;
using System.Security.Authentication;
using ClickHouse.Client.ADO;
using Npgsql;
using Sqm.Infrastructure.Operations;

namespace Sqm.Integration.Tests;

/// <summary>A one-shot program waits for a server that does not answer yet, and for nothing else.</summary>
public sealed class FirstAnswerTests
{
    private static readonly TimeSpan Soon = TimeSpan.FromMilliseconds(5);

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Silence_is_waited_out_and_said_once()
    {
        var said = new List<string>();
        var attempts = 0;

        await FirstAnswer.WaitAsync(_ => ++attempts < 4
            ? throw new NpgsqlException("Failed to connect", new SocketException((int)SocketError.ConnectionRefused))
            : Task.CompletedTask, TimeSpan.FromMinutes(1), Soon, said.Add, Ct);

        Assert.Equal(4, attempts);
        Assert.Equal(["Failed to connect"], said);
    }

    [Fact]
    public async Task Silence_is_not_borne_for_ever()
    {
        var attempts = 0;

        await Assert.ThrowsAsync<SocketException>(() => FirstAnswer.WaitAsync(_ =>
        {
            attempts++;
            throw new SocketException((int)SocketError.TimedOut);
        }, TimeSpan.FromMilliseconds(50), Soon, _ => { }, Ct));

        Assert.True(attempts > 1, "it did not try again");
    }

    [Theory]
    [InlineData(PostgresErrorCodes.InvalidPassword, false)]
    [InlineData(PostgresErrorCodes.InvalidCatalogName, false)]
    [InlineData(PostgresErrorCodes.CannotConnectNow, true)] // "the database system is starting up"
    public void An_answer_ends_the_waiting_unless_it_says_wait(string code, bool silence) =>
        Assert.Equal(silence, FirstAnswer.IsSilence(new PostgresException("no", "FATAL", "FATAL", code)));

    [Fact]
    public void A_certificate_nobody_trusts_is_an_answer() =>
        Assert.False(FirstAnswer.IsSilence(new HttpRequestException("The SSL connection could not be established",
            new AuthenticationException("The remote certificate is invalid"))));

    [Fact]
    public async Task Both_drivers_are_heard_not_answering()
    {
        // A port that was free a moment ago, so nobody listens there.
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();

        await using var postgres = new NpgsqlConnection($"Host=127.0.0.1;Port={port};Username=x;Password=x;Timeout=3");
        await using var clickHouse = new ClickHouseConnection($"Host=127.0.0.1;Port={port};Username=x;Password=x");

        var one = await Record.ExceptionAsync(() => postgres.OpenAsync(Ct));
        var other = await Record.ExceptionAsync(() => clickHouse.OpenAsync(Ct));

        Assert.True(FirstAnswer.IsSilence(one), one?.ToString());
        Assert.True(FirstAnswer.IsSilence(other), other?.ToString());
    }
}
