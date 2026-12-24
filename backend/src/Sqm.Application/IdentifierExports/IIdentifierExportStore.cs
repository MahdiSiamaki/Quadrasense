using Sqm.Contracts.Explorer;
using Sqm.Contracts.Risk;

namespace Sqm.Application.IdentifierExports;

/// <summary>The configuration section <c>IdentifierExport</c>: how much may leave without a second person (ADR-038).</summary>
/// <remarks>
/// The product owner's decisions of 2026-10-21 (campaign lists) and 2026-12-23 (every other file that names somebody).
/// The sizes are settings, not constants, because what counts as much is the operator's to say.
/// </remarks>
public sealed class IdentifierExportOptions
{
    /// <summary>The configuration section's name.</summary>
    public const string SectionName = "IdentifierExport";

    /// <summary>Rows one person may take out each day, from midnight in Tehran, before a second person decides.</summary>
    public long DailyRows { get; set; } = 10_000;

    /// <summary>
    /// A campaign list of more numbers than this waits for a second person whatever is left of the allowance. 0, the
    /// default, sends every campaign list to one.
    /// </summary>
    public long CampaignThreshold { get; set; }

    /// <summary>How long an approved file can be downloaded, in hours.</summary>
    public int ValidHours { get; set; } = 72;
}

/// <summary>What a file is made from when it is downloaded. Never the rows it will hold.</summary>
public abstract record ExportDefinition;

/// <summary>An Explorer query. Its values can be identifiers, so it is shown to nobody but by its fields.</summary>
/// <param name="Query">The query, as it was sent.</param>
/// <param name="Conditions">The labels of the fields it narrows by.</param>
public sealed record ExplorerExportDefinition(ExplorerQueryRequest Query, IReadOnlyList<string> Conditions) : ExportDefinition;

/// <summary>A risk list.</summary>
/// <param name="List">The list, as it was sent.</param>
/// <param name="AsOf">The day it was of when it was asked for, yyyy-MM-dd. The file is of the newest.</param>
public sealed record RiskExportDefinition(RiskListRequest List, string? AsOf) : ExportDefinition;

/// <summary>A campaign list: one class of one planning run, narrowed as the page was.</summary>
/// <param name="View">"sunset", "esim" or "slots".</param>
/// <param name="Class">The class listed.</param>
/// <param name="Reason">For the not-assessable class, the reason narrowed to, if any.</param>
/// <param name="Vendor">The vendor filter, if any.</param>
/// <param name="Model">The model filter, if any.</param>
/// <param name="DeviceType">The device type filter, if any.</param>
/// <param name="RunId">The planning run it was counted on - and will be read from.</param>
/// <param name="AsOfSequence">That run's delivery.</param>
/// <param name="AsOfDate">That delivery's business date.</param>
public sealed record CampaignListDefinition(
    string View, string Class, string? Reason, string? Vendor, string? Model, string? DeviceType,
    ulong RunId, int AsOfSequence, string? AsOfDate) : ExportDefinition;

/// <summary>A request to record.</summary>
/// <param name="Definition">What the file is made from.</param>
/// <param name="Identifiers">What it names: msisdn, imsi, imei.</param>
/// <param name="RowCount">How many rows it holds now.</param>
/// <param name="Reason">Why it is wanted.</param>
/// <param name="RequestedBy">Who asks.</param>
public sealed record NewIdentifierExport(
    ExportDefinition Definition, IReadOnlyList<string> Identifiers, long RowCount, string Reason, long RequestedBy);

/// <summary>A request for a file that names somebody, as the operational store holds it.</summary>
public sealed record IdentifierExportRecord(
    long Id,
    ExportDefinition Definition,
    IReadOnlyList<string> Identifiers,
    long RowCount,
    string Reason,
    long RequestedBy,
    string RequestedByName,
    DateTimeOffset RequestedAt,
    bool NeedsApproval,
    string Status,
    long? DecidedBy,
    string? DecidedByName,
    DateTimeOffset? DecidedAt,
    string? DecisionNote,
    DateTimeOffset? ExpiresAt,
    int Downloads,
    DateTimeOffset? LastDownloadedAt);

/// <summary>What a decision on a request came to.</summary>
public enum ExportDecisionOutcome
{
    /// <summary>Approved or rejected as asked.</summary>
    Decided,

    /// <summary>No such request.</summary>
    NotFound,

    /// <summary>It was already decided or withdrawn.</summary>
    NotPending,

    /// <summary>The decider is the requester: a second person is the point.</summary>
    OwnRequest,
}

/// <summary>Requests for files that name somebody, in the operational database (operational migrations 021 and 035).</summary>
public interface IIdentifierExportStore
{
    /// <summary>
    /// Records a request. Approved at once when it fits into what is left of the person's allowance today, and - a
    /// campaign list - into the threshold; otherwise it waits for a second person. The question and the answer are one
    /// step: two requests of one person at the same moment cannot both take what is left.
    /// </summary>
    Task<IdentifierExportRecord> CreateAsync(NewIdentifierExport request, IdentifierExportOptions rule, CancellationToken ct);

    /// <summary>Rows this person has asked for since midnight in Tehran without a second person.</summary>
    Task<long> TakenTodayAsync(long requestedBy, CancellationToken ct);

    /// <summary>
    /// Requests, newest first: one person's, or everybody's when <paramref name="requestedBy"/> is null. One still waiting
    /// is always among them, however many came after it.
    /// </summary>
    Task<IReadOnlyList<IdentifierExportRecord>> ListAsync(long? requestedBy, int limit, CancellationToken ct);

    /// <summary>One request, or null.</summary>
    Task<IdentifierExportRecord?> GetAsync(long id, CancellationToken ct);

    /// <summary>Approves or rejects a pending request - never by its requester - in one statement.</summary>
    Task<(ExportDecisionOutcome Outcome, IdentifierExportRecord? Request)> DecideAsync(
        long id, long decidedBy, bool approve, string? note, DateTimeOffset? expiresAt, CancellationToken ct);

    /// <summary>Withdraws one's own pending or approved request.</summary>
    Task<bool> WithdrawAsync(long id, long requestedBy, CancellationToken ct);

    /// <summary>Counts a download.</summary>
    Task RecordDownloadAsync(long id, CancellationToken ct);
}
