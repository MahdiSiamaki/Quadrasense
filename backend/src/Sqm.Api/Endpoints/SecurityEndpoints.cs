using Microsoft.Extensions.Options;
using Sqm.Api.Auth;
using Sqm.Application.Identity;
using Sqm.Application.Operations;

namespace Sqm.Api.Endpoints;

/// <summary>The Security page: notices sent to the administrators, and the backups (ADR-029).</summary>
public static class SecurityEndpoints
{
    /// <summary>Registers the routes.</summary>
    public static IEndpointRouteBuilder MapSecurityEndpoints(this IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        // Read by whoever reads the audit log: an auditor sees what the administrators were told.
        var group = app.MapGroup("/api/v1/security")
            .WithTags("Security")
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.AuditView);

        group.MapGet("/notices", NoticesAsync)
            .WithName("SecurityNotices")
            .WithSummary("What the administrators were told, and what is still waiting to be sent.");

        group.MapGet("/backups", BackupsAsync)
            .WithName("Backups")
            .WithSummary("The database's recent backups, and whether one is overdue.");

        return app;
    }

    private static async Task<IResult> NoticesAsync(ISecurityNoticeStore store, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(store);
        return Results.Ok(await store.RecentAsync(50, ct).ConfigureAwait(false));
    }

    private static async Task<IResult> BackupsAsync(
        IOperationsStatus status, IOptions<SecurityNoticeOptions> options, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(status);
        ArgumentNullException.ThrowIfNull(options);

        var runs = await status.RecentBackupsAsync(20, ct).ConfigureAwait(false);
        var lastGood = runs.Where(r => r.Status == "ok").Max(r => r.FinishedAt);
        var since = lastGood ?? runs.Where(r => r.Status == "expected").Min(r => (DateTimeOffset?)r.StartedAt);
        var overdueAfter = options.Value.BackupOverdueAfter;

        return Results.Ok(new BackupsResponse(
            [.. runs.Where(r => r.Status != "expected")],
            lastGood,
            since is { } s && DateTimeOffset.UtcNow - s > overdueAfter,
            (int)overdueAfter.TotalHours));
    }
}

/// <summary>The backups, for the Security page.</summary>
/// <param name="Runs">The newest runs.</param>
/// <param name="LastSuccessAt">When the last good one finished.</param>
/// <param name="Overdue">No good backup for longer than <paramref name="OverdueAfterHours"/>.</param>
/// <param name="OverdueAfterHours">How long without one is overdue.</param>
public sealed record BackupsResponse(
    IReadOnlyList<BackupRun> Runs, DateTimeOffset? LastSuccessAt, bool Overdue, int OverdueAfterHours);
