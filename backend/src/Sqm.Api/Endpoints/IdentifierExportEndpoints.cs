using System.Diagnostics;
using System.Globalization;
using Microsoft.Extensions.Options;
using Sqm.Api.Auth;
using Sqm.Application.Explorer;
using Sqm.Application.IdentifierExports;
using Sqm.Application.Identity;
using Sqm.Application.Planning;
using Sqm.Application.Quality;
using Sqm.Application.Risk;
using Sqm.Contracts.IdentifierExports;

namespace Sqm.Api.Endpoints;

/// <summary>What the three sources of a file that names somebody read from.</summary>
internal sealed record ExportServices(
    IIdentifierExportStore Store, IOptionsMonitor<IdentifierExportOptions> Rule, IAuditLog Audit, TimeProvider Clock,
    IExplorerEngine Explorer, IOptions<ExplorerOptions> ExplorerLimits,
    IRiskReader Risk, IFeedQualityReader Quality, IOptions<FeedQualityOptions> QualityOptions, IOptionsMonitor<RiskOptions> RiskOptions,
    IPlanningReader Planning);

/// <summary>A request for a file, checked: what it is made from, what it names and how many rows it holds now - or what refuses it.</summary>
internal sealed record ExportCheck(ExportDefinition? Definition, IReadOnlyList<string> Identifiers, long Rows, IResult? Refusal)
{
    public static ExportCheck Refused(IResult refusal) => new(null, [], 0, refusal);
}

/// <summary>A file made, with its rows, or - without any - what refused it.</summary>
internal sealed record ExportFile(IResult Result, long? Rows);

/// <summary>Files that name numbers, SIMs or handsets: asked for with a reason, decided by a second person where that is due, downloaded.</summary>
/// <remarks>
/// <para>
/// <b>One rule for all of them</b> (ADR-038, the product owner's decision of 2026-12-23), wherever the file is made: a
/// recorded reason; an allowance of rows for each person each day (<c>IdentifierExport:DailyRows</c>), within which it is
/// approved at once; over it a second person (<c>campaign.approve</c>, never one's own request). A campaign list keeps the
/// stricter rule of 2026-10-21: always a second person above <c>IdentifierExport:CampaignThreshold</c>, which is 0.
/// </para>
/// <para>
/// <b>The page that lists the rows checks them.</b> Explorer, Risk and Planning each check a request here as they check
/// their own page, with the same permissions, and make the file. This class keeps the rule.
/// </para>
/// <para>
/// <b>Never more than was approved.</b> A file is made when it is downloaded, from the data of that day - a campaign list
/// from the run it was counted on - and stops at the rows that were counted when it was asked for. Every step is audited
/// with the request's id, count and reason, and with the names of the fields a query uses; never with an identifier.
/// </para>
/// </remarks>
public static class IdentifierExportEndpoints
{
    /// <summary>Registers the routes.</summary>
    public static IEndpointRouteBuilder MapIdentifierExportEndpoints(this IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        var builder = app.MapGroup("/api/v1/identifier-exports").WithTags("Identifier exports").RequireAuthorization();

        builder.MapGet("/", ListAsync).WithName("ListIdentifierExports")
            .WithSummary("One's own requests, or everybody's for an approver, with one's allowance today and the rule in force.");
        builder.MapPost("/", CreateAsync).WithName("RequestIdentifierExport")
            .WithSummary("Asks for a file that names somebody, with a reason. Approved at once within the day's allowance.");
        builder.MapPost("/{id:long}/approve", (long id, IdentifierExportDecision body, HttpContext http, [AsParameters] ExportServices services,
                CancellationToken ct) => DecideAsync(id, approve: true, body, http, services, ct))
            .WithName("ApproveIdentifierExport").WithSummary("Approves someone else's request.");
        builder.MapPost("/{id:long}/reject", (long id, IdentifierExportDecision body, HttpContext http, [AsParameters] ExportServices services,
                CancellationToken ct) => DecideAsync(id, approve: false, body, http, services, ct))
            .WithName("RejectIdentifierExport").WithSummary("Rejects someone else's request.");
        builder.MapPost("/{id:long}/withdraw", WithdrawAsync).WithName("WithdrawIdentifierExport")
            .WithSummary("Withdraws one's own request.");
        builder.MapPost("/{id:long}/download", DownloadAsync).WithName("DownloadIdentifierExport")
            .WithSummary("The approved file as CSV, made now, with at most the rows that were approved.");

        return app;
    }

    // ------------------------------------------------------------------ routes

