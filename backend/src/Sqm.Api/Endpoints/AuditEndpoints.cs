using Microsoft.Extensions.Options;
using Sqm.Api.Audit;
using Sqm.Api.Auth;
using Sqm.Application.Audit;
using Sqm.Application.Identity;

namespace Sqm.Api.Endpoints;

/// <summary>The audit log.</summary>
/// <remarks>
/// Read-only, and there is no write endpoint by design. Entries are written by the code that
/// performs the action, inside the same transaction where one exists - an API that accepts audit
/// entries would let a caller author the record of what they did.
/// </remarks>
public static class AuditEndpoints
{
    /// <summary>Registers the audit routes.</summary>
    public static IEndpointRouteBuilder MapAuditEndpoints(this IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        var group = app.MapGroup("/api/v1/audit")
            .WithTags("Audit")
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.AuditView);

        group.MapGet("/", QueryAsync)
            .WithName("QueryAuditLog")
            .WithSummary("Audit entries, filtered and paged, newest first.");

        group.MapGet("/actions", ActionsAsync)
            .WithName("ListAuditActions")
            .WithSummary("Distinct action codes present in the log, for the filter.");

        group.MapPost("/download", LogDownloads.AuditAsync)
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.DataExport)
            .WithName("DownloadAuditLog");

        // The chain and its copy in the SIEM (ADR-028).
        group.MapGet("/integrity", IntegrityAsync)
            .WithName("AuditIntegrity")
            .WithSummary("Whether every audit entry still matches its seal, as last checked.");

        group.MapPost("/integrity/verify", VerifyAsync)
            .WithName("VerifyAuditIntegrity")
            .WithSummary("Checks the whole chain now.");

        group.MapGet("/export", ExportStatusAsync)
            .WithName("AuditExportStatus")
            .WithSummary("Where the audit trail is sent, how far, and whether sending is failing.");

        group.MapPost("/export/resend", ResendAsync)
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.SystemAdmin)
            .WithName("ResendAuditTrail")
            .WithSummary("Sends the audit trail to the SIEM again, from an entry on.");

        return app;
    }

    private static async Task<IResult> IntegrityAsync(
        AuditChainMonitor monitor, IAuditChainStore store, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(monitor);
        ArgumentNullException.ThrowIfNull(store);

        var latest = monitor.Latest ?? await store.LatestCheckAsync(ct).ConfigureAwait(false);

        return Results.Ok(latest ?? new AuditIntegrity(
            monitor.Key is null ? AuditIntegrityStatus.Unavailable : AuditIntegrityStatus.Unchecked,
            null, 0, 0, 0, null, null));
    }

    private static async Task<IResult> VerifyAsync(AuditChainMonitor monitor, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(monitor);

        // A walk of the whole chain is a few seconds of database work; a second press within half a
        // minute is answered with the walk just made.
        return Results.Ok(await monitor.VerifyAsync(TimeSpan.FromSeconds(30), ct).ConfigureAwait(false));
    }

    private static async Task<IResult> ExportStatusAsync(
        IAuditChainStore store, IOptions<AuditOptions> options, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(store);
        ArgumentNullException.ThrowIfNull(options);

        var syslog = options.Value.Syslog;
        var state = await store.ExportStateAsync(ct).ConfigureAwait(false);

        return Results.Ok(new AuditExportResponse(
            syslog.IsConfigured, syslog.Describe(), state.SentThrough, state.SealedThrough,
            state.LastSuccessAt, state.FailingSince, state.LastError,
            (int)syslog.AlertAfter.TotalMinutes));
    }

    private static async Task<IResult> ResendAsync(
        ResendRequest request, HttpContext http, IAuditChainStore store, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(store);

        if (request.FromSeq is not > 0)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["fromSeq"] = ["Give the first entry to send again: 1 sends the whole trail."],
            });
        }

        var from = await store.ResendFromAsync(
            request.FromSeq.Value, CurrentUser.Require(http).Username, CurrentUser.Context(http), ct)
            .ConfigureAwait(false);

        return Results.Ok(new ResendResponse(from));
    }

    private static async Task<IResult> QueryAsync(
        IAuditLog audit,
        string? search,
        string? action,
        string? category,
        string? outcome,
        long? actorUserId,
        string? actor,
        string? sourceIp,
        string? correlationId,
        DateTimeOffset? from,
        DateTimeOffset? to,
        // Nullable for the same reason as the user list: a non-nullable int is a REQUIRED query
        // parameter to a minimal API.
        int? page,
        int? pageSize,
        CancellationToken ct)
    {
        // Both filters parse leniently: an unrecognised value becomes "no filter" rather than a
        // validation error, because these arrive from URL state and a stale link should show the
        // log rather than an error page.
        AuditCategory? parsedCategory =
            Enum.TryParse<AuditCategory>(category, ignoreCase: true, out var c) && Enum.IsDefined(c) ? c : null;

        AuditOutcome? parsedOutcome =
            Enum.TryParse<AuditOutcome>(outcome, ignoreCase: true, out var o) && Enum.IsDefined(o) ? o : null;

        var result = await audit.QueryAsync(new AuditQuery(
            search, action, parsedCategory, parsedOutcome, actorUserId, from, to,
            page is > 0 ? page.Value : 1, pageSize is > 0 ? pageSize.Value : 50, actor, sourceIp, correlationId), ct)
            .ConfigureAwait(false);

        return Results.Ok(result);
    }

    private static async Task<IResult> ActionsAsync(IAuditLog audit, CancellationToken ct) =>
        Results.Ok(await audit.GetActionsAsync(ct).ConfigureAwait(false));
}

/// <summary>The SIEM export, for the status page.</summary>
/// <param name="Enabled">A collector is configured.</param>
/// <param name="Target">Where entries go: host, port, protocol and format.</param>
/// <param name="SentThrough">The last sequence number delivered.</param>
/// <param name="SealedThrough">The last sequence number sealed.</param>
/// <param name="LastSuccessAt">When entries were last delivered.</param>
/// <param name="FailingSince">When sending began to fail, while it is failing.</param>
/// <param name="LastError">The last failure.</param>
/// <param name="AlertAfterMinutes">How long a failure lasts before the administrators are told.</param>
public sealed record AuditExportResponse(
    bool Enabled,
    string Target,
    long SentThrough,
    long SealedThrough,
    DateTimeOffset? LastSuccessAt,
    DateTimeOffset? FailingSince,
    string? LastError,
    int AlertAfterMinutes);

/// <summary>Send again from this entry on.</summary>
public sealed record ResendRequest(long? FromSeq);

/// <summary>Where sending resumes.</summary>
public sealed record ResendResponse(long FromSeq);
