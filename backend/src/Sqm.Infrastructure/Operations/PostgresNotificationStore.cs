using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using Dapper;
using Npgsql;
using Sqm.Application.Notifications;
using Sqm.Contracts.Notifications;
using Sqm.Infrastructure.Identity;

namespace Sqm.Infrastructure.Operations;

/// <summary>Notifications in <c>auth.notification</c>, and the conditions that raise them (operational migration 034).</summary>
/// <remarks>
/// As the security notices do it: each condition is one INSERT ... SELECT with a key that names the event, so
/// seeing it every minute tells it once.
/// </remarks>
public sealed class PostgresNotificationStore : INotificationStore
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly IdentityDataSource _db;

    /// <summary>Creates the store.</summary>
    public PostgresNotificationStore(IdentityDataSource db) => _db = db;

    /// <inheritdoc />
    public async Task<IAsyncDisposable?> TryLeadAsync(CancellationToken ct)
    {
        var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var led = false;

        try
        {
            led = await connection.ExecuteScalarAsync<bool>(_db.Command(
                "SELECT pg_try_advisory_lock(hashtext('quadrasense.notifications'))", null, ct)).ConfigureAwait(false);
            return led ? new Lease(connection) : null;
        }
        finally
        {
            if (!led)
            {
                await connection.DisposeAsync().ConfigureAwait(false);
            }
        }
    }

    /// <inheritdoc />
    public async Task<int> RaiseDueAsync(NotificationOptions options, TimeSpan backupOverdueAfter, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(options);

        // Settled first: what is over is not told again, and what is found due below is not over.
        const string settle = """
            UPDATE auth.notification AS n
               SET settled_at = now()
             WHERE n.settled_at IS NULL
               AND CASE n.kind
                   WHEN 'feedLate' THEN EXISTS (
                        SELECT 1 FROM imports.import_job j JOIN imports.data_source ds ON ds.code = j.source_code
                         WHERE j.is_effective AND ds.revision_strategy = 'replace_by_date'
                           AND j.business_date >= (now() AT TIME ZONE 'UTC')::date - @lateAfter)
                   WHEN 'feedMissing' THEN EXISTS (
                        SELECT 1 FROM imports.import_job j JOIN imports.data_source ds ON ds.code = j.source_code
                         WHERE ds.revision_strategy = 'replace_by_date' AND j.business_date::text = n.facts ->> 'day')
                   WHEN 'importFailed' THEN NOT EXISTS (
                        SELECT 1 FROM imports.import_job j
                         WHERE '/imports/' || j.id = n.path AND j.status IN ('FAILED', 'QUARANTINED'))
                   WHEN 'importHeld' THEN NOT EXISTS (
                        SELECT 1 FROM imports.import_job j WHERE '/imports/' || j.id = n.path AND j.status = 'HELD')
                   WHEN 'exportWaiting' THEN NOT EXISTS (
                        SELECT 1 FROM campaign.export_request r
                         WHERE 'exportWaiting:' || r.id = n.dedupe_key AND r.status = 'pending')
                   WHEN 'backupOverdue' THEN EXISTS (
                        SELECT 1 FROM ops.backup_run b WHERE b.status = 'ok' AND b.finished_at > n.raised_at)
                   ELSE false END
            """;

        const string raise = """
            WITH daily AS (
                -- The days the feed has delivered, and when each first came in: a day loaded again is no arrival.
                SELECT j.business_date AS day, min(j.finished_at) AS arrived, bool_or(j.is_effective) AS in_use
                  FROM imports.import_job j
                  JOIN imports.data_source ds ON ds.code = j.source_code
                 WHERE ds.is_enabled AND ds.revision_strategy = 'replace_by_date' AND j.business_date IS NOT NULL
                   AND j.status IN ('COMPLETED', 'PARTIALLY_COMPLETED')
                 GROUP BY j.business_date
            ), late AS (
                -- The newest day is old: once a week while it lasts, however many files come in meanwhile.
                INSERT INTO auth.notification (kind, dedupe_key, facts, path)
                SELECT 'feedLate', 'feedLate:' || t.today,
                       jsonb_build_object('day', d.newest, 'n', t.today - d.newest), '/imports'
                  FROM (SELECT max(day) AS newest FROM daily WHERE in_use) d,
                       (SELECT (now() AT TIME ZONE 'UTC')::date AS today) t
                 WHERE t.today - d.newest > @lateAfter
                   AND NOT EXISTS (SELECT 1 FROM auth.notification n
                                    WHERE n.kind = 'feedLate' AND n.raised_at > now() - interval '7 days')
                ON CONFLICT (dedupe_key) DO NOTHING RETURNING 1
            ), missing AS (
                -- A day between two delivered ones for which no file has come at all, whatever became of it.
                INSERT INTO auth.notification (kind, dedupe_key, facts, path, raised_at)
                SELECT 'feedMissing', 'feedMissing:' || m.day, jsonb_build_object('day', m.day), '/imports', m.due
                  FROM (SELECT s.first_day + g AS day,
                               (SELECT min(d.arrived) FROM daily d WHERE d.day > s.first_day + g) + @missingAfter AS due
                          FROM (SELECT min(day) AS first_day, max(day) AS last_day FROM daily) s
                         CROSS JOIN LATERAL generate_series(0, s.last_day - s.first_day) AS g) m
                 WHERE m.due BETWEEN now() - @within AND now()
                   AND NOT EXISTS (SELECT 1 FROM imports.import_job j JOIN imports.data_source ds ON ds.code = j.source_code
                                    WHERE ds.revision_strategy = 'replace_by_date' AND j.business_date = m.day)
                ON CONFLICT (dedupe_key) DO NOTHING RETURNING 1
            ), failed AS (
                -- One for each time an import failed: a second failure of the same file is news again.
                INSERT INTO auth.notification (kind, dedupe_key, facts, path, raised_at)
                SELECT 'importFailed', 'importFailed:' || j.id || ':' || floor(extract(epoch FROM j.finished_at))::bigint,
                       jsonb_build_object('file', left(f.original_file_name, 300)), '/imports/' || j.id, j.finished_at
                  FROM imports.import_job j JOIN imports.import_file f ON f.id = j.file_id
                 WHERE j.status IN ('FAILED', 'QUARANTINED') AND j.finished_at > now() - @within
                ON CONFLICT (dedupe_key) DO NOTHING RETURNING 1
            ), held AS (
                INSERT INTO auth.notification (kind, dedupe_key, facts, path, raised_at)
                SELECT 'importHeld', 'importHeld:' || j.id || ':' || floor(extract(epoch FROM h.held_at))::bigint,
                       jsonb_build_object('file', left(f.original_file_name, 300), 'day', j.business_date), '/imports/' || j.id, h.held_at
                  FROM imports.import_hold h
                  JOIN imports.import_job j ON j.id = h.job_id
                  JOIN imports.import_file f ON f.id = j.file_id
                 WHERE j.status = 'HELD' AND h.decision IS NULL
                ON CONFLICT (dedupe_key) DO NOTHING RETURNING 1
            ), waiting AS (
                INSERT INTO auth.notification (kind, dedupe_key, facts, path, raised_at, not_user)
                SELECT 'exportWaiting', 'exportWaiting:' || r.id,
                       jsonb_build_object('person', u.display_name, 'n', r.row_count), '/settings/identifier-exports', r.requested_at, r.requested_by
                  FROM campaign.export_request r JOIN auth.user_account u ON u.id = r.requested_by
                 WHERE r.status = 'pending'
                ON CONFLICT (dedupe_key) DO NOTHING RETURNING 1
            ), decided AS (
                INSERT INTO auth.notification (kind, dedupe_key, facts, path, raised_at, to_user)
                SELECT 'exportDecided', 'exportDecided:' || r.id,
                       jsonb_build_object('person', u.display_name, 'decision', r.status), '/settings/identifier-exports', r.decided_at, r.requested_by
                  FROM campaign.export_request r JOIN auth.user_account u ON u.id = r.decided_by
                 WHERE r.status IN ('approved', 'rejected') AND r.decided_at > now() - @within
                ON CONFLICT (dedupe_key) DO NOTHING RETURNING 1
            ), backup AS (
                -- None good for too long, or the last one failed: once a day while it lasts. The row the migration
                -- wrote makes a job that never ran overdue too. The day is the one the night's backup belongs to.
                INSERT INTO auth.notification (kind, dedupe_key, facts, path)
                SELECT 'backupOverdue', 'backupOverdue:' || (now() AT TIME ZONE 'UTC')::date,
                       CASE WHEN b.good IS NULL THEN '{}'::jsonb
                            ELSE jsonb_build_object('day', (b.good AT TIME ZONE 'Asia/Tehran')::date) END,
                       '/settings/security'
                  FROM (SELECT max(finished_at) FILTER (WHERE status = 'ok') AS good,
                               max(finished_at) FILTER (WHERE status = 'failed') AS bad,
                               min(started_at) AS since
                          FROM ops.backup_run) b
                 WHERE (coalesce(b.good, b.since) < now() - @overdueAfter OR b.bad > coalesce(b.good, '-infinity'))
                   AND NOT EXISTS (SELECT 1 FROM auth.notification n
                                    WHERE n.kind = 'backupOverdue' AND n.raised_at > now() - interval '1 day')
                ON CONFLICT (dedupe_key) DO NOTHING RETURNING 1
            )
            SELECT (SELECT count(*) FROM late) + (SELECT count(*) FROM missing) + (SELECT count(*) FROM failed)
                 + (SELECT count(*) FROM held) + (SELECT count(*) FROM waiting) + (SELECT count(*) FROM decided)
                 + (SELECT count(*) FROM backup)
            """;

        var limits = new
        {
            lateAfter = options.LateAfterDays,
            missingAfter = options.MissingAfter,
            within = options.TellWithin,
            overdueAfter = backupOverdueAfter,
        };

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await connection.ExecuteAsync(_db.Command(settle, limits, ct)).ConfigureAwait(false);
        return (int)await connection.ExecuteScalarAsync<long>(_db.Command(raise, limits, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<int> RaiseAsync(IReadOnlyCollection<NewNotification> events, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(events);

        if (events.Count == 0)
        {
            return 0;
        }

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        return await connection.ExecuteAsync(_db.Command("""
            INSERT INTO auth.notification (kind, dedupe_key, facts, path, raised_at)
            SELECT e.kind, e.key, e.facts::jsonb, e.path, e.at
              FROM unnest(@kinds, @keys, @facts, @paths, @times) AS e (kind, key, facts, path, at)
            ON CONFLICT (dedupe_key) DO NOTHING
            """, new
        {
            kinds = events.Select(e => e.Kind).ToArray(),
            keys = events.Select(e => e.Key).ToArray(),
            facts = events.Select(e => JsonSerializer.Serialize(e.Facts, Json)).ToArray(),
            paths = events.Select(e => e.Path).ToArray(),
            times = events.Select(e => e.At.UtcDateTime).ToArray(),
        }, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlySet<string>> KnownAsync(IReadOnlyCollection<string> keys, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var known = await connection.QueryAsync<string>(_db.Command(
            "SELECT dedupe_key FROM auth.notification WHERE dedupe_key = ANY(@keys)", new { keys = keys.ToArray() }, ct))
            .ConfigureAwait(false);

        return known.ToHashSet(StringComparer.Ordinal);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyDictionary<DateOnly, DateTimeOffset>> ImportedDaysAsync(DateTimeOffset since, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var days = await connection.QueryAsync<DayRow>(_db.Command("""
            SELECT to_char(j.business_date, 'YYYY-MM-DD') AS Day, max(j.finished_at) AS At
              FROM imports.import_job j JOIN imports.data_source ds ON ds.code = j.source_code
             WHERE j.is_effective AND ds.revision_strategy = 'replace_by_date'
               AND j.business_date IS NOT NULL AND j.finished_at > @since
             GROUP BY j.business_date
            """, new { since }, ct)).ConfigureAwait(false);

        return days.ToDictionary(d => DateOnly.ParseExact(d.Day, "yyyy-MM-dd", CultureInfo.InvariantCulture), d => d.At);
    }

    // What one person is told. A person's first day in the product is the first they are told of.
    private const string Told = """
        n.raised_at > now() - interval '30 days'
        AND n.raised_at >= (SELECT u.created_at FROM auth.user_account u WHERE u.id = @userId)
        AND n.kind = ANY(@kinds)
        AND (n.to_user IS NULL OR n.to_user = @userId)
        AND (n.not_user IS NULL OR n.not_user <> @userId)
        AND NOT EXISTS (SELECT 1 FROM auth.notification_off o WHERE o.user_id = @userId AND o.kind = n.kind)
        """;

    /// <inheritdoc />
    public async Task<IReadOnlyList<NotificationInfo>> ListAsync(long userId, IReadOnlyList<string> kinds, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var rows = await connection.QueryAsync<Row>(_db.Command($"""
            SELECT n.id AS Id, n.kind AS Kind, n.raised_at AS RaisedAt,
                   n.settled_at IS NOT NULL OR r.user_id IS NOT NULL AS Read, n.facts::text AS Facts, n.path AS Path
              FROM auth.notification n
              LEFT JOIN auth.notification_read r ON r.notification_id = n.id AND r.user_id = @userId
             WHERE {Told}
             ORDER BY n.raised_at DESC, n.id DESC
             LIMIT 200
            """, new { userId, kinds = kinds.ToArray() }, ct)).ConfigureAwait(false);

        return [.. rows.Select(r => new NotificationInfo(
            r.Id, r.Kind, r.RaisedAt, r.Read, JsonSerializer.Deserialize<NotificationFacts>(r.Facts, Json)!, r.Path))];
    }

    /// <inheritdoc />
    public async Task MarkReadAsync(long userId, IReadOnlyList<string> kinds, IReadOnlyList<long>? ids, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await connection.ExecuteAsync(_db.Command($"""
            INSERT INTO auth.notification_read (user_id, notification_id)
            SELECT @userId, n.id FROM auth.notification n
             WHERE {Told} AND (@ids::bigint[] IS NULL OR n.id = ANY(@ids::bigint[]))
            ON CONFLICT DO NOTHING
            """, new { userId, kinds = kinds.ToArray(), ids = ids?.ToArray() }, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlySet<string>> GetOffAsync(long userId, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var off = await connection.QueryAsync<string>(_db.Command(
            "SELECT kind FROM auth.notification_off WHERE user_id = @userId", new { userId }, ct)).ConfigureAwait(false);

        return off.ToHashSet(StringComparer.Ordinal);
    }

    /// <inheritdoc />
    public async Task SaveOffAsync(long userId, IReadOnlyList<string> kinds, IReadOnlyList<string> off, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await connection.ExecuteAsync(_db.Command("""
            WITH turned_on AS (
                DELETE FROM auth.notification_off WHERE user_id = @userId AND kind = ANY(@kinds) AND kind <> ALL(@off)
            )
            INSERT INTO auth.notification_off (user_id, kind)
            SELECT @userId, k FROM unnest(@off) AS k WHERE k = ANY(@kinds)
            ON CONFLICT DO NOTHING
            """, new { userId, kinds = kinds.ToArray(), off = off.ToArray() }, ct)).ConfigureAwait(false);
    }

    // In the reader's column order: Dapper matches a record constructor by position.
    private sealed record Row(long Id, string Kind, DateTimeOffset RaisedAt, bool Read, string Facts, string Path);

    private sealed record DayRow(string Day, DateTimeOffset At);

    /// <summary>The session-level lock, held on its own connection until disposed.</summary>
    private sealed class Lease(NpgsqlConnection connection) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            try
            {
                await connection.ExecuteAsync("SELECT pg_advisory_unlock(hashtext('quadrasense.notifications'))").ConfigureAwait(false);
            }
            finally
            {
                // The connection goes back to the pool, and an advisory lock belongs to the session: unlocked
                // first, or the pooled session would keep the lead for as long as it lives.
                await connection.DisposeAsync().ConfigureAwait(false);
            }
        }
    }
}
