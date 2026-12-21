using System.Globalization;
using Dapper;
using Microsoft.Extensions.Options;
using Npgsql;
using Sqm.Application.Audit;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Infrastructure.Audit;

/// <summary>The audit chain in PostgreSQL: <c>audit.seal</c>, <c>audit.chain_check</c>, <c>audit.export_cursor</c>.</summary>
/// <remarks>
/// Both audit tables are chained - the identity events and the import platform's own - because the
/// Audit Log page shows both as one trail, and a trail that is evidence in half its rows is not.
/// </remarks>
public sealed class PostgresAuditChainStore : IAuditChainStore
{
    /// <summary>The name of the SIEM's cursor row.</summary>
    public const string SiemCursor = "siem";

    // Every column as stored, and the same expressions on every path that reads an entry: the seal
    // is computed from these values, so the sealer, the verifier and the exporter must see them alike.
    private const string EventColumns = """
        'event' AS Source, e.id AS EntryId,
        (extract(epoch FROM e.occurred_at) * 1000000)::bigint AS OccurredMicros,
        e.actor_user_id AS ActorUserId, e.actor_name AS Actor, e.action AS Action,
        e.category AS Category, e.outcome AS Outcome,
        e.target_type AS TargetType, e.target_id AS TargetId, e.target_name AS TargetName,
        NULL::bigint AS JobId, NULL::bigint AS FileId, NULL::bigint AS TacVersionId,
        host(e.source_ip) AS SourceIp, e.user_agent AS UserAgent,
        e.correlation_id AS CorrelationId, e.detail::text AS Detail
        """;

    // The category, outcome and target are what the Audit Log page shows an import entry with
    // (audit.event_log); the seal covers the job, file and TAC version columns themselves.
    private const string ImportColumns = """
        'import' AS Source, a.id AS EntryId,
        (extract(epoch FROM a.occurred_at) * 1000000)::bigint AS OccurredMicros,
        NULL::bigint AS ActorUserId, a.actor AS Actor, a.action AS Action,
        'import' AS Category, 'success' AS Outcome,
        CASE WHEN a.job_id IS NOT NULL THEN 'import_job'
             WHEN a.tac_version_id IS NOT NULL THEN 'tac_version'
             WHEN a.file_id IS NOT NULL THEN 'import_file' END AS TargetType,
        COALESCE(a.job_id, a.tac_version_id, a.file_id)::text AS TargetId, NULL::text AS TargetName,
        a.job_id AS JobId, a.file_id AS FileId, a.tac_version_id AS TacVersionId,
        host(a.source_ip) AS SourceIp, NULL::text AS UserAgent,
        a.correlation_id AS CorrelationId, a.detail::text AS Detail
        """;

    private const int VerifyBatch = 2000;
    private readonly Dictionary<string, byte[]> _retired = new(StringComparer.Ordinal);

    private readonly IdentityDataSource _db;
    private readonly int _commandTimeout;

    /// <summary>Creates the store.</summary>
    public PostgresAuditChainStore(IdentityDataSource db, IOptions<PostgresOptions> postgres, IOptions<AuthOptions>? auth = null)
    {
        ArgumentNullException.ThrowIfNull(postgres);

        foreach (var old in auth?.Value.TwoStep.PreviousSecretKeys ?? [])
        {
            var retired = AuditChain.DeriveKey(old) ?? throw new InvalidOperationException("Invalid retired key.");
            _retired[AuditChain.KeyId(retired)] = retired;
        }
        _db = db;
        _commandTimeout = postgres.Value.CommandTimeoutSeconds;
    }

    // =======================================================================
    // Sealing
    // =======================================================================

