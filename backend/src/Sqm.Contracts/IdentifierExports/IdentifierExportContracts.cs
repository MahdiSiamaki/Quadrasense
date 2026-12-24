using System.Text.Json.Serialization;
using Sqm.Contracts.Explorer;
using Sqm.Contracts.Risk;

namespace Sqm.Contracts.IdentifierExports;

/// <summary>A request for a file that names numbers, SIMs or handsets: what it is made from, and why it is wanted.</summary>
/// <param name="Source">"explorer", "risk" or "campaign"; it decides which of the rest is read.</param>
/// <param name="Purpose">Why the file is wanted - kept, shown to whoever decides, and audited. 10 to 1,000 characters.</param>
/// <param name="Query">Explorer: the query. Its page counts for nothing: a file starts at the first row.</param>
/// <param name="List">Risk: the list. Its page counts for nothing either.</param>
/// <param name="View">Campaign: "sunset", "esim" or "slots".</param>
/// <param name="Class">Campaign: the class to list.</param>
/// <param name="Reason">Campaign: for the not-assessable class, the reason to narrow to.</param>
/// <param name="Vendor">Campaign: the vendor filter, if any.</param>
/// <param name="Model">Campaign: the model filter, if any.</param>
/// <param name="DeviceType">Campaign: the device type filter, if any.</param>
/// <param name="RunId">Campaign: the planning run; the newest when null.</param>
public sealed record IdentifierExportCreate(
    string? Source = null, string? Purpose = null, ExplorerQueryRequest? Query = null, RiskListRequest? List = null,
    string? View = null, string? Class = null, string? Reason = null, string? Vendor = null, string? Model = null,
    string? DeviceType = null, ulong? RunId = null);

/// <summary>A decision on someone else's request.</summary>
public sealed record IdentifierExportDecision(string? Note);

/// <summary>What a file holds, as facts for the page to put into words. Never an identifier, nor a value a query looked for.</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "source")]
[JsonDerivedType(typeof(ExplorerExportSubject), "explorer")]
[JsonDerivedType(typeof(RiskExportSubject), "risk")]
[JsonDerivedType(typeof(CampaignExportSubject), "campaign")]
public abstract record ExportSubject;

/// <summary>The rows of an Explorer query.</summary>
/// <param name="Dataset">Bindings or Events.</param>
/// <param name="Conditions">The fields it narrows by, by their labels.</param>
public sealed record ExplorerExportSubject(string Dataset, IReadOnlyList<string> Conditions) : ExportSubject;

/// <summary>A risk list.</summary>
/// <param name="Rule">The rule.</param>
/// <param name="View">"risk" or "dataQuality".</param>
/// <param name="AsOf">The day the list was of when it was asked for, yyyy-MM-dd.</param>
public sealed record RiskExportSubject(string Rule, string View, string? AsOf) : ExportSubject;

/// <summary>A campaign list: one class of one planning run.</summary>
/// <param name="View">The planning view.</param>
/// <param name="Class">The class listed.</param>
/// <param name="Reason">The not-assessable reason narrowed to, if any.</param>
/// <param name="Filter">The filters, as set.</param>
/// <param name="AsOfSequence">The delivery the list is of.</param>
/// <param name="AsOfDate">That delivery's business date.</param>
public sealed record CampaignExportSubject(
    string View, string Class, string? Reason, CampaignExportFilter Filter, int AsOfSequence, string? AsOfDate) : ExportSubject;

/// <summary>The filters of a campaign list.</summary>
public sealed record CampaignExportFilter(string? Vendor, string? Model, string? DeviceType);

/// <summary>A request as the page shows it.</summary>
/// <param name="Id">The request.</param>
/// <param name="Subject">What the file holds.</param>
/// <param name="Identifiers">What it names: msisdn, imsi, imei.</param>
/// <param name="RowCount">Rows counted when it was asked for: the file never holds more.</param>
/// <param name="Purpose">Why it was asked for.</param>
/// <param name="RequestedBy">Who asked.</param>
/// <param name="RequestedAt">When, ISO UTC.</param>
/// <param name="NeedsApproval">Over the day's allowance, or a campaign list: a second person decides.</param>
/// <param name="Status">pending, approved, rejected or withdrawn.</param>
/// <param name="DecidedBy">Who decided, if anyone.</param>
/// <param name="DecidedAt">When.</param>
/// <param name="DecisionNote">What they said.</param>
/// <param name="ExpiresAt">Until when an approved file can be downloaded.</param>
/// <param name="Downloads">How many times it has been.</param>
/// <param name="CanDownload">Whether this caller may download it now.</param>
/// <param name="CanDecide">Whether this caller may approve or reject it.</param>
public sealed record IdentifierExportView(
    long Id, ExportSubject Subject, IReadOnlyList<string> Identifiers, long RowCount, string Purpose, string RequestedBy, string RequestedAt,
    bool NeedsApproval, string Status, string? DecidedBy, string? DecidedAt, string? DecisionNote, string? ExpiresAt,
    int Downloads, bool CanDownload, bool CanDecide);

/// <summary>What the caller may take out today without a second person.</summary>
/// <param name="Rows">Rows allowed, from midnight in Tehran.</param>
/// <param name="Taken">Rows asked for within it so far.</param>
public sealed record ExportAllowance(long Rows, long Taken);

/// <summary>The requests the caller may see, and the rule in force.</summary>
/// <param name="Requests">Newest first: one's own, or everybody's for an approver.</param>
/// <param name="Allowance">The caller's own allowance.</param>
/// <param name="CampaignThreshold">Campaign lists larger than this need a second person; 0 means every one does.</param>
/// <param name="ValidHours">How long an approved file can be downloaded.</param>
public sealed record IdentifierExportList(
    IReadOnlyList<IdentifierExportView> Requests, ExportAllowance Allowance, long CampaignThreshold, int ValidHours);
