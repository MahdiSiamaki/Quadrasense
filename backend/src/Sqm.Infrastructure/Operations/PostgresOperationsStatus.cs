using Dapper;
using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Application.Operations;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Infrastructure.Operations;

/// <summary>The system's own state, read for the metrics endpoint and the Security page (ADR-029).</summary>
public sealed class PostgresOperationsStatus : IOperationsStatus
{
    private readonly IdentityDataSource _db;
    private readonly int _commandTimeout;

    /// <summary>Creates the reader.</summary>
    public PostgresOperationsStatus(IdentityDataSource db, IOptions<PostgresOptions> postgres)
    {
        ArgumentNullException.ThrowIfNull(postgres);

        _db = db;
        _commandTimeout = postgres.Value.CommandTimeoutSeconds;
    }

    /// <inheritdoc />
    public async Task<OperationsSnapshot> SnapshotAsync(CancellationToken ct)
    {
        // One round trip, every number a scrape reports. Each is a lookup on a small table or an index.
        var sql = $"""
            WITH chain AS (SELECT status, checked_at, sealed, unsealed FROM audit.chain_check ORDER BY id DESC LIMIT 1)
            SELECT (SELECT status FROM chain) AS ChainStatus,
                   (SELECT extract(epoch FROM checked_at)::float8 FROM chain) AS ChainCheckedAt,
                   COALESCE((SELECT sealed FROM chain), 0) AS ChainSealed,
                   COALESCE((SELECT unsealed FROM chain), 0) AS ChainUnsealed,
                   COALESCE((SELECT max(seq) FROM audit.seal), 0) AS SealedThrough,
                   COALESCE((SELECT last_seq FROM audit.export_cursor WHERE name = 'siem'), 0) AS SentThrough,
                   (SELECT extract(epoch FROM failing_since)::float8 FROM audit.export_cursor WHERE name = 'siem') AS ExportFailingSince,
                   (SELECT extract(epoch FROM max(finished_at))::float8 FROM ops.backup_run WHERE status = 'ok') AS BackupLastSuccess,
                   (SELECT extract(epoch FROM max(finished_at))::float8 FROM ops.backup_run WHERE status = 'failed') AS BackupLastFailure,
                   (SELECT size_bytes FROM ops.backup_run WHERE status = 'ok' ORDER BY finished_at DESC LIMIT 1) AS BackupLastSizeBytes,
                   (SELECT extract(epoch FROM min(started_at))::float8 FROM ops.backup_run) AS BackupWatchSince,
                   (SELECT count(*) FROM audit.event
                    WHERE action = 'auth.login' AND outcome = 'failure'
                      AND occurred_at > now() - interval '15 minutes') AS SignInFailures15m,
                   (SELECT count(*) FROM auth.user_account WHERE locked_until > now()) AS AccountsLocked,
                   (SELECT count(*) FROM auth.security_notice WHERE sent_at IS NULL) AS NoticesPending,
                   (SELECT count(*) FROM auth.user_account u
                    WHERE u.is_active
                      AND @critical::text[] <@ ARRAY({IdentitySql.GrantedPermissionCodes("u.id")})) AS Administrators
            """;

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        return await connection.QuerySingleAsync<OperationsSnapshot>(new CommandDefinition(
            sql, new { critical = Permissions.AdministrationCritical.ToArray() },
            commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<SecretExpiry>> SecretExpiriesAsync(CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var rows = await connection.QueryAsync<SecretExpiry>(new CommandDefinition("""
            SELECT client_id AS ClientId, extract(epoch FROM secret_expires_at)::float8 AS ExpiresAt
            FROM integration.client WHERE is_active ORDER BY client_id
            """, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        return rows.AsList();
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<BackupRun>> RecentBackupsAsync(int limit, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var rows = await connection.QueryAsync<BackupRun>(new CommandDefinition("""
            SELECT id AS Id, status AS Status, started_at AS StartedAt, finished_at AS FinishedAt,
                   file AS File, size_bytes AS SizeBytes, sha256 AS Sha256, error AS Error
            FROM ops.backup_run ORDER BY started_at DESC, id DESC LIMIT @limit
            """, new { limit }, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        return rows.AsList();
    }
}
