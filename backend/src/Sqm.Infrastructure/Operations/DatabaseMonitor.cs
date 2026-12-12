using System.Diagnostics;
using Dapper;
using Microsoft.Extensions.Options;
using Sqm.Infrastructure.ClickHouse;
using Sqm.Infrastructure.Identity;

namespace Sqm.Infrastructure.Operations;

public sealed record DatabaseInfo(string Name, string Version, long SizeBytes, long TableCount);
public sealed record Probe(string Engine, DatabaseInfo? Info, long ElapsedMs, string Status);

/// <summary>Read only the databases selected by the application's two connections.</summary>
public sealed class DatabaseMonitor(IdentityDataSource db, IOptions<ClickHouseOptions> options, IHttpClientFactory clients)
{
    public Task<Probe[]> ReadAsync(CancellationToken ct) => Task.WhenAll(
        MeasureAsync("PostgreSQL", PostgresAsync, ct),
        MeasureAsync("ClickHouse", ClickHouseAsync, ct));

    private async Task<DatabaseInfo> PostgresAsync(CancellationToken ct)
    {
        await using var connection = await db.OpenAsync(ct).ConfigureAwait(false);
        return await connection.QuerySingleAsync<DatabaseInfo>(new CommandDefinition("""
            SELECT current_database()::text AS Name, current_setting('server_version') AS Version,
                   pg_database_size(current_database()) AS SizeBytes,
                   count(*) AS TableCount FROM information_schema.tables
             WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema')
            """, commandTimeout: 4, cancellationToken: ct)).ConfigureAwait(false);
    }

    private async Task<DatabaseInfo> ClickHouseAsync(CancellationToken ct)
    {
        var query = new ClickHouseJsonQuery(options.Value.ConnectionString, clients);
        var result = await query.ExecuteAsync("""
            SELECT currentDatabase(), version(),
                   (SELECT sum(bytes_on_disk) FROM system.parts WHERE active AND database = currentDatabase()),
                   (SELECT count() FROM system.tables WHERE database = currentDatabase() AND is_temporary = 0)
            """, new Dictionary<string, string>(StringComparer.Ordinal), ct,
            new QueryBudget(MaxExecutionSeconds: 4, MaxThreads: 1)).ConfigureAwait(false);
        var row = result.Rows.Single();
        return new(ClickHouseJsonResult.Text(row, 0)!, ClickHouseJsonResult.Text(row, 1)!,
            ClickHouseJsonResult.Int64(row, 2), ClickHouseJsonResult.Int64(row, 3));
    }

    // Neither exception messages (which can include connection details) nor a failure
    // of one store should leak into the other store's result.
    private static async Task<Probe> MeasureAsync(string engine, Func<CancellationToken, Task<DatabaseInfo>> read,
        CancellationToken ct)
    {
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(5));
        var timer = Stopwatch.StartNew();
        try
        {
            var info = await read(budget.Token).ConfigureAwait(false);
            return new(engine, info, timer.ElapsedMilliseconds, "ok");
        }
        catch (Exception) when (!ct.IsCancellationRequested)
        {
            return new(engine, null, timer.ElapsedMilliseconds, budget.IsCancellationRequested ? "timeout" : "unavailable");
        }
    }
}