    /// <inheritdoc />
    public async Task<IReadOnlyList<SealedAuditEntry>?> SealPendingAsync(
        byte[] key, string keyId, bool everything, int limit, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(key);

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(ct).ConfigureAwait(false);

        // One sealer at a time across every replica; the sequence's primary key would refuse a second
        // anyway, but it would refuse it after the work.
        var mine = await connection.ExecuteScalarAsync<bool>(Command(
            "SELECT pg_try_advisory_xact_lock(hashtext('quadrasense.audit.seal'))", null, transaction, ct))
            .ConfigureAwait(false);

        if (!mine)
        {
            await transaction.RollbackAsync(ct).ConfigureAwait(false);
            return null;
        }

        var last = await connection.QuerySingleOrDefaultAsync<SealRow>(Command(
            "SELECT seq AS Seq, mac AS Mac, key_id AS KeyId, source AS Source, entry_id AS EntryId "
            + "FROM audit.seal ORDER BY seq DESC LIMIT 1", null, transaction, ct)).ConfigureAwait(false);

        // Rows become visible in the order their transactions commit, not the order of their ids, so
        // what is sealed is "every row with no seal", never "every id above the last". The last day is
        // enough each few seconds - the oldest transaction that could still commit an entry is minutes
        // old - and the whole trail is looked through hourly, and the first time.
        var since = everything || last is null ? DateTimeOffset.MinValue : DateTimeOffset.UtcNow.AddDays(-1);

        var pending = (await connection.QueryAsync<AuditChainRow>(Command($"""
            SELECT * FROM (
                SELECT {EventColumns}
                FROM audit.event e
                WHERE e.occurred_at >= @since
                  AND NOT EXISTS (SELECT 1 FROM audit.seal s WHERE s.source = 'event' AND s.entry_id = e.id)
                UNION ALL
                SELECT {ImportColumns}
                FROM imports.import_audit a
                WHERE a.occurred_at >= @since
                  AND NOT EXISTS (SELECT 1 FROM audit.seal s WHERE s.source = 'import' AND s.entry_id = a.id)
            ) pending
            ORDER BY OccurredMicros, Source, EntryId
            LIMIT @limit
            """, new { since, limit }, transaction, ct)).ConfigureAwait(false)).AsList();

        if (pending.Count == 0)
        {
            await transaction.RollbackAsync(ct).ConfigureAwait(false);
            return [];
        }

        var seq = last?.Seq ?? 0;
        var previous = last is null ? AuditChain.Genesis : Convert.ToHexStringLower(last.Mac);
        var sealedEntries = new List<SealedAuditEntry>(pending.Count);

        foreach (var entry in pending)
        {
            seq++;
            var mac = AuditChain.Seal(key, seq, previous, entry);
            previous = Convert.ToHexStringLower(mac);
            sealedEntries.Add(new SealedAuditEntry(seq, previous, keyId, entry));
        }

        await connection.ExecuteAsync(Command("""
            INSERT INTO audit.seal (seq, source, entry_id, mac, key_id)
            SELECT * FROM unnest(@seqs::bigint[], @sources::text[], @ids::bigint[], @macs::bytea[], @keyIds::text[])
            """, new
        {
            seqs = sealedEntries.Select(s => s.Seq).ToArray(),
            sources = sealedEntries.Select(s => s.Entry.Source).ToArray(),
            ids = sealedEntries.Select(s => s.Entry.EntryId).ToArray(),
            macs = sealedEntries.Select(s => Convert.FromHexString(s.MacHex)).ToArray(),
            keyIds = sealedEntries.Select(_ => keyId).ToArray(),
        }, transaction, ct)).ConfigureAwait(false);

        await transaction.CommitAsync(ct).ConfigureAwait(false);
        return sealedEntries;
    }

    // =======================================================================
    // Checking
    // =======================================================================

    /// <inheritdoc />
    public async Task<AuditIntegrity> VerifyAsync(
        byte[]? key, string? keyId, long highestSeen, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var unsealed = await CountUnsealedAsync(connection, ct).ConfigureAwait(false);

        var result = key is null || keyId is null
            ? new AuditIntegrity(
                AuditIntegrityStatus.Unavailable, DateTimeOffset.UtcNow, 0, unsealed, 0, null,
                "This server has no key (Auth:TwoStep:SecretKey), so the audit trail is not sealed.")
            : await WalkAsync(connection, null, key, keyId, highestSeen, ct).ConfigureAwait(false) with
            {
                Unsealed = unsealed,
            };

        await RecordAsync(connection, result, ct).ConfigureAwait(false);
        return result;
    }

