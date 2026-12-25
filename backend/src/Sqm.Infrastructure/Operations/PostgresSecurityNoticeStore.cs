using Dapper;
using Microsoft.Extensions.Options;
using Npgsql;
using Sqm.Application.Identity;
using Sqm.Application.Operations;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Infrastructure.Operations;

/// <summary>Security notices in <c>auth.security_notice</c>, and the conditions that raise them (ADR-029).</summary>
/// <remarks>
/// Every condition is one INSERT ... SELECT with a key that names the event, so seeing the same
/// condition every minute raises one notice, not sixty, and two replicas raising at once raise one.
/// </remarks>
public sealed class PostgresSecurityNoticeStore : ISecurityNoticeStore
{
    private readonly IdentityDataSource _db;
    private readonly int _commandTimeout;

    /// <summary>Creates the store.</summary>
    public PostgresSecurityNoticeStore(IdentityDataSource db, IOptions<PostgresOptions> postgres)
    {
        ArgumentNullException.ThrowIfNull(postgres);

        _db = db;
        _commandTimeout = postgres.Value.CommandTimeoutSeconds;
    }

    /// <inheritdoc />
    public async Task<IAsyncDisposable?> TryLeadAsync(CancellationToken ct)
    {
        var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var led = await connection.ExecuteScalarAsync<bool>(Command(
            "SELECT pg_try_advisory_lock(hashtext('quadrasense.security.notices'))", null, ct))
            .ConfigureAwait(false);

        if (!led)
        {
            await connection.DisposeAsync().ConfigureAwait(false);
            return null;
        }

        return new Lease(connection);
    }

