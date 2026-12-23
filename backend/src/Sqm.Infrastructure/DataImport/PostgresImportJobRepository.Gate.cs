using System.Text.Json;
using Dapper;
using Sqm.Application.DataImport;

namespace Sqm.Infrastructure.DataImport;

/// <summary>
/// Files stopped at the gate: held, let in, refused (migration 033).
/// </summary>
public sealed partial class PostgresImportJobRepository
{
    /// <summary>
    /// Whether a person refused the file of a day, for the queue's rule about earlier days: the day of the job
    /// aliased <c>earlier</c> goes without a file, whatever became of the attempts before the refusal.
    /// </summary>
    /// <remarks>
    /// Up to the refused job and no further. The same day imported again is a new job, and later days wait
    /// for it as they would for any other.
    /// </remarks>
    private const string DayRefused = """
        EXISTS (SELECT 1
                  FROM imports.import_hold h
                  JOIN imports.import_job refused ON refused.id = h.job_id
                 WHERE h.decision = 'refused'
                   AND refused.source_code = earlier.source_code
                   AND refused.business_date = earlier.business_date
                   AND refused.id >= earlier.id)
        """;

    private static readonly JsonSerializerOptions HoldJson = new(JsonSerializerDefaults.Web);

    /// <inheritdoc />
    public async Task<bool> IsLetInAsync(long fileId, CancellationToken ct)
    {
        await using var connection = await OpenAsync(ct).ConfigureAwait(false);

        return await connection.ExecuteScalarAsync<bool>(Command("""
            SELECT EXISTS (SELECT 1 FROM imports.import_job j
                             LEFT JOIN imports.import_hold h ON h.job_id = j.id
                            WHERE j.file_id = @fileId
                              AND (h.decision = 'released' OR j.status IN ('COMPLETED', 'PARTIALLY_COMPLETED')))
            """, new { fileId }, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<bool> HoldAsync(
        long jobId, HoldRequest request, long rowsInput, DateOnly? businessDate, string workerId, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);

        await using var connection = await OpenAsync(ct).ConfigureAwait(false);

        // One statement, so the job is never held without its reason. A cancel that came first matches no
        // row here; the lease then runs out and the sweep ends the job as cancelled.
        const string Sql = """
            WITH held AS (
                UPDATE imports.import_job
                   SET status = 'HELD', current_stage = NULL, worker_id = NULL, lease_expires_at = NULL,
                       business_date = COALESCE(@date, business_date), rows_input = @rows
                 WHERE id = @job AND worker_id = @worker AND NOT cancel_requested
                RETURNING id),
            cleared AS (
                DELETE FROM imports.import_progress p USING held WHERE p.job_id = held.id)
            INSERT INTO imports.import_hold (job_id, files, measures)
            SELECT id, @files, @measures::jsonb FROM held
            """;

        return await connection.ExecuteAsync(Command(Sql, new
        {
            job = jobId,
            worker = workerId,
            date = businessDate,
            rows = rowsInput,
            files = (short)request.Files,
            measures = JsonSerializer.Serialize(request.Measures, HoldJson),
        }, ct)).ConfigureAwait(false) == 1;
    }

    /// <inheritdoc />
    public async Task<HoldDecisionResult> DecideHoldAsync(
        long jobId, bool letIn, string reason, string actor, CancellationToken ct)
    {
        await using var connection = await OpenAsync(ct).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(ct).ConfigureAwait(false);

        // Locked, then decided: of two people answering at once, one finds it decided.
        var status = await connection.ExecuteScalarAsync<string?>(Command(
            "SELECT status::text FROM imports.import_job WHERE id = @job FOR UPDATE",
            new { job = jobId }, ct, transaction)).ConfigureAwait(false);

        if (status != "HELD")
        {
            await transaction.RollbackAsync(ct).ConfigureAwait(false);
            return status is null ? HoldDecisionResult.NotFound : HoldDecisionResult.NotHeld;
        }

        await connection.ExecuteAsync(Command("""
            UPDATE imports.import_hold
               SET decision = @decision, decided_by = @actor, decided_at = now(), reason = @reason
             WHERE job_id = @job
            """, new { job = jobId, decision = letIn ? "released" : "refused", actor, reason }, ct, transaction))
            .ConfigureAwait(false);

        // Either way the look it got at the gate is not when it started, or a file that waited a weekend for an
        // answer would read as an import of three days. Let in, that look is not one of its attempts either.
        await connection.ExecuteAsync(Command(letIn
            ? """
              UPDATE imports.import_job
                 SET status = 'QUEUED', started_at = NULL, max_attempts = max_attempts + 1
               WHERE id = @job
              """
            : "UPDATE imports.import_job SET status = 'CANCELLED', started_at = NULL, finished_at = now() WHERE id = @job",
            new { job = jobId }, ct, transaction)).ConfigureAwait(false);

        await AppendEventCoreAsync(
            connection, transaction, jobId, letIn ? "info" : "warning", null,
            letIn ? $"Let in by {actor}: {reason}" : $"Refused by {actor}: {reason}", null, ct).ConfigureAwait(false);

        await WriteAuditCoreAsync(
            connection, transaction, actor, letIn ? "import.release" : "import.refuse", jobId, null, null, null,
            new { reason }, ct).ConfigureAwait(false);

        await transaction.CommitAsync(ct).ConfigureAwait(false);
        return HoldDecisionResult.Taken;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<HeldImport>> GetHeldAsync(CancellationToken ct)
    {
        await using var connection = await OpenAsync(ct).ConfigureAwait(false);
        var rows = await connection.QueryAsync<HoldRow>(Command(
            HoldSql + " WHERE j.status = 'HELD' ORDER BY j.business_date, j.id", null, ct)).ConfigureAwait(false);

        return [.. rows.Select(r => new HeldImport(
            r.JobId, r.SourceCode, r.OriginalFileName, r.BusinessDate, r.HeldAt, r.WaitingBehind, r.Compared()))];
    }

    private const string HoldSql = """
        SELECT j.id AS JobId, j.source_code AS SourceCode, f.original_file_name AS OriginalFileName,
               j.business_date AS BusinessDate, h.held_at AS HeldAt, h.files::int AS Files,
               (SELECT count(*)::int FROM imports.import_job q
                 WHERE q.source_code = j.source_code
                   AND q.status IN ('QUEUED', 'RETRYING')
                   AND q.business_date > j.business_date) AS WaitingBehind,
               h.measures::text AS Measures, h.decision AS Decision, h.decided_by AS DecidedBy,
               h.decided_at AS DecidedAt, h.reason AS Reason
          FROM imports.import_hold h
          JOIN imports.import_job j ON j.id = h.job_id
          JOIN imports.import_file f ON f.id = j.file_id
        """;

    // In the reader's column order: Dapper matches a record constructor by position.
    private sealed record HoldRow(
        long JobId, string SourceCode, string OriginalFileName, DateOnly? BusinessDate, DateTimeOffset HeldAt, int Files,
        int WaitingBehind, string Measures, string? Decision, string? DecidedBy, DateTimeOffset? DecidedAt, string? Reason)
    {
        public List<HoldMeasure> Compared() =>
            JsonSerializer.Deserialize<List<HoldMeasure>>(Measures, HoldJson) ?? [];

        public ImportHold ToHold() => new(HeldAt, Files, WaitingBehind, Compared(), Decision, DecidedBy, DecidedAt, Reason);
    }
}