    /// <summary>
    /// Walks the chain on a connection the caller holds, recording nothing.
    /// </summary>
    /// <remarks>
    /// Internal so that a test can change or remove an entry inside a transaction, walk the chain
    /// inside the same transaction, see the change found, and roll back: proving the check never
    /// leaves a broken chain in the shared development database.
    /// </remarks>
    internal async Task<AuditIntegrity> WalkAsync(
        NpgsqlConnection connection, NpgsqlTransaction? transaction, byte[] key, string keyId,
        long highestSeen, CancellationToken ct)
    {
        var expected = 1L;
        var previous = AuditChain.Genesis;
        long unverifiable = 0;
        long? brokenAt = null;
        string? problem = null;

        while (brokenAt is null)
        {
            var seals = (await connection.QueryAsync<SealRow>(Command("""
                SELECT seq AS Seq, mac AS Mac, key_id AS KeyId, source AS Source, entry_id AS EntryId
                FROM audit.seal WHERE seq >= @from ORDER BY seq LIMIT @limit
                """, new { from = expected, limit = VerifyBatch }, transaction, ct)).ConfigureAwait(false)).AsList();

            if (seals.Count == 0)
            {
                break;
            }

            var entries = await ReadEntriesAsync(connection, transaction, seals, ct).ConfigureAwait(false);

            foreach (var seal in seals)
            {
                if (seal.Seq != expected)
                {
                    (brokenAt, problem) = (expected, string.Create(CultureInfo.InvariantCulture,
                        $"Seal {expected} is missing: the chain goes from {expected - 1} to {seal.Seq}."));
                    break;
                }

                if (!entries.TryGetValue((seal.Source, seal.EntryId), out var entry))
                {
                    (brokenAt, problem) = (seal.Seq, string.Create(CultureInfo.InvariantCulture,
                        $"The {seal.Source} entry {seal.EntryId} that seal {seal.Seq} covers is gone."));
                    break;
                }

                var verificationKey = seal.KeyId == keyId ? key : _retired.GetValueOrDefault(seal.KeyId);
                if (verificationKey == null)
                {
                    unverifiable++;
                }
                else if (!AuditChain.Matches(verificationKey, seal.Seq, previous, entry, seal.Mac))
                {
                    (brokenAt, problem) = (seal.Seq, string.Create(CultureInfo.InvariantCulture,
                        $"The {seal.Source} entry {seal.EntryId} no longer matches seal {seal.Seq}: the entry or a seal before it was changed."));
                    break;
                }

                // The stored seal, not the recomputed one, is what the next seal covers: a seal made
                // under another key still links the chain, and a changed seal shows at the next.
                previous = Convert.ToHexStringLower(seal.Mac);
                expected++;
            }
        }

        var sealedCount = expected - 1;

        // The one removal the database alone cannot show: the newest entries taken away together with
        // their seals. This process saw a longer chain.
        if (brokenAt is null && highestSeen > sealedCount)
        {
            (brokenAt, problem) = (sealedCount + 1, string.Create(CultureInfo.InvariantCulture,
                $"The chain ends at {sealedCount}, but this server has seen it reach {highestSeen}: the newest entries and their seals were removed."));
        }

        return new AuditIntegrity(
            brokenAt is null ? AuditIntegrityStatus.Intact : AuditIntegrityStatus.Broken,
            DateTimeOffset.UtcNow, sealedCount, 0, unverifiable, brokenAt, problem);
    }

    /// <inheritdoc />
    public async Task<AuditIntegrity?> LatestCheckAsync(CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var row = await connection.QuerySingleOrDefaultAsync<CheckRow>(Command("""
            SELECT status AS Status, checked_at AS CheckedAt, sealed AS Sealed, unsealed AS Unsealed,
                   unverifiable AS Unverifiable, first_broken_seq AS FirstBrokenSeq, problem AS Problem
            FROM audit.chain_check ORDER BY id DESC LIMIT 1
            """, null, null, ct)).ConfigureAwait(false);

        return row is null
            ? null
            : new AuditIntegrity(row.Status, row.CheckedAt, row.Sealed, row.Unsealed, row.Unverifiable,
                row.FirstBrokenSeq, row.Problem);
    }

    // =======================================================================
    // The SIEM's cursor
    // =======================================================================