    /// <inheritdoc />
    public async Task<int> RaiseDueAsync(NoticeRules rules, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(rules);

        // Each condition, and the key that makes one event one notice. Times in UTC, as written.
        const string sql = """
            WITH raised AS (
                -- Failed sign-ins piling up, across every account: one notice per window.
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'sign_in_failures',
                       'sign_in_failures:' || floor(extract(epoch FROM now()) / @windowSeconds)::bigint,
                       'Many failed sign-ins',
                       format('%s failed sign-ins in the last %s minutes, from %s addresses, naming %s accounts. See the audit log.',
                              f.n, @windowMinutes, f.addresses, f.names)
                FROM (SELECT count(*) AS n, count(DISTINCT source_ip) AS addresses,
                             count(DISTINCT actor_name) AS names
                      FROM audit.event
                      WHERE action = 'auth.login' AND outcome = 'failure'
                        AND occurred_at > now() - @window) f
                WHERE f.n >= @threshold
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            ), locked AS (
                -- An account locked: one notice per account per lock.
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'account_locked',
                       'account_locked:' || u.id || ':' || to_char(u.locked_until AT TIME ZONE 'UTC', 'YYYYMMDDHH24MI'),
                       'An account was locked',
                       format('The account %s was locked after repeated failed sign-ins, until %s UTC.',
                              u.username, to_char(u.locked_until AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI'))
                FROM auth.user_account u
                WHERE u.locked_until > now()
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            ), chain AS (
                -- The audit chain broken: one notice per break.
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'audit_chain_broken',
                       'audit_chain_broken:' || COALESCE(c.first_broken_seq, 0),
                       'The audit trail has been altered',
                       format('The audit chain fails at seal %s: %s', c.first_broken_seq, c.problem)
                FROM (SELECT status, first_broken_seq, problem FROM audit.chain_check ORDER BY id DESC LIMIT 1) c
                WHERE c.status = 'broken'
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            ), siem AS (
                -- The SIEM unreachable past the alert time: one notice per outage.
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'audit_export_down',
                       'audit_export_down:' || floor(extract(epoch FROM x.failing_since))::bigint,
                       'The audit trail is not reaching the SIEM',
                       format('Sending the audit trail to the SIEM has failed since %s UTC: %s. Entries wait and will be sent once it answers.',
                              to_char(x.failing_since AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI'), COALESCE(x.last_error, 'no answer'))
                FROM audit.export_cursor x
                WHERE @exportEnabled AND x.name = 'siem' AND x.failing_since < now() - @exportAfter
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            ), failed AS (
                -- A backup failed: one notice per run.
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'backup_failed',
                       'backup_failed:' || b.id,
                       'A backup failed',
                       format('The database backup started %s UTC failed: %s',
                              to_char(b.started_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI'), COALESCE(b.error, 'no reason recorded'))
                FROM ops.backup_run b
                WHERE b.status = 'failed' AND b.finished_at > now() - interval '7 days'
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            ), overdue AS (
                -- No good backup for a day and more: one notice a day while it lasts. The watch row
                -- the migration wrote makes a job that never started overdue too.
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'backup_overdue',
                       'backup_overdue:' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDD'),
                       'No recent backup',
                       CASE WHEN o.last_ok IS NULL
                            THEN format('No backup of the database has succeeded since backups began to be expected, %s UTC.',
                                        to_char(o.since AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI'))
                            ELSE format('The last good backup of the database finished %s UTC.',
                                        to_char(o.last_ok AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')) END
                FROM (SELECT max(finished_at) FILTER (WHERE status = 'ok') AS last_ok,
                             min(started_at) AS since
                      FROM ops.backup_run) o
                WHERE COALESCE(o.last_ok, o.since) < now() - @overdueAfter
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            ), secrets AS (
                -- A system's secret about to expire, or expired: one notice per secret (ADR-030).
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'client_secret_expiring',
                       'client_secret_expiring:' || c.id || ':' || floor(extract(epoch FROM c.secret_expires_at))::bigint,
                       CASE WHEN c.secret_expires_at <= now() THEN 'A system''s secret has expired'
                            ELSE 'A system''s secret expires soon' END,
                       format('The secret of %s (%s) %s %s UTC. Issue a new one on the API clients page and give it to the system''s operator.',
                              c.display_name, c.client_id,
                              CASE WHEN c.secret_expires_at <= now() THEN 'expired' ELSE 'expires' END,
                              to_char(c.secret_expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI'))
                FROM integration.client c
                WHERE c.is_active AND c.secret_expires_at < now() + @secretWarning
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            ), certificate AS (
                -- The web address's certificate about to end: one notice a month before, one in its last week, one
                -- once it has ended (ADR-042).
                INSERT INTO auth.security_notice (kind, dedupe_key, subject, body)
                SELECT 'web_certificate_expiring',
                       'web_certificate_expiring:' || floor(extract(epoch FROM w.ends))::bigint || ':'
                           || CASE WHEN w.ends <= now() THEN 'ended' WHEN w.ends < now() + interval '7 days' THEN 'week' ELSE 'soon' END,
                       CASE WHEN w.ends <= now() THEN 'The web certificate has expired' ELSE 'The web certificate expires soon' END,
                       CASE WHEN w.ends <= now()
                            THEN format('The certificate of the web address expired %s UTC. Ask the certificate authority for a new one; from then on browsers refuse the address.', w.minute)
                            ELSE format('The certificate of the web address expires %s UTC. Ask the certificate authority for a new one; from then on browsers refuse the address.', w.minute) END
                FROM (SELECT @certificateEnds::timestamptz AS ends,
                             to_char(@certificateEnds::timestamptz AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS minute) w
                WHERE w.ends < now() + @certificateWarning
                ON CONFLICT (dedupe_key) DO NOTHING
                RETURNING 1
            )
            SELECT (SELECT count(*) FROM raised) + (SELECT count(*) FROM locked) + (SELECT count(*) FROM chain)
                 + (SELECT count(*) FROM siem) + (SELECT count(*) FROM failed) + (SELECT count(*) FROM overdue)
                 + (SELECT count(*) FROM secrets) + (SELECT count(*) FROM certificate)
            """;

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        return (int)await connection.ExecuteScalarAsync<long>(Command(sql, new
        {
            window = rules.FailedSignInWindow,
            windowSeconds = Math.Max(1, (long)rules.FailedSignInWindow.TotalSeconds),
            windowMinutes = (int)Math.Round(rules.FailedSignInWindow.TotalMinutes),
            threshold = rules.FailedSignIns,
            exportEnabled = rules.AuditExportEnabled,
            exportAfter = rules.AuditExportAlertAfter,
            overdueAfter = rules.BackupOverdueAfter,
            secretWarning = rules.SecretExpiryWarning ?? TimeSpan.FromDays(14),
            certificateEnds = rules.CertificateEndsAt?.ToUniversalTime(),
            certificateWarning = rules.CertificateExpiryWarning ?? TimeSpan.FromDays(30),
        }, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<SecurityNotice>> PendingAsync(int limit, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var rows = await connection.QueryAsync<SecurityNotice>(Command($"""
            SELECT {Columns} FROM auth.security_notice
            WHERE sent_at IS NULL ORDER BY raised_at LIMIT @limit
            """, new { limit }, ct)).ConfigureAwait(false);

        return rows.AsList();
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<NoticeRecipient>> RecipientsAsync(CancellationToken ct)
    {
        // The effective rule the session resolves with, and only contacts their owner proved: a notice
        // to an address anyone could have typed into a profile would be a leak, not an alert.
        var sql = $"""
            SELECT u.username AS Username,
                   CASE WHEN u.email_verified_at IS NOT NULL THEN u.email END AS Email,
                   CASE WHEN u.phone_verified_at IS NOT NULL THEN u.phone END AS Phone,
                   EXISTS (SELECT 1 FROM auth.user_appearance a
                           WHERE a.user_id = u.id AND a.settings ->> 'language' = 'fa') AS Persian
            FROM auth.user_account u
            WHERE u.is_active
              AND @permission = ANY(ARRAY({IdentitySql.GrantedPermissionCodes("u.id")}))
            ORDER BY u.username
            """;

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var rows = await connection.QueryAsync<NoticeRecipient>(Command(
            sql, new { permission = Permissions.SystemAdmin }, ct)).ConfigureAwait(false);

        return rows.AsList();
    }

    /// <inheritdoc />
    public async Task MarkSentAsync(long id, int recipients, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        await connection.ExecuteAsync(Command("""
            UPDATE auth.security_notice
            SET sent_at = now(), recipients = @recipients, attempts = attempts + 1, last_error = NULL
            WHERE id = @id
            """, new { id, recipients }, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task RecordUndeliveredAsync(long id, string reason, bool attempted, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        await connection.ExecuteAsync(Command("""
            UPDATE auth.security_notice
            SET last_error = left(@reason, 500),
                attempts = attempts + CASE WHEN @attempted THEN 1 ELSE 0 END
            WHERE id = @id
            """, new { id, reason, attempted }, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<SecurityNotice>> RecentAsync(int limit, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var rows = await connection.QueryAsync<SecurityNotice>(Command(
            $"SELECT {Columns} FROM auth.security_notice ORDER BY raised_at DESC, id DESC LIMIT @limit",
            new { limit }, ct)).ConfigureAwait(false);

        return rows.AsList();
    }

    private const string Columns = """
        id AS Id, kind AS Kind, subject AS Subject, body AS Body, raised_at AS RaisedAt,
        sent_at AS SentAt, recipients AS Recipients, last_error AS LastError
        """;

    private CommandDefinition Command(string sql, object? parameters, CancellationToken ct) =>
        new(sql, parameters, commandTimeout: _commandTimeout, cancellationToken: ct);

    /// <summary>The session-level lock, held on its own connection until disposed.</summary>
    private sealed class Lease(NpgsqlConnection connection) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            try
            {
                await connection.ExecuteAsync(
                    "SELECT pg_advisory_unlock(hashtext('quadrasense.security.notices'))").ConfigureAwait(false);
            }
            finally
            {
                // Closing the connection would release it anyway; unlocking first returns a clean
                // connection to the pool.
                await connection.DisposeAsync().ConfigureAwait(false);
            }
        }
    }
}
