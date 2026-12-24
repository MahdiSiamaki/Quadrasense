using System.Text.Json;
using System.Text.Json.Serialization;
using Dapper;
using Microsoft.Extensions.Options;
using Sqm.Application.IdentifierExports;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Infrastructure.Identity;

/// <summary>Requests for files that name somebody, in PostgreSQL (operational migrations 021 and 035).</summary>
/// <remarks>
/// <para>
/// A request and the question whether it needs a second person are one INSERT, behind a lock of the person's own: the
/// second of two at once waits, and then counts what the first one took.
/// </para>
/// <para>
/// A decision is one conditional UPDATE: pending, and not by the requester. A second decider racing the
/// first finds nothing pending; a requester deciding their own request is refused here and, failing
/// that, by the table's own CHECK.
/// </para>
/// </remarks>
public sealed class PostgresIdentifierExportStore : IIdentifierExportStore
{
    /// <summary>The JSON the API speaks - camelCase, enums by name - so a kept query reads back as it was sent.</summary>
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private readonly IdentityDataSource _db;
    private readonly int _commandTimeout;

    /// <summary>Creates the store over the operational database.</summary>
    public PostgresIdentifierExportStore(IdentityDataSource db, IOptions<PostgresOptions> postgres)
    {
        ArgumentNullException.ThrowIfNull(postgres);
        _db = db;
        _commandTimeout = postgres.Value.CommandTimeoutSeconds;
    }

    private const string Select = """
        SELECT r.id AS Id, r.source AS Source, r.definition::text AS Definition, array_to_string(r.identifiers, ',') AS Identifiers,
               r.row_count AS RowCount, r.reason AS Reason,
               r.requested_by AS RequestedBy, req.username AS RequestedByName, r.requested_at AS RequestedAt,
               r.needs_approval AS NeedsApproval, r.status AS Status,
               r.decided_by AS DecidedBy, dec.username AS DecidedByName, r.decided_at AS DecidedAt,
               r.decision_note AS DecisionNote, r.expires_at AS ExpiresAt, r.downloads AS Downloads,
               r.last_downloaded_at AS LastDownloadedAt
        FROM campaign.export_request AS r
        JOIN auth.user_account AS req ON req.id = r.requested_by
        LEFT JOIN auth.user_account AS dec ON dec.id = r.decided_by
        """;

    /// <summary>
    /// What a person took today without a second person. A file somebody approved is not theirs to answer for, and a
    /// second download of a file is no second file.
    /// </summary>
    private const string Taken = """
        (SELECT coalesce(sum(t.row_count), 0)::bigint FROM campaign.export_request AS t
          WHERE t.requested_by = @requestedBy AND NOT t.needs_approval
            AND t.requested_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Tehran') AT TIME ZONE 'Asia/Tehran')
        """;