    /// <inheritdoc />
    public async Task<int?> ExportNextAsync(
        int limit, Func<IReadOnlyList<SealedAuditEntry>, CancellationToken, Task> send, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(send);

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(ct).ConfigureAwait(false);

        // One sender, or the collector receives everything once per replica.
        var mine = await connection.ExecuteScalarAsync<bool>(Command(
            "SELECT pg_try_advisory_xact_lock(hashtext('quadrasense.audit.export'))", null, transaction, ct))
            .ConfigureAwait(false);

        if (!mine)
        {
            await transaction.RollbackAsync(ct).ConfigureAwait(false);
            return null;
        }

        var sentThrough = await connection.ExecuteScalarAsync<long>(Command(
            "SELECT last_seq FROM audit.export_cursor WHERE name = @name FOR UPDATE",
            new { name = SiemCursor }, transaction, ct)).ConfigureAwait(false);

        var seals = (await connection.QueryAsync<SealRow>(Command("""
            SELECT seq AS Seq, mac AS Mac, key_id AS KeyId, source AS Source, entry_id AS EntryId
            FROM audit.seal WHERE seq > @after ORDER BY seq LIMIT @limit
            """, new { after = sentThrough, limit }, transaction, ct)).ConfigureAwait(false)).AsList();

        if (seals.Count == 0)
        {
            await transaction.RollbackAsync(ct).ConfigureAwait(false);
            return 0;
        }

        var entries = await ReadEntriesAsync(connection, transaction, seals, ct).ConfigureAwait(false);

        // A seal whose entry is gone is sent as what remains of it, not skipped: the collector is the
        // copy that has to show the gap.
        var batch = seals.Select(s => new SealedAuditEntry(
            s.Seq, Convert.ToHexStringLower(s.Mac), s.KeyId,
            entries.TryGetValue((s.Source, s.EntryId), out var e)
                ? e
                : new AuditChainRow
                {
                    Source = s.Source, EntryId = s.EntryId, Actor = "(entry missing)",
                    Action = "audit.entry.missing", Category = "system", Outcome = "failure",
                })).ToList();

        // Delivered first, moved after: a failure here rolls the cursor back, and the batch is sent
        // again. At least once, never silently skipped; the sequence number lets a collector drop a
        // repeat.
        await send(batch, ct).ConfigureAwait(false);

        await connection.ExecuteAsync(Command("""
            UPDATE audit.export_cursor
            SET last_seq = @through, last_success_at = now(), failing_since = NULL, last_error = NULL,
                updated_at = now()
            WHERE name = @name
            """, new { through = seals[^1].Seq, name = SiemCursor }, transaction, ct)).ConfigureAwait(false);

        await transaction.CommitAsync(ct).ConfigureAwait(false);
        return batch.Count;
    }

