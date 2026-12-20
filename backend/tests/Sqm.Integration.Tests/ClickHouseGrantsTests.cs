using System.Collections.Concurrent;
using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Sqm.Application.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// The deployed ClickHouse users' grants (deploy/compose/clickhouse/users.xml, ADR-031), on a throwaway
/// server started from that file by tools/clickhouse-grants-drill.sh.
/// </summary>
/// <remarks>
/// <para>
/// Every statement kind the worker and the API issue, run as the user that issues it, and the refusals
/// each user must get. Then the API itself, pointed at that server as <c>sqm_app</c>, asked every route it
/// has: a grant missing anywhere shows as a refusal in its log.
/// </para>
/// <para>
/// Skipped unless <c>SQM_TEST_CLICKHOUSE_GRANTS</c> names the server: the development server's users carry
/// no grants, because the rest of this suite creates databases of its own as them.
/// </para>
/// </remarks>
public sealed class ClickHouseGrantsTests
    : IClassFixture<IdentityFixture>, IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string Password = "Vx9-quiet-owl-lantern";

    private static readonly string? Server = Environment.GetEnvironmentVariable("SQM_TEST_CLICKHOUSE_GRANTS");
    private static readonly string? Secret = Environment.GetEnvironmentVariable("SQM_TEST_CLICKHOUSE_GRANTS_PASSWORD");

    private readonly IdentityFixture _fixture;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _http = new(new HttpClientHandler { UseProxy = false }) { Timeout = TimeSpan.FromSeconds(30) };
    private readonly List<long> _users = [];
    private readonly List<long> _roles = [];

    public ClickHouseGrantsTests(IdentityFixture fixture, WebApplicationFactory<Program> factory)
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

        foreach (var id in _roles) await _fixture.DeleteRoleAsync(id);
        _http.Dispose();
    }

    private static void SkipWithoutTheServer()
    {
        if (string.IsNullOrEmpty(Server) || string.IsNullOrEmpty(Secret))
        {
            Assert.Skip("needs a ClickHouse started from the deployed users file: bash tools/clickhouse-grants-drill.sh");
        }
    }

    /// <summary>Runs one statement as a user; the server's answer when it refuses.</summary>
    private async Task<(bool Ok, string Answer)> RunAsync(string user, string sql, string? session = null)
    {
        var address = $"{Server}/?user={user}&password={Uri.EscapeDataString(Secret!)}&database=sqm"
            + (session is null ? string.Empty : $"&session_id={session}");
        using var response = await _http.PostAsync(address, new StringContent(sql, Encoding.UTF8, "text/plain"), Ct);
        return (response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync(Ct));
    }

    private async Task AllowedAsync(string user, string sql, string? session = null)
    {
        var (ok, answer) = await RunAsync(user, sql, session);
        Assert.True(ok, $"{user} was refused: {sql}\n{answer}");
    }

    private async Task RefusedAsync(string user, string sql)
    {
        var (ok, answer) = await RunAsync(user, sql);
        Assert.False(ok, $"{user} was allowed: {sql}");
        Assert.True(answer.Contains("ACCESS_DENIED", StringComparison.Ordinal) || answer.Contains("Not enough privileges", StringComparison.Ordinal),
            $"{user} failed for another reason than a grant: {sql}\n{answer}");
    }

    // ======================================================================= the worker

    [Fact]
    public async Task The_worker_can_do_everything_a_load_and_a_refresh_do()
    {
        SkipWithoutTheServer();
        const string w = "sqm_ingest";
        var probe = "grants_probe_" + Guid.NewGuid().ToString("N")[..8];

        await AllowedAsync(w, "SELECT count() FROM sqm.tac_all");
        await AllowedAsync(w, "SHOW TABLES FROM sqm");
        await AllowedAsync(w, "INSERT INTO sqm.tac_active (singleton, version_id, activated_at) VALUES (1, 999999, now())");
        await AllowedAsync(w, "ALTER TABLE sqm.tac_active DELETE WHERE version_id = 999999");
        await AllowedAsync(w, "ALTER TABLE sqm.tac_all DROP PARTITION 999999");
        await AllowedAsync(w, "ALTER TABLE sqm.tac_radio REPLACE PARTITION 999999 FROM sqm.tac_radio_staging");
        await AllowedAsync(w, "TRUNCATE TABLE sqm.tac_radio_staging");
        await AllowedAsync(w, "OPTIMIZE TABLE sqm.tac_active");
        await AllowedAsync(w, "SYSTEM STOP MERGES sqm.tac_active");
        await AllowedAsync(w, "SYSTEM START MERGES sqm.tac_active");

        // A mart refresh: build beside, swap, drop.
        await AllowedAsync(w, $"CREATE TABLE sqm.{probe}_a (x UInt8, y UInt8) ENGINE = MergeTree ORDER BY x");
        await AllowedAsync(w, $"CREATE TABLE sqm.{probe}_b AS sqm.{probe}_a");
        await AllowedAsync(w, $"INSERT INTO sqm.{probe}_b SELECT 1, 1");
        await AllowedAsync(w, $"ALTER TABLE sqm.{probe}_b UPDATE y = 2 WHERE x = 1");
        await AllowedAsync(w, $"EXCHANGE TABLES sqm.{probe}_a AND sqm.{probe}_b");
        await AllowedAsync(w, $"DROP TABLE sqm.{probe}_a");
        await AllowedAsync(w, $"DROP TABLE sqm.{probe}_b");

        var session = Guid.NewGuid().ToString("N");
        await AllowedAsync(w, "CREATE TEMPORARY TABLE probe_keys (k UInt64)", session);
        await AllowedAsync(w, "KILL QUERY WHERE query_id = 'no-such-query' ASYNC");

        foreach (var table in new[] { "parts", "tables", "query_log", "server_settings", "processes", "merges" })
        {
            await AllowedAsync(w, $"SELECT count() FROM system.{table}");
        }
    }

    [Fact]
    public async Task The_worker_changes_no_tables_shape_and_touches_no_other_database()
    {
        SkipWithoutTheServer();
        const string w = "sqm_ingest";

        await RefusedAsync(w, "ALTER TABLE sqm.tac_active ADD COLUMN probe UInt8");
        await RefusedAsync(w, "CREATE DATABASE grants_probe_db");
        await RefusedAsync(w, "DROP DATABASE sqm");
        await RefusedAsync(w, "CREATE TABLE default.grants_probe (x UInt8) ENGINE = Memory");
        await RefusedAsync(w, "GRANT SELECT ON sqm.* TO sqm_app");
    }

    // ======================================================================= the API

    [Fact]
    public async Task The_api_reads_sqm_and_writes_only_the_active_tac_version()
    {
        SkipWithoutTheServer();
        const string a = "sqm_app";

        await AllowedAsync(a, "SELECT count() FROM sqm.tac_all");
        await AllowedAsync(a, "SHOW TABLES FROM sqm");
        await AllowedAsync(a, "INSERT INTO sqm.tac_active (singleton, version_id, activated_at) VALUES (1, 999997, now())");
        await AllowedAsync(a, "KILL QUERY WHERE query_id = 'no-such-query' ASYNC");

        foreach (var table in new[] { "parts", "tables", "processes" })
        {
            await AllowedAsync(a, $"SELECT count() FROM system.{table}");
        }
    }

    [Fact]
    public async Task The_api_changes_nothing_else()
    {
        SkipWithoutTheServer();
        const string a = "sqm_app";

        await RefusedAsync(a, "INSERT INTO sqm.tac_all (version_id) VALUES (1)");
        await RefusedAsync(a, "ALTER TABLE sqm.tac_all DROP PARTITION 999999");
        await RefusedAsync(a, "ALTER TABLE sqm.tac_active DELETE WHERE version_id = 999997");
        await RefusedAsync(a, "TRUNCATE TABLE sqm.tac_radio_staging");
        await RefusedAsync(a, "OPTIMIZE TABLE sqm.tac_active");
        await RefusedAsync(a, "CREATE TABLE sqm.grants_probe (x UInt8) ENGINE = Memory");
        await RefusedAsync(a, "DROP TABLE sqm.tac_active");
        await RefusedAsync(a, "SYSTEM STOP MERGES sqm.tac_active");
    }

    // ======================================================================= the migrator

    [Fact]
    public async Task The_migrator_changes_shapes_in_sqm_and_nowhere_else()
    {
        SkipWithoutTheServer();
        const string m = "sqm_migrator";
        var probe = "grants_probe_" + Guid.NewGuid().ToString("N")[..8];

        await AllowedAsync(m, $"CREATE TABLE sqm.{probe} (x UInt8) ENGINE = MergeTree ORDER BY x");
        await AllowedAsync(m, $"ALTER TABLE sqm.{probe} ADD COLUMN y UInt8");
        await AllowedAsync(m, $"DROP TABLE sqm.{probe}");

        await RefusedAsync(m, "CREATE DATABASE grants_probe_db");
        await RefusedAsync(m, "CREATE TABLE default.grants_probe (x UInt8) ENGINE = Memory");
    }

    // ======================================================================= every route, as sqm_app

    [Fact]
    public async Task Every_route_of_the_api_answers_as_sqm_app_without_a_refused_privilege()
    {
        SkipWithoutTheServer();
        if (!_fixture.IsAvailable)
        {
            Assert.Skip(_fixture.UnavailableReason ?? "no database");
        }

        // Synthetic delivery on the disposable grants server. Exercise reads beyond the
        // no-snapshot and no-catalogue shortcuts of the live routes.
        foreach (var insert in new[]
        {
            "tac_all (version_id,tac,manufacturer,modelName,deviceType) VALUES (9,'35085748','Fixture','Sample','Smartphone')",
            "tac_active (singleton,version_id,activated_at) VALUES (1,9,now()+60)",
            "tac_radio (version_id,tac,lte) VALUES (9,'35085748',1)",
            "binding_event (seq,data_date,msisdn,imsi,imei,label) VALUES (1,'2026-03-01',9121234567,432110123456789,'35085748123456','add')",
            "binding_current (msisdn,imsi,imei,active,last_change_seq,last_change_date) VALUES (9121234567,432110123456789,'35085748123456',1,1,'2026-03-01')",
            "agg_change_summary_daily (seq,data_date,added,rows_total) VALUES (1,'2026-03-01',1,1)",
            "agg_kpi_daily (seq,data_date,active_bindings,distinct_subscribers,distinct_devices,distinct_sims) VALUES (1,'2026-03-01',1,1,1,1)",
            "mart_ready (seq,completed_at,statements) VALUES (1,now(),1)",
            "risk_run (run_id,as_of,tac_version_id,state,chunks,updated_at) VALUES (1,'2026-03-01',9,'published',1,now())",
            "planning_run (run_id,as_of_seq,as_of_date,tac_version_id,state,chunks,updated_at) VALUES (1,1,'2026-03-01',9,'published',1,now())",
            "planning_number (run_id,chunk,msisdn,handsets,bindings) VALUES (1,0,9121234567,1,1)",
        })
            await AllowedAsync("sqm_ingest", "INSERT INTO sqm." + insert);

        var admin = IdentityFixture.UniqueUsername("grants");
        _users.Add(await _fixture.Users.CreateAsync(
            new NewUser(admin, "Test Person", null, null, null, ["administrator"], MustChangePassword: false),
            Password, "tests", IdentityFixture.Context, Ct));

        var logs = new RefusalLog();
        var port = new Uri(Server!).Port;
        using var host = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("ClickHouse:ConnectionString",
                $"Host=localhost;Port={port};Database=sqm;Username=sqm_app;Password={Secret}");
            builder.UseSetting("Auth:TwoStep:SecretKey", Convert.ToBase64String(new byte[32]));
            builder.UseSetting("Auth:TwoStep:RequiredForEveryone", "false");
            builder.UseSetting("Auth:Captcha:Enabled", "false");
            builder.ConfigureServices(services => services.AddSingleton<ILoggerProvider>(logs));
        });

        using var browser = new Browser(host);
        using (var login = await browser.PostAsync("/api/v1/auth/login", new { username = admin, password = Password }))
        {
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        }

        // Every GET route the API maps under /api/v1, a route value filled with 1: what it reads, it reads
        // as sqm_app with published snapshots.
        var routes = host.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetMetadata<Microsoft.AspNetCore.Routing.HttpMethodMetadata>()?.HttpMethods.Contains("GET") == true)
            .Select(e => "/" + e.RoutePattern.RawText!.TrimStart('/'))
            .Where(r => r.StartsWith("/api/v1/", StringComparison.Ordinal))
            .Distinct(StringComparer.Ordinal)
            .Select(r => System.Text.RegularExpressions.Regex.Replace(r, @"\{[^}]+\}", "1", System.Text.RegularExpressions.RegexOptions.None, TimeSpan.FromSeconds(1)))
            .ToList();

        Assert.True(routes.Count > 50, $"only {routes.Count} routes found");

        var answers = new List<string>();
        foreach (var route in routes)
        {
            using var response = await browser.GetAsync(route);
            if (route == "/api/v1/monitoring/snapshot")
            {
                // A failed probe deliberately stays a 200 with a partial result. A status
                // code alone cannot prove the deployed user may read the catalogue.
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync(Ct));
                var store = body.RootElement.GetProperty("databases").EnumerateArray()
                    .Single(d => d.GetProperty("engine").GetString() == "ClickHouse");
                Assert.Equal("ok", store.GetProperty("status").GetString());
                Assert.True(store.GetProperty("info").GetProperty("tableCount").GetInt64() > 0);
            }
            answers.Add($"{(int)response.StatusCode} {route}");
        }

        var code = "explorer." + Guid.NewGuid().ToString("N")[..10];
        _roles.Add(await _fixture.Roles.CreateRoleAsync(code, "Restricted", string.Empty,
            [Permissions.ExplorerQuery, Permissions.LookupSubscriber], "tests", IdentityFixture.Context, Ct));
        var limited = IdentityFixture.UniqueUsername("subset");
        _users.Add(await _fixture.Users.CreateAsync(
            new NewUser(limited, "Test Person", null, null, null, [code], MustChangePassword: false),
            Password, "tests", IdentityFixture.Context, Ct));
        using var analyst = new Browser(host);
        using var signedIn = await analyst.PostAsync("/api/v1/auth/login", new { username = limited, password = Password });
        Assert.Equal(HttpStatusCode.OK, signedIn.StatusCode);
        using var permitted = await analyst.PostAsync("/api/v1/explorer/entity", new { identifier = "09121234567" });
        Assert.Equal(HttpStatusCode.OK, permitted.StatusCode);
        using var summary = JsonDocument.Parse(await permitted.Content.ReadAsStringAsync(Ct));
        Assert.Equal(1, summary.RootElement.GetProperty("handsets").GetInt64());
        foreach (var identifier in new[] { "432110123456789", "35085748123456" })
        {
            using var refused = await analyst.PostAsync("/api/v1/explorer/entity", new { identifier });
            Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
        }

        Assert.True(logs.Refusals.IsEmpty,
            "refused a privilege:\n" + string.Join("\n", logs.Refusals.Take(10)) + "\nanswers:\n" + string.Join("\n", answers.Where(a => a.StartsWith('5'))));
    }

    /// <summary>Every log line that says ClickHouse refused a privilege.</summary>
    private sealed class RefusalLog : ILoggerProvider
    {
        public ConcurrentQueue<string> Refusals { get; } = new();

        public ILogger CreateLogger(string categoryName) => new Logger(Refusals);

        public void Dispose()
        {
        }

        private sealed class Logger(ConcurrentQueue<string> refusals) : ILogger
        {
            public IDisposable? BeginScope<TState>(TState state)
                where TState : notnull => null;

            public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Warning;

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
                Func<TState, Exception?, string> formatter)
            {
                var text = formatter(state, exception) + " " + exception;
                if (text.Contains("ACCESS_DENIED", StringComparison.Ordinal) || text.Contains("Not enough privileges", StringComparison.Ordinal))
                {
                    refusals.Enqueue(text.Length > 400 ? text[..400] : text);
                }
            }
        }
    }
}
