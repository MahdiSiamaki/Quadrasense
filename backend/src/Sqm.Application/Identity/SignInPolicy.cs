namespace Sqm.Application.Identity;

/// <summary>
/// The sign-in policy an administrator can change on the Security page (ADR-030): how long sessions
/// last, when an account locks, what a password must be.
/// </summary>
/// <param name="SessionHours">How long a session may live however it is used, 1-24.</param>
/// <param name="IdleMinutes">Sign-out after this long unused, 5-480; 0 for none, the session then lasting its hours.</param>
/// <param name="RememberDays">How long "remember me" lasts, 1-30; 0 to not offer it.</param>
/// <param name="LockoutAttempts">Failures in a row that lock an account, 3-10.</param>
/// <param name="LockoutFirstMinutes">The first lock, 1-60 minutes; each further failure doubles it.</param>
/// <param name="LockoutLongestMinutes">The longest lock, 1-60 minutes, not shorter than the first.</param>
/// <param name="PasswordMinLength">The shortest password accepted, 10-64.</param>
/// <param name="PasswordMaxAgeDays">Days a password lasts before it must be changed, 30-365; 0 for never.</param>
/// <param name="PasswordHistory">Earlier passwords refused, 1-12; 0 for none.</param>
public sealed record SignInPolicy(
    int SessionHours,
    int IdleMinutes,
    int RememberDays,
    int LockoutAttempts,
    int LockoutFirstMinutes,
    int LockoutLongestMinutes,
    int PasswordMinLength,
    int PasswordMaxAgeDays,
    int PasswordHistory)
{
    /// <summary>How long a session may live.</summary>
    public TimeSpan Absolute => TimeSpan.FromHours(SessionHours);

    /// <summary>How long a session survives unused: its whole life when there is no idle sign-out.</summary>
    public TimeSpan Idle => IdleMinutes == 0 ? Absolute : TimeSpan.FromMinutes(IdleMinutes);

    /// <summary>How long a remembered session lives, or null when "remember me" is not offered.</summary>
    public TimeSpan? Remembered => RememberDays == 0 ? null : TimeSpan.FromDays(RememberDays);

    /// <summary>The lockout as the sign-in code applies it.</summary>
    public LockoutOptions Lockout => new()
    {
        MaxFailedAttempts = LockoutAttempts,
        InitialLockout = TimeSpan.FromMinutes(LockoutFirstMinutes),
        MaxLockout = TimeSpan.FromMinutes(LockoutLongestMinutes),
    };

    /// <summary>What a new password must be: this policy's length, and the configured rest.</summary>
    public PasswordPolicyOptions Password(PasswordPolicyOptions configured)
    {
        ArgumentNullException.ThrowIfNull(configured);

        return new PasswordPolicyOptions
        {
            MinimumLength = PasswordMinLength,
            MaximumLength = configured.MaximumLength,
            RejectContainingUsername = configured.RejectContainingUsername,
        };
    }

    /// <summary>The policy configuration describes: what applied before the page existed, and where there is no database row.</summary>
    public static SignInPolicy FromOptions(AuthOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        return new SignInPolicy(
            (int)Math.Round(options.Session.AbsoluteTimeout.TotalHours),
            (int)Math.Round(options.Session.IdleTimeout.TotalMinutes),
            (int)Math.Round(options.Session.RememberedLifetime.TotalDays),
            options.Lockout.MaxFailedAttempts,
            (int)Math.Round(options.Lockout.InitialLockout.TotalMinutes),
            (int)Math.Round(options.Lockout.MaxLockout.TotalMinutes),
            options.Policy.MinimumLength,
            PasswordMaxAgeDays: 0,
            PasswordHistory: 0);
    }

    /// <summary>What is wrong with this policy, field by field; empty when nothing is.</summary>
    /// <remarks>The same ranges as the table's checks (migration 031), so the page says why before the database refuses.</remarks>
    public IReadOnlyDictionary<string, string[]> Problems()
    {
        var problems = new Dictionary<string, string[]>(StringComparer.Ordinal);

        void Check(bool ok, string field, string message)
        {
            if (!ok)
            {
                problems[field] = [message];
            }
        }

        Check(SessionHours is >= 1 and <= 24, "sessionHours", "A session lasts 1 to 24 hours.");
        Check(IdleMinutes == 0 || IdleMinutes is >= 5 and <= 480, "idleMinutes", "Idle sign-out is 5 to 480 minutes, or 0 for none.");
        Check(RememberDays is >= 0 and <= 30, "rememberDays", "\"Remember me\" lasts 1 to 30 days, or 0 to not offer it.");
        Check(LockoutAttempts is >= 3 and <= 10, "lockoutAttempts", "An account locks after 3 to 10 failures.");
        Check(LockoutFirstMinutes is >= 1 and <= 60, "lockoutFirstMinutes", "The first lock is 1 to 60 minutes.");
        Check(LockoutLongestMinutes is >= 1 and <= 60 && LockoutLongestMinutes >= LockoutFirstMinutes,
            "lockoutLongestMinutes", "The longest lock is 1 to 60 minutes, and not shorter than the first.");
        Check(PasswordMinLength is >= 10 and <= 64, "passwordMinLength", "The shortest password is 10 to 64 characters.");
        Check(PasswordMaxAgeDays == 0 || PasswordMaxAgeDays is >= 30 and <= 365, "passwordMaxAgeDays",
            "A password lasts 30 to 365 days, or 0 for never.");
        Check(PasswordHistory is >= 0 and <= 12, "passwordHistory", "Up to 12 earlier passwords can be refused, or 0 for none.");

        return problems;
    }
}

/// <summary>Where the sign-in policy is kept (ADR-030).</summary>
public interface ISignInPolicyStore
{
    /// <summary>The policy now, read at most a few seconds ago.</summary>
    Task<SignInPolicy> GetAsync(CancellationToken ct);

    /// <summary>Replaces the policy, audited with what changed.</summary>
    /// <exception cref="ArgumentException">The policy is out of range (<see cref="SignInPolicy.Problems"/>).</exception>
    Task<SignInPolicy> UpdateAsync(SignInPolicy policy, string actor, AuthenticationContext context, CancellationToken ct);
}

/// <summary>A policy that never changes: configuration's, for the command-line tools and the tests.</summary>
public sealed class FixedSignInPolicy : ISignInPolicyStore
{
    private readonly SignInPolicy _policy;

    /// <summary>Holds this policy.</summary>
    public FixedSignInPolicy(SignInPolicy policy) => _policy = policy;

    /// <inheritdoc />
    public Task<SignInPolicy> GetAsync(CancellationToken ct) => Task.FromResult(_policy);

    /// <inheritdoc />
    public Task<SignInPolicy> UpdateAsync(SignInPolicy policy, string actor, AuthenticationContext context, CancellationToken ct) =>
        throw new NotSupportedException("This policy is fixed.");
}
