using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using Sqm.Api.Operations;
using Sqm.Application.Operations;
using Sqm.Infrastructure.Operations;

namespace Sqm.Integration.Tests;

public sealed class MonitoringArchiveTests(IdentityFixture fixture) : IClassFixture<IdentityFixture>, IAsyncDisposable
{
    private readonly Guid _instance = Guid.NewGuid();

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static string OwnerConnection =>
        Environment.GetEnvironmentVariable("SQM_TEST_POSTGRES")
        ?? "Host=localhost;Port=15432;Database=sqm;Username=sqm;Password=sqm_dev";

    public async ValueTask DisposeAsync()
    {
        if (fixture.IsAvailable) await RemoveAsync(_instance);
    }

    /// <summary>
    /// Made-up readings must not stay in the development database's own charts. The application's role
    /// cannot delete them, which is the point of the table, so the owner does.
    /// </summary>
    internal static async Task RemoveAsync(Guid instance)
    {
        await using var connection = new NpgsqlConnection(OwnerConnection);
        await connection.OpenAsync(CancellationToken.None);
        await using var command = new NpgsqlCommand("""
            DELETE FROM ops.monitor_event WHERE instance_id = @instance;
            DELETE FROM ops.monitor_sample WHERE instance_id = @instance;
            """, connection);
        command.Parameters.AddWithValue("instance", instance);
        await command.ExecuteNonQueryAsync(CancellationToken.None);
    }

    private async Task<PostgresMonitoringStore> OpenAsync()
    {
        if (!fixture.IsAvailable) Assert.Skip(fixture.UnavailableReason ?? "no database");
        await using var connection = await fixture.DataSource.OpenAsync(Ct);
        await using var check = new NpgsqlCommand("""
            SELECT has_table_privilege('ops.monitor_sample', 'INSERT,SELECT')
                AND NOT has_table_privilege('ops.monitor_sample', 'UPDATE,DELETE,TRUNCATE')
                AND NOT has_table_privilege('ops.monitor_event', 'UPDATE,DELETE,TRUNCATE')
            """, connection);
        Assert.True((bool)(await check.ExecuteScalarAsync(Ct))!);
        return new PostgresMonitoringStore(fixture.DataSource);
    }

    private sealed class LostReply(IMonitoringWriter inner) : IMonitoringWriter
    {
        public int Attempts { get; private set; }

        public async Task AppendAsync(Guid instance, IReadOnlyList<OperationalEvent> events,
            IReadOnlyList<ResourceReading> samples, CancellationToken ct)
        {
            await inner.AppendAsync(instance, events, samples, ct);
            if (++Attempts == 1) throw new IOException("lost commit response");
        }
    }