    /// <inheritdoc />
    public async Task<IdentifierExportRecord> CreateAsync(NewIdentifierExport request, IdentifierExportOptions rule, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(rule);

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(ct).ConfigureAwait(false);
        await connection.ExecuteAsync(new CommandDefinition(
            "SELECT pg_advisory_xact_lock(hashtextextended('campaign.export_request:' || @requestedBy::bigint, 0))",
            new { requestedBy = request.RequestedBy }, transaction, _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        var id = await connection.ExecuteScalarAsync<long>(new CommandDefinition(
            $"""
            INSERT INTO campaign.export_request
                   (source, definition, identifiers, row_count, reason, requested_by, needs_approval, status, expires_at)
            SELECT @source, @definition::jsonb, @identifiers, @rowCount, @reason, @requestedBy, n.needs,
                   CASE WHEN n.needs THEN 'pending' ELSE 'approved' END, CASE WHEN n.needs THEN NULL ELSE @expiresAt END
              FROM (SELECT @tooLarge OR @rowCount > @dailyRows - {Taken} AS needs) AS n
            RETURNING id
            """,
            new
            {
                source = SourceOf(request.Definition),
                definition = JsonSerializer.Serialize(request.Definition, request.Definition.GetType(), Json),
                identifiers = request.Identifiers.ToArray(),
                rowCount = request.RowCount,
                reason = request.Reason.Trim(),
                requestedBy = request.RequestedBy,
                tooLarge = request.Definition is CampaignListDefinition && request.RowCount > rule.CampaignThreshold,
                dailyRows = rule.DailyRows,
                expiresAt = DateTimeOffset.UtcNow.AddHours(rule.ValidHours),
            },
            transaction, _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);
        await transaction.CommitAsync(ct).ConfigureAwait(false);

        return (await GetAsync(id, ct).ConfigureAwait(false))!;
    }

    /// <inheritdoc />
    public async Task<long> TakenTodayAsync(long requestedBy, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        return await connection.ExecuteScalarAsync<long>(new CommandDefinition(
            $"SELECT {Taken}", new { requestedBy }, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<IdentifierExportRecord>> ListAsync(long? requestedBy, int limit, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var rows = await connection.QueryAsync<Row>(new CommandDefinition(
            $"""
            {Select}
            WHERE (@requestedBy::bigint IS NULL OR r.requested_by = @requestedBy)
            ORDER BY r.status = 'pending' DESC, r.requested_at DESC, r.id DESC LIMIT @limit
            """,
            new { requestedBy, limit }, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);
        return [.. rows.Select(Map).OrderByDescending(r => r.RequestedAt).ThenByDescending(r => r.Id)];
    }

    /// <inheritdoc />
    public async Task<IdentifierExportRecord?> GetAsync(long id, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var row = await connection.QuerySingleOrDefaultAsync<Row>(new CommandDefinition(
            $"{Select} WHERE r.id = @id", new { id }, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);
        return row is null ? null : Map(row);
    }

    /// <inheritdoc />
    public async Task<(ExportDecisionOutcome Outcome, IdentifierExportRecord? Request)> DecideAsync(
        long id, long decidedBy, bool approve, string? note, DateTimeOffset? expiresAt, CancellationToken ct)
    {
        var current = await GetAsync(id, ct).ConfigureAwait(false);
        if (current is null)
        {
            return (ExportDecisionOutcome.NotFound, null);
        }

        if (current.RequestedBy == decidedBy)
        {
            return (ExportDecisionOutcome.OwnRequest, current);
        }

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var changed = await connection.ExecuteAsync(new CommandDefinition(
            """
            UPDATE campaign.export_request
            SET status = CASE WHEN @approve THEN 'approved' ELSE 'rejected' END,
                decided_by = @decidedBy, decided_at = now(), decision_note = @note,
                expires_at = CASE WHEN @approve THEN @expiresAt ELSE NULL END
            WHERE id = @id AND status = 'pending' AND requested_by <> @decidedBy
            """,
            new { id, decidedBy, approve, note = string.IsNullOrWhiteSpace(note) ? null : note.Trim(), expiresAt },
            commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        return changed == 0
            ? (ExportDecisionOutcome.NotPending, current)
            : (ExportDecisionOutcome.Decided, await GetAsync(id, ct).ConfigureAwait(false));
    }

    /// <inheritdoc />
    public async Task<bool> WithdrawAsync(long id, long requestedBy, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        return await connection.ExecuteAsync(new CommandDefinition(
            """
            UPDATE campaign.export_request SET status = 'withdrawn', expires_at = NULL
            WHERE id = @id AND requested_by = @requestedBy AND status IN ('pending', 'approved')
            """,
            new { id, requestedBy }, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false) > 0;
    }

    /// <inheritdoc />
    public async Task RecordDownloadAsync(long id, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await connection.ExecuteAsync(new CommandDefinition(
            "UPDATE campaign.export_request SET downloads = downloads + 1, last_downloaded_at = now() WHERE id = @id",
            new { id }, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);
    }

    private static string SourceOf(ExportDefinition definition) => definition switch
    {
        ExplorerExportDefinition => "explorer",
        RiskExportDefinition => "risk",
        _ => "campaign",
    };

    private static ExportDefinition Read(string source, string json) => source switch
    {
        "explorer" => JsonSerializer.Deserialize<ExplorerExportDefinition>(json, Json)!,
        "risk" => JsonSerializer.Deserialize<RiskExportDefinition>(json, Json)!,
        _ => JsonSerializer.Deserialize<CampaignListDefinition>(json, Json)!,
    };

    private static IdentifierExportRecord Map(Row r) => new(
        r.Id, Read(r.Source, r.Definition), r.Identifiers.Split(','), r.RowCount, r.Reason,
        r.RequestedBy, r.RequestedByName, r.RequestedAt, r.NeedsApproval, r.Status,
        r.DecidedBy, r.DecidedByName, r.DecidedAt, r.DecisionNote, r.ExpiresAt, r.Downloads, r.LastDownloadedAt);

    private sealed record Row(
        long Id, string Source, string Definition, string Identifiers, long RowCount, string Reason, long RequestedBy, string RequestedByName,
        DateTimeOffset RequestedAt, bool NeedsApproval, string Status, long? DecidedBy, string? DecidedByName,
        DateTimeOffset? DecidedAt, string? DecisionNote, DateTimeOffset? ExpiresAt, int Downloads, DateTimeOffset? LastDownloadedAt);
}
