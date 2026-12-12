using Dapper;
using Sqm.Application.Operations;

namespace Sqm.Infrastructure.Operations;

public sealed partial class PostgresMonitoringStore
{
    private const string EventColumns = """
        id AS Id, observed_at AS At, kind AS Kind, severity AS Level, source AS Source, method AS Method,
        status AS Status, elapsed_ms AS ElapsedMs, request_id AS RequestId, correlation_id AS CorrelationId,
        event_code AS EventCode, exception_type AS ExceptionType
        """;

    public async Task<IReadOnlyList<OperationalEvent>> RecentAsync(CancellationToken ct)
    {
        await using var connection = await db.OpenAsync(ct).ConfigureAwait(false);
        var events = await connection.QueryAsync<OperationalEvent>(db.Command($"""
            (SELECT {EventColumns} FROM ops.monitor_event WHERE kind = 'http' ORDER BY observed_at DESC LIMIT 1000)
            UNION ALL
            (SELECT {EventColumns} FROM ops.monitor_event WHERE kind = 'service' ORDER BY observed_at DESC LIMIT 250)
            """, null, ct)).ConfigureAwait(false);
        return events.AsList();
    }

    public async Task<IReadOnlyList<OperationalEvent>> FindAsync(Guid[] ids, CancellationToken ct)
    {
        await using var connection = await db.OpenAsync(ct).ConfigureAwait(false);
        var events = await connection.QueryAsync<OperationalEvent>(db.Command($"""
            SELECT {EventColumns} FROM ops.monitor_event WHERE id = ANY(@ids)
            ORDER BY observed_at DESC, id DESC
            """, new { ids }, ct)).ConfigureAwait(false);
        return events.AsList();
    }

    public async Task<EventResults> SearchAsync(EventQuery query, Guid currentInstance, CancellationToken ct,
        bool download = false)
    {
        ArgumentNullException.ThrowIfNull(query);
        const string window = """
            FROM ops.monitor_event
            WHERE observed_at >= @start AND observed_at < @end
              AND (@instance::uuid IS NULL OR instance_id = @instance)
            """;
        const string matches = window + """

              AND (@kind::text IS NULL OR kind = @kind)
              AND (@severity::text IS NULL OR severity = @severity)
              AND (@method::text IS NULL OR method = @method)
              AND (@source::text IS NULL OR source = @source)
              AND (@status::int IS NULL OR status = @status)
              AND (NOT @slow OR elapsed_ms >= 1000)
              AND (@term::text IS NULL OR strpos(lower(concat_ws(' ', source, exception_type, event_code,
                      correlation_id, request_id, id)), lower(@term)) > 0)
            """;
        var order = query.Order == "slowest" ? "elapsed_ms DESC NULLS LAST," : string.Empty;
        var sql = $"""
            SELECT count(*) AS Total, count(*) FILTER (WHERE severity IN ('error','critical')) AS Errors,
                   count(*) FILTER (WHERE elapsed_ms >= 1000) AS SlowCount,
                   percentile_disc(0.95) WITHIN GROUP (ORDER BY elapsed_ms) AS P95
            {matches};

            SELECT {EventColumns} {matches} ORDER BY {order} observed_at DESC, id DESC LIMIT @limit OFFSET @skip;
            """;
        if (!download)
        {
            sql += $"""
                SELECT source AS Source, count(*) AS Count,
                       count(*) FILTER (WHERE severity IN ('error','critical')) AS Errors
                {matches} GROUP BY source ORDER BY count(*) DESC, source LIMIT 5;
                SELECT DISTINCT method {window} AND method IS NOT NULL ORDER BY method;
                SELECT DISTINCT status {window} AND status IS NOT NULL ORDER BY status;
                """;
        }

        await using var connection = await db.OpenAsync(ct).ConfigureAwait(false);
        await using var tx = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct)
            .ConfigureAwait(false);
        using var rows = await connection.QueryMultipleAsync(db.Command(sql, new
        {
            start = query.Range.From.ToUniversalTime(), end = query.Range.To.ToUniversalTime(),
            instance = query.Range.CurrentOnly ? currentInstance : (Guid?)null,
            term = string.IsNullOrWhiteSpace(query.Term) ? null : query.Term.Trim(),
            severity = query.Level, query.Kind, query.Method, query.Source, query.Status, query.Slow,
            limit = download ? Application.Identity.AuditQuery.DownloadLimit : query.PageSize,
            skip = download ? 0 : (long)(query.Page - 1) * query.PageSize,
        }, ct, tx)).ConfigureAwait(false);
        var summary = await rows.ReadSingleAsync<EventSummary>().ConfigureAwait(false);
        var items = (await rows.ReadAsync<OperationalEvent>().ConfigureAwait(false)).AsList();
        List<SourceCount> sources = download ? [] : (await rows.ReadAsync<SourceCount>().ConfigureAwait(false)).AsList();
        List<string> methods = download ? [] : (await rows.ReadAsync<string>().ConfigureAwait(false)).AsList();
        List<int> codes = download ? [] : (await rows.ReadAsync<int>().ConfigureAwait(false)).AsList();
        await tx.CommitAsync(ct).ConfigureAwait(false);
        return new(summary, items, sources, methods, codes);
    }
}