    [Fact]
    public async Task RestartAndLostCommitReplyKeepEachIdTimeAndOriginalRun()
    {
        var database = await OpenAsync();
        using var dir = new TemporaryJournal();
        var at = DateTimeOffset.FromUnixTimeMilliseconds(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
        var ids = Enumerable.Range(0, 513).Select(_ => Guid.NewGuid()).ToArray();
        var sample = Guid.NewGuid();
        Guid origin;
        using (var offline = new MonitoringBuffer(dir.Path))
        {
            origin = offline.Status().Instance;
            foreach (var id in ids)
                Assert.True(offline.Add(new OperationalEvent(id, at, "http", "info", "fixture", "GET", 200, 1)));
            Assert.True(offline.Add(new ResourceReading(sample, at, 1, 200, 100, 1, "os", 400, 200, [])));
        }

        try
        {
            using var restart = new MonitoringBuffer(dir.Path);
            Assert.NotEqual(origin, restart.Status().Instance);
            Assert.Equal(ids.Length + 1, restart.Status().Pending);
            var store = new LostReply(database);
            using var writer = new MonitoringWriter(restart, store, TimeProvider.System, NullLogger<MonitoringWriter>.Instance);
            await writer.StartAsync(Ct);
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(Ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(30));
            while (restart.Status().Pending != 0) await Task.Delay(20, timeout.Token);
            await writer.StopAsync(Ct);
            Assert.Equal(4, store.Attempts);
            Assert.Empty(Directory.GetFiles(dir.Path, "*.wal"));
            await using var connection = await fixture.DataSource.OpenAsync(Ct);
            await using var query = new NpgsqlCommand("""
                SELECT id FROM ops.monitor_event WHERE observed_at = @at AND instance_id = @origin
                UNION ALL
                SELECT id FROM ops.monitor_sample WHERE observed_at = @at AND instance_id = @origin
                """, connection);
            query.Parameters.AddWithValue("at", at);
            query.Parameters.AddWithValue("origin", origin);
            var actual = new List<Guid>();
            await using var reader = await query.ExecuteReaderAsync(Ct);
            while (await reader.ReadAsync(Ct)) actual.Add(reader.GetGuid(0));
            Assert.Equal(ids.Append(sample).Order(), actual.Order());
        }
        finally { await RemoveAsync(origin); }
    }

    [Fact]
    public async Task ReplayedEventsRemainSearchableAcrossInstancesAndExportsUseTheSamePredicate()
    {
        var store = await OpenAsync();
        // Whole milliseconds: PostgreSQL keeps six decimals of .NET's seven, and may round the first one up.
        var now = DateTimeOffset.FromUnixTimeMilliseconds(DateTimeOffset.UtcNow.AddDays(-4).ToUnixTimeMilliseconds());
        var instance = _instance;
        var key = Guid.NewGuid().ToString("N");
        OperationalEvent[] events = [
            new(Guid.NewGuid(), now, "http", "info", key, "GET", 200, 15),
            new(Guid.NewGuid(), now.AddMinutes(2), "http", "error", key, "POST", 500, 1400),
            new(Guid.NewGuid(), now.AddMinutes(3), "service", "warning", key, EventCode: 42),
        ];
        await store.AppendAsync(instance, events, [], Ct);
        await store.AppendAsync(instance, events, [], Ct);
        var reader = new PostgresMonitoringStore(fixture.DataSource);
        var range = new HistoryRange(now.AddSeconds(-1), now.AddMinutes(4));
        var query = new EventQuery(range, Term: key, PageSize: 1);
        var first = await reader.SearchAsync(query, Guid.NewGuid(), Ct);
        Assert.Equal(new EventSummary(3, 1, 1, 1400), first.Summary);
        Assert.Equal(events[2].Id, Assert.Single(first.Items).Id);
        Assert.Equal(3, Assert.Single(first.Sources).Count);
        Assert.Equal(events[1].Id, Assert.Single((await reader.SearchAsync(query with { Page = 2 }, instance, Ct)).Items).Id);
        Assert.Equal(3, (await reader.SearchAsync(query, instance, Ct, download: true)).Items.Count);
        Assert.Single((await reader.SearchAsync(query with { Slow = true, Method = "POST", Status = 500 }, instance, Ct)).Items);
        Assert.Empty((await reader.SearchAsync(query with { Range = range with { CurrentOnly = true } }, Guid.NewGuid(), Ct)).Items);
        Assert.Equal(3, (await reader.FindAsync([.. events.Select(e => e.Id)], Ct)).Count);
        var table = Assert.Single(await reader.ArchiveAsync(Ct), t => t.Kind == "events");
        Assert.True(table.Bytes > 0);
        Assert.True(table.FirstAt <= events[0].At && table.LastAt >= events[1].At);
    }

    [Fact]
    public async Task HistoryUsesRawPercentilesAndKeepsGapsMissingAcrossAWeek()
    {
        var store = await OpenAsync();
        var instance = _instance;
        var start = DateTimeOffset.UtcNow.Date.AddDays(-9);
        var range = new HistoryRange(start, start.AddDays(7), true);
        ResourceReading Point(DateTimeOffset at, double? cpu) => new(Guid.NewGuid(), at, cpu,
            500, 200, 5, "os", 1000, 300, [new DiskReading("api", null, 1000, 100), new DiskReading("originals", null, 2000, 1500)]);
        ResourceReading[] points = [
            Point(range.From.AddDays(-1), 31), Point(range.From, null),
            Point(range.From.AddSeconds(15), 0), Point(range.From.AddSeconds(30), 10),
            Point(range.To.AddSeconds(-15), 80), Point(range.To, 100),
        ];
        await store.AppendAsync(instance, [], points, Ct);
        await store.AppendAsync(instance, [], points, Ct);
        var history = await store.MetricsAsync(new MetricQuery(range, "cpu"), instance, Ct);
        Assert.Equal(3, history.Summary.Count);
        Assert.Equal(30, history.Summary.Mean);
        Assert.Equal(31, history.Summary.PreviousMean);
        Assert.Equal(80, history.Summary.P95);
        Assert.Equal(2, history.Points.Count);
        var table = Assert.Single(await store.ArchiveAsync(Ct), t => t.Kind == "samples");
        Assert.True(table.Bytes > 0);
        Assert.True(table.FirstAt <= range.From && table.LastAt >= range.To);
        Assert.Equal(5, history.Points[0].Mean);
        Assert.Equal(70, (await store.MetricsAsync(new MetricQuery(range, "ram"), instance, Ct)).Summary.Mean);
        Assert.Equal(90, (await store.MetricsAsync(new MetricQuery(range, "disk"), instance, Ct)).Summary.Mean);
        Assert.Equal(100, (await store.MetricsAsync(new MetricQuery(range, "apiFree"), instance, Ct)).Summary.Mean);
        Assert.Equal(1500, (await store.MetricsAsync(new MetricQuery(range, "originalsFree"), instance, Ct)).Summary.Mean);

        // One disk holding both is the API's and the originals'.
        var shared = Point(range.From.AddMinutes(1), 10) with { Disks = [new DiskReading("shared", null, 1000, 40)] };
        await store.AppendAsync(instance, [], [shared], Ct);
        Assert.Equal(40, (await store.MetricsAsync(new MetricQuery(range, "apiFree"), instance, Ct)).Summary.Min);
        Assert.Equal(40, (await store.MetricsAsync(new MetricQuery(range, "originalsFree"), instance, Ct)).Summary.Min);
        Assert.Empty((await store.MetricsAsync(new MetricQuery(range, "cpu"), Guid.NewGuid(), Ct)).Points);
    }
}
