using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Application.Planning;
using Sqm.Application.Sql;
using Sqm.Infrastructure.ClickHouse;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Integration.Tests;

/// <summary>
/// A scratch database on the real ClickHouse, with the planning migrations applied as they ship, for the
/// tests of the planning run. Dropped with the test.
/// </summary>
internal sealed class PlanningScratch(string prefix) : IAsyncDisposable
{
    private const string Endpoint = "http://localhost:18123/";
    private const string User = "sqm_ingest";
    private const string Password = "sqm_dev";

    private static readonly string[] Migrations =
    [
        "022_binding_history.sql", "029_tac_radio.sql", "030_planning_snapshot.sql", "031_planning_lifecycle.sql",
        "032_planning_figures_and_model_index.sql", "037_planning_counting_method.sql", "039_imei_pairs.sql", "040_sim_slots.sql",
    ];

    private readonly HttpClient _http = new(new SocketsHttpHandler { PooledConnectionIdleTimeout = TimeSpan.FromSeconds(5) })
    {
        Timeout = TimeSpan.FromMinutes(2),
    };

    public string Database { get; } = prefix + Guid.NewGuid().ToString("N")[..12];

    /// <summary>Why the test cannot run here, or null.</summary>
    public string? Unavailable { get; private set; }

    /// <summary>Creates the database and lets the test fill it. The catalogue goes into tac_all as version 1.</summary>
    public async Task CreateAsync(Func<Task> fill)
    {
        _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes($"{User}:{Password}")));

        try
        {
            if (await QueryAsync("EXISTS TABLE sqm.binding_event") != "1")
            {
                Unavailable = "ClickHouse is up but has no sqm schema to copy";
                return;
            }

            await QueryAsync($"CREATE DATABASE {Database}");
            foreach (var table in new[] { "binding_event", "binding_current", "binding_by_imei", "tac_all", "tac_active", "tac_vendor_map", "agg_tac_population", "mart_ready" })
            {
                await QueryAsync($"CREATE TABLE {Database}.{table} AS sqm.{table}");
            }

            await QueryAsync($"CREATE MATERIALIZED VIEW {Database}.mv_by_imei TO {Database}.binding_by_imei AS SELECT imei, msisdn, imsi, active, last_change_seq, last_change_date FROM {Database}.binding_current");
            foreach (var migration in Migrations)
            {
                var text = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "Migrations", "analytics", migration));
                foreach (var statement in SqlScript.Split(text.Replace("sqm.", Database + ".", StringComparison.Ordinal)))
                {
                    await QueryAsync(statement);
                }
            }

            await QueryAsync($"INSERT INTO {Database}.tac_active (singleton, version_id, activated_at) VALUES (1, 1, now64(3))");
            await QueryAsync($"CREATE VIEW {Database}.tac AS SELECT * FROM {Database}.tac_all WHERE version_id = 1");
            await fill();
        }
        catch (HttpRequestException ex)
        {
            Unavailable = $"no ClickHouse at {Endpoint}: {ex.Message}";
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (Unavailable is null)
        {
            await QueryAsync($"DROP DATABASE IF EXISTS {Database}");
        }

        _http.Dispose();
    }

    public ClickHouseIngestionStore Store() => new(Connection, new Factory(), NullLogger<ClickHouseIngestionStore>.Instance);

    public ClickHousePlanningReader Reader() => new(Connection, new Factory());

    /// <summary>Reads the catalogue's radio profiles, as the worker does before it plans.</summary>
    public async Task ParseCatalogueAsync(CancellationToken ct) =>
        await new ClickHouseTacVersionStore(Connection, new Factory(), NullLogger<ClickHouseTacVersionStore>.Instance).ParseRadioAsync(1, ct);

    /// <summary>A run that has its rules and no chunk yet.</summary>
    public async Task<PlanningRun> PlanAsync(PlanningOptions options, CancellationToken ct)
    {
        await ParseCatalogueAsync(ct);

        var inputs = await Store().ReadPlanningInputsAsync(ct);
        Assert.True(inputs.Ready, inputs.NotReadyReason);
        return await Store().PlanPlanningRunAsync(inputs, options, ct);
    }

    /// <summary>A run with every chunk written, and not published.</summary>
    public async Task<PlanningRun> BuildAsync(PlanningOptions options, CancellationToken ct)
    {
        var run = await PlanAsync(options, ct);
        while (run.Next() is { } next)
        {
            run = await Store().BuildPlanningChunkAsync(run, next.Table, next.Chunk, options, ct);
        }

        return run;
    }

    /// <summary>One value, or the lines of an answer in TSVRaw.</summary>
    public async Task<string> QueryAsync(string sql)
    {
        using var response = await _http.PostAsync(
            Endpoint, new StringContent(sql, Encoding.UTF8, "text/plain"), TestContext.Current.CancellationToken);
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);

        return response.IsSuccessStatusCode ? body.Trim() : throw new InvalidOperationException($"ClickHouse refused: {body}");
    }

    /// <summary>The rows of a query, each row's columns joined by a bar.</summary>
    public async Task<string[]> LinesAsync(string columns, string rest) =>
        (await QueryAsync($"SELECT concatWithSeparator('|', {columns}) {rest} FORMAT TSVRaw"))
        .Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);

    /// <summary>A binding: its row of current state, and its row of the history.</summary>
    public static (string Current, string History) Binding(
        long msisdn, long imsi, string imei, string from, string to, bool active, bool dump = false) => (
        string.Create(CultureInfo.InvariantCulture, $"({msisdn}, {imsi}, '{imei}', {(active ? 1 : 0)}, 1, '{to}')"),
        string.Create(CultureInfo.InvariantCulture,
            $"({(dump ? "0" : from[..4] + from[5..7])}, {msisdn}, {imsi}, '{imei}', {(dump ? 1 : 0)}, '{from}', '{to}', 1, {(active ? 0 : 1)}, [])"));

    /// <summary>Writes the bindings, and one delivery of 1 May 2026 whose history is done.</summary>
    public async Task WriteAsync(IReadOnlyCollection<(string Current, string History)> bindings)
    {
        await QueryAsync($"INSERT INTO {Database}.binding_current (msisdn, imsi, imei, active, last_change_seq, last_change_date) VALUES {string.Join(", ", bindings.Select(b => b.Current))}");
        await QueryAsync($"INSERT INTO {Database}.binding_history (month, msisdn, imsi, imei, in_dump, first_date, last_date, adds, removes, events) VALUES {string.Join(", ", bindings.Select(b => b.History))}");
        await QueryAsync($"INSERT INTO {Database}.binding_history_day (data_date, state, events, updated_at) VALUES ('2026-05-01', 'done', 1, now64(3))");
        await QueryAsync($"INSERT INTO {Database}.binding_event (seq, data_date, msisdn, imsi, imei, label) VALUES (1, '2026-05-01', 9120000101, 432110000001001, '35100001000101', 'add')");
    }

    private IOptions<ClickHouseOptions> Connection => Options.Create(new ClickHouseOptions
    {
        ConnectionString = $"Host=localhost;Port=18123;Database={Database};Username={User};Password={Password}",
    });

    private sealed class Factory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => ClickHouseTestHttp.Client(TimeSpan.FromMinutes(2));
    }
}
