using Dapper;
using Sqm.Application.Operations;

namespace Sqm.Infrastructure.Operations;

public sealed partial class PostgresMonitoringStore
{
    public async Task<MetricSeries> MetricsAsync(MetricQuery query, Guid currentInstance, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(query);
        var range = query.Range;
        // Only the allow-listed expression varies. The user supplies no SQL identifiers.
        var value = query.Metric switch
        {
            "cpu" => "cpu",
            "threads" => "threads",
            "working" => "working_set",
            "managed" => "managed_bytes",
            "ram" => "100.0 * (total_bytes - available_bytes) / nullif(total_bytes, 0)",
            "disk" => """
                (SELECT max(100.0 * (d.total - d.available) / nullif(d.total, 0))
                 FROM jsonb_to_recordset(disks) AS d(total bigint, available bigint))
                """,
            "apiFree" or "originalsFree" => """
                (SELECT min(d.available) FROM jsonb_to_recordset(disks) AS d(role text, available bigint)
                 WHERE d.role IN ('shared', @role))
                """,
            _ => throw new ArgumentOutOfRangeException(nameof(query)),
        };
        var sql = $"""
            WITH readings AS (
                SELECT observed_at, instance_id, ({value})::float8 AS value
                FROM ops.monitor_sample
                WHERE observed_at >= @previous AND observed_at < @end
                  AND (@instance::uuid IS NULL OR instance_id = @instance)
            )
            SELECT count(*) FILTER (WHERE observed_at >= @start) AS Count,
                   min(value) FILTER (WHERE observed_at >= @start) AS Min,
                   avg(value) FILTER (WHERE observed_at >= @start) AS Mean,
                   max(value) FILTER (WHERE observed_at >= @start) AS Max,
                   percentile_disc(0.95) WITHIN GROUP (ORDER BY value) FILTER (WHERE observed_at >= @start) AS P95,
                   avg(value) FILTER (WHERE observed_at < @start) AS PreviousMean,
                   min(observed_at) FILTER (WHERE observed_at >= @start) AS FirstAt,
                   max(observed_at) FILTER (WHERE observed_at >= @start) AS LastAt,
                   count(DISTINCT instance_id) FILTER (WHERE observed_at >= @start) AS Instances
            FROM readings WHERE value IS NOT NULL;

            WITH readings AS (
                SELECT observed_at, ({value})::float8 AS value FROM ops.monitor_sample
                WHERE observed_at >= @start AND observed_at < @end
                  AND (@instance::uuid IS NULL OR instance_id = @instance)
            )
            SELECT date_bin(make_interval(secs => @seconds), observed_at, @start::timestamptz) AS At,
                   min(value) AS Min, avg(value) AS Mean, max(value) AS Max, count(*) AS Count
            FROM readings WHERE value IS NOT NULL GROUP BY 1 ORDER BY 1
            """;

        // Both result sets see the same snapshot even if a writer commits between them.
        await using var connection = await db.OpenAsync(ct).ConfigureAwait(false);
        await using var tx = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct)
            .ConfigureAwait(false);
        var start = range.From.ToUniversalTime();
        var end = range.To.ToUniversalTime();
        var previous = start.Ticks > (end - start).Ticks ? start - (end - start) : DateTimeOffset.MinValue;
        using var rows = await connection.QueryMultipleAsync(db.Command(sql, new
        {
            start, end, previous, seconds = range.BucketSeconds,
            instance = range.CurrentOnly ? currentInstance : (Guid?)null,
            role = query.Metric == "apiFree" ? "api" : "originals",
        }, ct, tx)).ConfigureAwait(false);
        var summary = await rows.ReadSingleAsync<MetricSummary>().ConfigureAwait(false);
        var points = (await rows.ReadAsync<MetricBucket>().ConfigureAwait(false)).AsList();
        await tx.CommitAsync(ct).ConfigureAwait(false);
        return new(summary, points, range.BucketSeconds);
    }
}
