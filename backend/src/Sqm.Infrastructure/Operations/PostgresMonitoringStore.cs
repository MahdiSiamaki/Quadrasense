using System.Text.Json;
using Dapper;
using Sqm.Application.Operations;
using Sqm.Infrastructure.Identity;

namespace Sqm.Infrastructure.Operations;

public sealed record ArchiveTable(string Kind, long Bytes, DateTimeOffset? FirstAt, DateTimeOffset? LastAt);

public sealed partial class PostgresMonitoringStore(IdentityDataSource db) : IMonitoringWriter
{
    private static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower };

    public async Task<IReadOnlyList<ArchiveTable>> ArchiveAsync(CancellationToken ct)
    {
        // Timestamp indexes supply the endpoints without a count over the whole archive.
        const string sql = """
            SELECT 'events' AS Kind, pg_total_relation_size('ops.monitor_event') AS Bytes,
                   min(observed_at) AS FirstAt, max(observed_at) AS LastAt FROM ops.monitor_event
            UNION ALL
            SELECT 'samples', pg_total_relation_size('ops.monitor_sample'),
                   min(observed_at), max(observed_at) FROM ops.monitor_sample
            """;
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(3));
        try
        {
            await using var connection = await db.OpenAsync(budget.Token).ConfigureAwait(false);
            var rows = await connection.QueryAsync<ArchiveTable>(new CommandDefinition(sql,
                commandTimeout: 2, cancellationToken: budget.Token)).ConfigureAwait(false);
            return rows.AsList();
        }
        catch (Exception) when (!ct.IsCancellationRequested)
        {
            // Health must still show live resource pressure if the archive cannot be read.
            return [];
        }
    }

    public async Task AppendAsync(Guid instance, IReadOnlyList<OperationalEvent> events,
        IReadOnlyList<ResourceReading> samples, CancellationToken ct)
    {
        // One statement and one commit per batch. If the connection drops after commit,
        // the next attempt carries the same IDs and cannot duplicate observations.
        const string sql = """
            WITH saved AS (
                INSERT INTO ops.monitor_event (id, observed_at, instance_id, kind, severity, source, method,
                    status, elapsed_ms, request_id, correlation_id, event_code, exception_type)
                SELECT id, "at", @instance, kind, level, source, method, status, elapsed_ms,
                    request_id, correlation_id, event_code, exception_type
                FROM jsonb_to_recordset(@events::jsonb) AS e(id uuid, "at" timestamptz, kind text,
                    level text, source text, method text, status int, elapsed_ms bigint, request_id text,
                    correlation_id text, event_code int, exception_type text)
                ON CONFLICT (id) DO NOTHING
            )
            INSERT INTO ops.monitor_sample (id, observed_at, instance_id, cpu, working_set, managed_bytes,
                threads, memory_scope, total_bytes, available_bytes, disks, disk_used, api_free, originals_free)
            SELECT id, "at", @instance, cpu, working_set, managed_bytes, threads, memory_scope,
                total_bytes, available_bytes, disks, used, api, originals
            FROM jsonb_to_recordset(@samples::jsonb) AS s(id uuid, "at" timestamptz, cpu float8,
                working_set bigint, managed_bytes bigint, threads int, memory_scope text, total_bytes bigint,
                available_bytes bigint, disks jsonb)
            CROSS JOIN LATERAL (
                SELECT max(100.0 * (total - available) / nullif(total, 0)) AS used,
                       min(available) FILTER (WHERE role IN ('shared', 'api')) AS api,
                       min(available) FILTER (WHERE role IN ('shared', 'originals')) AS originals
                FROM jsonb_to_recordset(disks) AS v(role text, total bigint, available bigint)
            ) AS d
            ON CONFLICT (id) DO NOTHING
            """;

        await using var connection = await db.OpenAsync(ct).ConfigureAwait(false);
        await connection.ExecuteAsync(new CommandDefinition(sql, new
        {
            instance,
            events = JsonSerializer.Serialize(events, Json),
            samples = JsonSerializer.Serialize(samples, Json),
        }, commandTimeout: 5, cancellationToken: ct)).ConfigureAwait(false);
    }
}
