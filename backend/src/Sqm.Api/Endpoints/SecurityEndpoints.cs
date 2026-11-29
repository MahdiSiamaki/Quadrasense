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

        // The sign-in policy (ADR-030): read with the audit log, changed by an administrator.
        group.MapGet("/policy", PolicyAsync)
            .WithName("SignInPolicy")
            .WithSummary("How long sessions last, when an account locks, what a password must be.");

        group.MapPut("/policy", UpdatePolicyAsync)
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.SystemAdmin)
            .WithName("UpdateSignInPolicy")
            .WithSummary("Changes the sign-in policy; audited with what it was and what it became.");

        return app;
    }

    private static async Task<IResult> PolicyAsync(ISignInPolicyStore policy, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(policy);
        return Results.Ok(await policy.GetAsync(ct).ConfigureAwait(false));
    }

    private static async Task<IResult> UpdatePolicyAsync(
        SignInPolicyRequest request, HttpContext http, ISignInPolicyStore policy, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(policy);

        var wanted = new SignInPolicy(
            request.SessionHours, request.IdleMinutes, request.RememberDays, request.LockoutAttempts,
            request.LockoutFirstMinutes, request.LockoutLongestMinutes, request.PasswordMinLength,
            request.PasswordMaxAgeDays, request.PasswordHistory);

        var problems = wanted.Problems();
        if (problems.Count > 0)
        {
            return Results.ValidationProblem(problems);
        }

        return Results.Ok(await policy.UpdateAsync(
            wanted, CurrentUser.Require(http).Username, CurrentUser.Context(http), ct).ConfigureAwait(false));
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

/// <summary>A new sign-in policy: every knob, each in its range (<see cref="SignInPolicy.Problems"/>).</summary>
public sealed record SignInPolicyRequest(
    int SessionHours,
    int IdleMinutes,
    int RememberDays,
    int LockoutAttempts,
    int LockoutFirstMinutes,
    int LockoutLongestMinutes,
    int PasswordMinLength,
    int PasswordMaxAgeDays,
    int PasswordHistory);