    private static async Task<IResult> ListAsync(HttpContext http, [AsParameters] ExportServices services, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);
        if (!user.Can(Permissions.DataExport) && !user.Can(Permissions.CampaignExport) && !user.Can(Permissions.CampaignApprove))
        {
            return Forbidden("Identifier exports need the \"data.export\", \"campaign.export\" or \"campaign.approve\" permission.");
        }

        var requests = await services.Store.ListAsync(user.Can(Permissions.CampaignApprove) ? null : user.UserId, 200, ct).ConfigureAwait(false);
        var taken = await services.Store.TakenTodayAsync(user.UserId, ct).ConfigureAwait(false);
        var rule = services.Rule.CurrentValue;

        return Results.Ok(new IdentifierExportList(
            [.. requests.Select(r => View(r, user, services))], new ExportAllowance(rule.DailyRows, taken), rule.CampaignThreshold, rule.ValidHours));
    }

    private static async Task<IResult> CreateAsync(
        IdentifierExportCreate request, HttpContext http, [AsParameters] ExportServices services, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);
        var user = CurrentUser.Require(http);

        var needs = request.Source switch
        {
            "explorer" => (Held: user.Can(Permissions.ExplorerQuery) && user.Can(Permissions.DataExport),
                "A file from Explorer needs both the \"explorer.query\" and \"data.export\" permissions."),
            "risk" => (user.Can(Permissions.RiskView) && user.Can(Permissions.DataExport),
                "A file of a risk list needs both the \"risk.view\" and \"data.export\" permissions."),
            "campaign" => (user.Can(Permissions.CampaignExport) && user.Can(Permissions.LookupSubscriber),
                "A campaign list needs both the \"campaign.export\" and \"lookup.subscriber\" permissions."),
            _ => ((bool Held, string Otherwise)?)null,
        };

        if (needs is not { } needed)
        {
            return Invalid("source", "\"explorer\", \"risk\" or \"campaign\".");
        }

        if (!needed.Held)
        {
            await services.Audit.WriteAsync(Entry(user, http, "identifier.export.request", AuditOutcome.Denied, null, new()
            {
                ["source"] = request.Source,
            }), ct).ConfigureAwait(false);
            return Forbidden(needed.Otherwise);
        }

        var purpose = request.Purpose?.Trim() ?? string.Empty;
        if (purpose.Length is < 10 or > 1000)
        {
            return Invalid("purpose", "Say why the file is needed: 10 to 1,000 characters. It is shown to whoever approves it and audited.");
        }

        var check = request.Source switch
        {
            "explorer" => await ExplorerEndpoints.CheckFileAsync(request.Query, http, services, ct).ConfigureAwait(false),
            "risk" => await RiskEndpoints.CheckFileAsync(request.List, http, services, ct).ConfigureAwait(false),
            _ => await CampaignLists.CheckFileAsync(request, services, ct).ConfigureAwait(false),
        };
        if (check.Definition is null)
        {
            return check.Refusal!;
        }

        if (check.Rows == 0)
        {
            return Results.Problem(statusCode: StatusCodes.Status422UnprocessableEntity, title: "Nothing to list",
                detail: "The file would hold no rows.");
        }

        var rule = services.Rule.CurrentValue;
        var created = await services.Store.CreateAsync(
            new NewIdentifierExport(check.Definition, check.Identifiers, check.Rows, purpose, user.UserId), rule, ct).ConfigureAwait(false);

        await services.Audit.WriteAsync(Entry(user, http, "identifier.export.request", AuditOutcome.Success, created.Id, new(Facts(created.Definition))
        {
            ["identifiers"] = string.Join(",", created.Identifiers),
            ["rows"] = created.RowCount,
            ["needsApproval"] = created.NeedsApproval,
            ["purpose"] = purpose,
        }), ct).ConfigureAwait(false);

        return Results.Created($"/api/v1/identifier-exports/{created.Id}", View(created, user, services));
    }

    private static async Task<IResult> DecideAsync(
        long id, bool approve, IdentifierExportDecision? body, HttpContext http, ExportServices services, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);
        var action = approve ? "identifier.export.approve" : "identifier.export.reject";

        if (!user.Can(Permissions.CampaignApprove))
        {
            await services.Audit.WriteAsync(Entry(user, http, action, AuditOutcome.Denied, id, new()), ct).ConfigureAwait(false);
            return Forbidden("Deciding an identifier export needs the \"campaign.approve\" permission.");
        }

        var note = body?.Note?.Trim();
        if (note is { Length: > 1000 })
        {
            return Invalid("note", "At most 1,000 characters.");
        }

        var (outcome, request) = await services.Store.DecideAsync(
            id, user.UserId, approve, note, DateTimeOffset.UtcNow.AddHours(services.Rule.CurrentValue.ValidHours), ct).ConfigureAwait(false);

        switch (outcome)
        {
            case ExportDecisionOutcome.NotFound:
                return Results.NotFound();
            case ExportDecisionOutcome.OwnRequest:
                await services.Audit.WriteAsync(Entry(user, http, action, AuditOutcome.Denied, id, new() { ["why"] = "own request" }), ct).ConfigureAwait(false);
                return Forbidden("A second person decides: nobody approves or rejects their own request.");
            case ExportDecisionOutcome.NotPending:
                return Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "Already decided",
                    detail: $"This request is {request?.Status}.");
        }

        await services.Audit.WriteAsync(Entry(user, http, action, AuditOutcome.Success, id, new()
        {
            ["rows"] = request!.RowCount,
            ["requestedBy"] = request.RequestedByName,
            ["note"] = note,
        }), ct).ConfigureAwait(false);

        return Results.Ok(View(request, user, services));
    }

    private static async Task<IResult> WithdrawAsync(long id, HttpContext http, [AsParameters] ExportServices services, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);
        if (!await services.Store.WithdrawAsync(id, user.UserId, ct).ConfigureAwait(false))
        {
            return Results.NotFound();
        }

        await services.Audit.WriteAsync(Entry(user, http, "identifier.export.withdraw", AuditOutcome.Success, id, new()), ct).ConfigureAwait(false);
        return Results.NoContent();
    }

    private static async Task<IResult> DownloadAsync(long id, HttpContext http, [AsParameters] ExportServices services, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);
        var request = await services.Store.GetAsync(id, ct).ConfigureAwait(false);

        // Only the requester, still holding what the file needs, of a request approved and not expired.
        string? refusal = request is null || request.RequestedBy != user.UserId
            ? "not yours"
            : !Allowed(user, request.Definition, services)
                ? "permission"
                : request.Status != "approved"
                    ? request.Status
                    : Expired(request)
                        ? "expired"
                        : null;

        if (refusal is not null)
        {
            await services.Audit.WriteAsync(Entry(user, http, "identifier.export.download", AuditOutcome.Denied, id, new() { ["why"] = refusal }), ct)
                .ConfigureAwait(false);
            return refusal switch
            {
                "not yours" => Results.NotFound(),
                "permission" => Forbidden("You no longer hold the permissions this file needs."),
                "expired" => Results.Problem(statusCode: StatusCodes.Status410Gone, title: "Expired",
                    detail: "The approval has run out. Ask again: the rows are counted afresh."),
                _ => Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "Not approved", detail: $"This request is {refusal}."),
            };
        }

        var file = request!.Definition switch
        {
            ExplorerExportDefinition d => await ExplorerEndpoints.MakeFileAsync(d.Query, request.RowCount, http, services, ct).ConfigureAwait(false),
            RiskExportDefinition d => await RiskEndpoints.MakeFileAsync(d.List, request.RowCount, http, services, ct).ConfigureAwait(false),
            CampaignListDefinition d => await CampaignLists.MakeFileAsync(id, d, request.RowCount, http, services, ct).ConfigureAwait(false),
            _ => throw new UnreachableException(),
        };
        if (file.Rows is not { } rows)
        {
            return file.Result;
        }

        await services.Store.RecordDownloadAsync(id, ct).ConfigureAwait(false);
        await services.Audit.WriteAsync(Entry(user, http, "identifier.export.download", AuditOutcome.Success, id, new(Facts(request.Definition))
        {
            ["identifiers"] = string.Join(",", request.Identifiers),
            ["rows"] = rows,
            ["approvedRows"] = request.RowCount,
            ["masked"] = !user.Can(Permissions.IdentifierReveal),
        }), ct).ConfigureAwait(false);

        return file.Result;
    }

    // ------------------------------------------------------------------ helpers

    /// <summary>What a page's own export answers when its file would name somebody: that is asked for here.</summary>
    internal static IResult NeedsReason() => Results.Problem(
        statusCode: StatusCodes.Status403Forbidden, title: "A reason is needed",
        detail: "This file names numbers, SIMs or handsets, so a reason is asked for first. Reload the page and export again.");

    /// <summary>What this rule answers for a file that names nobody: its own page exports that.</summary>
    internal static IResult NamesNobody() => Results.Problem(
        statusCode: StatusCodes.Status422UnprocessableEntity, title: "No identifiers in this file",
        detail: "This file names no number, SIM or handset, so it needs no reason. Export it from its own page.");

    internal static IResult Invalid(string field, string message) =>
        Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    private static bool Expired(IdentifierExportRecord request) => request.ExpiresAt is { } expires && expires <= DateTimeOffset.UtcNow;

    /// <summary>Whether this person may hold such a file now: what its page asks, and what an export asks.</summary>
    private static bool Allowed(AuthenticatedUser user, ExportDefinition definition, ExportServices services) => definition switch
    {
        CampaignListDefinition => user.Can(Permissions.CampaignExport) && user.Can(Permissions.LookupSubscriber),
        ExplorerExportDefinition d => user.Can(Permissions.ExplorerQuery) && user.Can(Permissions.DataExport)
            && ExplorerEndpoints.MayRun(d.Query, user, services.ExplorerLimits.Value),
        RiskExportDefinition d => user.Can(Permissions.RiskView) && user.Can(Permissions.DataExport) && RiskEndpoints.MayList(d.List.Rule, user),
        _ => false,
    };

    private static IdentifierExportView View(IdentifierExportRecord r, AuthenticatedUser user, ExportServices services) => new(
        r.Id, Subject(r.Definition), r.Identifiers, r.RowCount, r.Reason, r.RequestedByName, Iso(r.RequestedAt)!,
        r.NeedsApproval, r.Status, r.DecidedByName, Iso(r.DecidedAt), r.DecisionNote, Iso(r.ExpiresAt), r.Downloads,
        CanDownload: r.RequestedBy == user.UserId && r.Status == "approved" && !Expired(r) && Allowed(user, r.Definition, services),
        CanDecide: r.Status == "pending" && r.RequestedBy != user.UserId && user.Can(Permissions.CampaignApprove));

    private static ExportSubject Subject(ExportDefinition definition) => definition switch
    {
        ExplorerExportDefinition d => new ExplorerExportSubject(d.Query.Dataset.ToString(), d.Conditions),
        RiskExportDefinition d => new RiskExportSubject(d.List.Rule, d.List.View ?? "risk", d.AsOf),
        CampaignListDefinition d => new CampaignExportSubject(
            d.View, d.Class, d.Reason, new CampaignExportFilter(d.Vendor, d.Model, d.DeviceType), d.AsOfSequence, d.AsOfDate),
        _ => throw new UnreachableException(),
    };

    /// <summary>What a file is made from, for the audit log: names of fields, rules and classes, never a value a query looks for.</summary>
    private static Dictionary<string, object?> Facts(ExportDefinition definition) => definition switch
    {
        ExplorerExportDefinition d => new(StringComparer.Ordinal)
        {
            ["source"] = "explorer",
            ["dataset"] = d.Query.Dataset.ToString(),
            ["fields"] = string.Join(",", d.Conditions),
            ["columns"] = string.Join(",", d.Query.Columns ?? []),
            ["groupBy"] = string.Join(",", d.Query.GroupBy ?? []),
        },
        RiskExportDefinition d => new(StringComparer.Ordinal)
        {
            ["source"] = "risk",
            ["rule"] = d.List.Rule,
            ["view"] = d.List.View,
            ["threshold"] = d.List.Threshold,
            ["tacsThreshold"] = d.List.TacsThreshold,
            ["deviceTypes"] = string.Join(",", d.List.DeviceTypes ?? []),
            ["level"] = d.List.Level,
            ["newOnly"] = d.List.NewOnly,
        },
        CampaignListDefinition d => new(StringComparer.Ordinal)
        {
            ["source"] = "campaign",
            ["view"] = d.View,
            ["class"] = d.Class,
            ["reason"] = d.Reason,
            ["vendor"] = d.Vendor,
            ["model"] = d.Model,
            ["deviceType"] = d.DeviceType,
            ["run"] = d.RunId,
        },
        _ => throw new UnreachableException(),
    };

    private static string? Iso(DateTimeOffset? value) =>
        value?.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture);

    private static IResult Forbidden(string detail) =>
        Results.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Not permitted", detail: detail);

    private static AuditEntry Entry(
        AuthenticatedUser user, HttpContext http, string action, AuditOutcome outcome, long? id, Dictionary<string, object?> detail) =>
        new(user.Username, action, AuditCategory.Data, outcome, user.UserId, "identifier_export",
            TargetId: id?.ToString(CultureInfo.InvariantCulture),
            Ip: http.Connection.RemoteIpAddress?.ToString(), UserAgent: http.Request.Headers.UserAgent.ToString(),
            CorrelationId: http.TraceIdentifier, Detail: detail);
}
