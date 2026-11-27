using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Sqm.Application.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// The audit chain in a running API (ADR-028): entries sealed by the background service and written to
/// stdout as they are, and the routes that report on it.
/// </summary>
[Collection("AuditChain")]
public sealed class AuditChainServiceTests
    : IClassFixture<IdentityFixture>, IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string Password = "Vx9-quiet-owl-lantern";
    private static readonly string Key = Convert.ToBase64String(new byte[32]);

    private readonly IdentityFixture _fixture;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly CapturingLogs _logs = new();
    private readonly List<long> _users = [];

    public AuditChainServiceTests(IdentityFixture fixture, WebApplicationFactory<Program> factory)
    {
        _fixture = fixture;
        _factory = factory;
    }

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public ValueTask InitializeAsync() => ValueTask.CompletedTask;

    public async ValueTask DisposeAsync()
    {
        foreach (var id in _users)
        {
            await _fixture.DeleteUserAsync(id);
        }
    }

    private void SkipWithoutDatabase()
    {
        if (!_fixture.IsAvailable)
        {
            Assert.Skip(_fixture.UnavailableReason ?? "no database");
        }
    }

    private WebApplicationFactory<Program> Host(bool sealing) =>
        _factory.WithWebHostBuilder(host =>
        {
            host.UseSetting("Auth:TwoStep:SecretKey", Key);
            host.UseSetting("Auth:TwoStep:RequiredForEveryone", "false");
            host.UseSetting("Auth:Captcha:Enabled", "false");
            host.UseSetting("Audit:SealingEnabled", sealing ? "true" : "false");
            host.UseSetting("Audit:SealInterval", "00:00:01");
            host.ConfigureServices(services => services.AddSingleton<ILoggerProvider>(_logs));
        });

    private async Task<string> CreateAsync(params string[] roles)
    {
        var username = IdentityFixture.UniqueUsername("chain");
        _users.Add(await _fixture.Users.CreateAsync(
            new NewUser(username, "Test Person", null, null, null, roles, MustChangePassword: false),
            Password, "tests", IdentityFixture.Context, Ct));
        return username;
    }

    [Fact]
    public async Task A_new_entry_is_sealed_within_seconds_and_written_to_stdout_with_its_seal()
    {
        SkipWithoutDatabase();
        var marker = "audit-stdout-" + Guid.NewGuid().ToString("N");

        using var host = Host(sealing: true);
        using var client = host.CreateClient();

        await _fixture.Audit.WriteAsync(new AuditEntry(
            ActorName: "tests", Action: "test.audit_stdout", Category: AuditCategory.System,
            Outcome: AuditOutcome.Success, CorrelationId: marker), Ct);

        string? line = null;
        for (var i = 0; i < 100 && line is null; i++)
        {
            await Task.Delay(200, Ct);
            line = _logs.Lines
                .Where(l => l.Category == "Sqm.Audit" && l.EventId == 4900
                    && l.Message.Contains(marker, StringComparison.Ordinal))
                .Select(l => l.Message)
                .FirstOrDefault();
        }

        Assert.NotNull(line);

        var sealedSeq = await _fixture.ScalarAsync<long>("""
            SELECT s.seq FROM audit.seal s JOIN audit.event e ON e.id = s.entry_id
            WHERE s.source = 'event' AND e.correlation_id = @marker
            """, ("marker", marker));
        Assert.True(sealedSeq > 0);

        // The line carries the entry as JSON, its place in the chain and its seal.
        var json = JsonDocument.Parse(line[line.IndexOf('{', StringComparison.Ordinal)..]).RootElement;
        Assert.Equal(sealedSeq, json.GetProperty("seq").GetInt64());
        Assert.Equal(64, json.GetProperty("mac").GetString()!.Length);
        Assert.Equal(marker, json.GetProperty("correlationId").GetString());
    }

    [Fact]
    public async Task An_auditor_reads_and_checks_the_chain_and_only_an_administrator_resends()
    {
        SkipWithoutDatabase();
        var auditor = await CreateAsync("auditor");
        var admin = await CreateAsync("administrator");

        using var host = Host(sealing: false);

        using (var browser = new Browser(host))
        {
            using var login = await browser.PostAsync("/api/v1/auth/login", new { username = auditor, password = Password });
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);

            using var verify = await browser.PostAsync("/api/v1/audit/integrity/verify", new { });
            Assert.Equal(HttpStatusCode.OK, verify.StatusCode);
            var checkedChain = await verify.Content.ReadFromJsonAsync<JsonElement>(Ct);
            Assert.Equal("intact", checkedChain.GetProperty("status").GetString());

            using var integrity = await browser.GetAsync("/api/v1/audit/integrity");
            Assert.Equal(HttpStatusCode.OK, integrity.StatusCode);

            using var export = await browser.GetAsync("/api/v1/audit/export");
            var state = await export.Content.ReadFromJsonAsync<JsonElement>(Ct);
            Assert.False(state.GetProperty("enabled").GetBoolean());
            Assert.Equal("off", state.GetProperty("target").GetString());

            using var resend = await browser.PostAsync("/api/v1/audit/export/resend", new { fromSeq = 1 });
            Assert.Equal(HttpStatusCode.Forbidden, resend.StatusCode);
        }

        using (var browser = new Browser(host))
        {
            using var login = await browser.PostAsync("/api/v1/auth/login", new { username = admin, password = Password });
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);

            using var nothing = await browser.PostAsync("/api/v1/audit/export/resend", new { fromSeq = 0 });
            Assert.Equal(HttpStatusCode.BadRequest, nothing.StatusCode);

            using var resend = await browser.PostAsync("/api/v1/audit/export/resend", new { fromSeq = 1 });
            Assert.Equal(HttpStatusCode.OK, resend.StatusCode);
            Assert.Equal(1, (await resend.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("fromSeq").GetInt64());
        }
    }

    /// <summary>Every log line, kept in memory.</summary>
    private sealed class CapturingLogs : ILoggerProvider
    {
        public ConcurrentQueue<(string Category, int EventId, string Message)> Queue { get; } = new();

        public IEnumerable<(string Category, int EventId, string Message)> Lines => Queue;

        public ILogger CreateLogger(string categoryName) => new Logger(categoryName, Queue);

        public void Dispose()
        {
        }

        private sealed class Logger(string category, ConcurrentQueue<(string, int, string)> queue) : ILogger
        {
            public IDisposable? BeginScope<TState>(TState state)
                where TState : notnull => null;

            public bool IsEnabled(LogLevel logLevel) => true;

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
                Func<TState, Exception?, string> formatter) =>
                queue.Enqueue((category, eventId.Id, formatter(state, exception)));
        }
    }
}