    /// <inheritdoc />
    public async Task RecordExportFailureAsync(string problem, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        await connection.ExecuteAsync(Command("""
            UPDATE audit.export_cursor
            SET failing_since = COALESCE(failing_since, now()), last_error = left(@error, 500),
                updated_at = now()
            WHERE name = @name
            """, new { error = problem, name = SiemCursor }, null, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task RecordExportReachableAsync(CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        await connection.ExecuteAsync(Command("""
            UPDATE audit.export_cursor SET failing_since = NULL, last_error = NULL, updated_at = now()
            WHERE name = @name AND failing_since IS NOT NULL
            """, new { name = SiemCursor }, null, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<AuditExportState> ExportStateAsync(CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        return await connection.QuerySingleAsync<AuditExportState>(Command("""
            SELECT c.last_seq AS SentThrough,
                   COALESCE((SELECT max(seq) FROM audit.seal), 0) AS SealedThrough,
                   c.last_success_at AS LastSuccessAt, c.failing_since AS FailingSince,
                   c.last_error AS LastError
            FROM audit.export_cursor c WHERE c.name = @name
            """, new { name = SiemCursor }, null, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<long> ResendFromAsync(
        long fromSeq, string actor, AuthenticationContext context, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(context);

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(ct).ConfigureAwait(false);

        var previous = await connection.ExecuteScalarAsync<long>(Command(
            "SELECT last_seq FROM audit.export_cursor WHERE name = @name FOR UPDATE",
            new { name = SiemCursor }, transaction, ct)).ConfigureAwait(false);

        var resumeAfter = Math.Max(0, fromSeq - 1);

        await connection.ExecuteAsync(Command("""
            UPDATE audit.export_cursor SET last_seq = @resumeAfter, updated_at = now(), updated_by = @actor
            WHERE name = @name
            """, new { resumeAfter, actor, name = SiemCursor }, transaction, ct)).ConfigureAwait(false);

        var actorId = await IdentitySql.ResolveActorIdAsync(connection, transaction, actor, _commandTimeout, ct)
            .ConfigureAwait(false);

        await IdentitySql.WriteAuditAsync(connection, transaction, new AuditEntry(
            ActorName: actor,
            Action: "audit.export.resend",
            Category: AuditCategory.System,
            Outcome: AuditOutcome.Success,
            ActorUserId: actorId,
            Ip: context.Ip,
            UserAgent: context.UserAgent,
            CorrelationId: context.CorrelationId,
            Detail: new Dictionary<string, object?> { ["fromSeq"] = resumeAfter + 1, ["sentThrough"] = previous }),
            _commandTimeout, ct).ConfigureAwait(false);

        await transaction.CommitAsync(ct).ConfigureAwait(false);
        return resumeAfter + 1;
    }

    // =======================================================================

    private async Task<Dictionary<(string Source, long Id), AuditChainRow>> ReadEntriesAsync(
        NpgsqlConnection connection, NpgsqlTransaction? transaction, IReadOnlyList<SealRow> seals,
        CancellationToken ct)
    {
        var events = seals.Where(s => s.Source == AuditChainRow.EventSource).Select(s => s.EntryId).ToArray();
        var imports = seals.Where(s => s.Source == AuditChainRow.ImportSource).Select(s => s.EntryId).ToArray();

        var rows = new List<AuditChainRow>(seals.Count);

        if (events.Length > 0)
        {
            rows.AddRange(await connection.QueryAsync<AuditChainRow>(Command(
                $"SELECT {EventColumns} FROM audit.event e WHERE e.id = ANY(@ids)",
                new { ids = events }, transaction, ct)).ConfigureAwait(false));
        }

        if (imports.Length > 0)
        {
            rows.AddRange(await connection.QueryAsync<AuditChainRow>(Command(
                $"SELECT {ImportColumns} FROM imports.import_audit a WHERE a.id = ANY(@ids)",
                new { ids = imports }, transaction, ct)).ConfigureAwait(false));
        }

        return rows.ToDictionary(r => (r.Source, r.EntryId));
    }

    private async Task<long> CountUnsealedAsync(NpgsqlConnection connection, CancellationToken ct) =>
        // A minute's grace: an entry that new is waiting for the next round, not missed.
        await connection.ExecuteScalarAsync<long>(Command("""
            SELECT (SELECT count(*) FROM audit.event e
                    WHERE e.occurred_at < now() - interval '1 minute'
                      AND NOT EXISTS (SELECT 1 FROM audit.seal s WHERE s.source = 'event' AND s.entry_id = e.id))
                 + (SELECT count(*) FROM imports.import_audit a
                    WHERE a.occurred_at < now() - interval '1 minute'
                      AND NOT EXISTS (SELECT 1 FROM audit.seal s WHERE s.source = 'import' AND s.entry_id = a.id))
            """, null, null, ct)).ConfigureAwait(false);

    private async Task RecordAsync(NpgsqlConnection connection, AuditIntegrity result, CancellationToken ct) =>
        await connection.ExecuteAsync(Command("""
            INSERT INTO audit.chain_check (status, sealed, unsealed, unverifiable, first_broken_seq, problem)
            VALUES (@Status, @Sealed, @Unsealed, @Unverifiable, @FirstBrokenSeq, @Problem)
            """, result, null, ct)).ConfigureAwait(false);

    private CommandDefinition Command(
        string sql, object? parameters, NpgsqlTransaction? transaction, CancellationToken ct) =>
        new(sql, parameters, transaction, _commandTimeout, cancellationToken: ct);

    private sealed class SealRow
    {
        public long Seq { get; set; }
        public byte[] Mac { get; set; } = [];
        public string KeyId { get; set; } = string.Empty;
        public string Source { get; set; } = string.Empty;
        public long EntryId { get; set; }
    }

    private sealed class CheckRow
    {
        public string Status { get; set; } = AuditIntegrityStatus.Unchecked;
        public DateTimeOffset CheckedAt { get; set; }
        public long Sealed { get; set; }
        public long Unsealed { get; set; }
        public long Unverifiable { get; set; }
        public long? FirstBrokenSeq { get; set; }
        public string? Problem { get; set; }
    }
}
