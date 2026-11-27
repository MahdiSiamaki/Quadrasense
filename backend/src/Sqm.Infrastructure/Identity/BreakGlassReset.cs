using Dapper;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Infrastructure.Identity;

/// <summary>
/// Gets somebody back into an account from the server's command line: a new password, or the
/// authenticator removed (ADR-027).
/// </summary>
/// <remarks>
/// <para>
/// <b>Why it exists.</b> The guard keeps at least one account able to manage users and roles, and
/// every such account must now have an authenticator. Lose the last administrator's password or phone
/// and the application itself can no longer help: an administrator's reset needs an administrator.
/// Until now the only way back was a hand-written UPDATE in a database session.
/// </para>
/// <para>
/// <b>Why it is safe to have.</b> It runs only where the database's owner credentials already are -
/// the server, in the migrator's container - so it gives nobody a power they did not hold. What it
/// adds is that the way back is the same every time, applies the same rules as the application (the
/// password policy, sessions ended, the account unlocked) and leaves an audit entry naming the command
/// line as the actor.
/// </para>
/// </remarks>
public sealed class BreakGlassReset
{
    /// <summary>The actor its audit entries name.</summary>
    public const string Actor = "command line";

    private static readonly AuthenticationContext Context =
        new(Ip: null, UserAgent: "Sqm.Migrator break-glass reset", CorrelationId: null);

    private readonly IdentityDataSource _db;
    private readonly PostgresUserDirectory _users;
    private readonly PostgresTwoStepService _twoStep;
    private readonly int _commandTimeout;

    /// <summary>Creates the reset over its own connection pool.</summary>
    public BreakGlassReset(
        IdentityDataSource db, IOptions<AuthOptions> auth, IOptions<PostgresOptions> postgres)
    {
        ArgumentNullException.ThrowIfNull(auth);
        ArgumentNullException.ThrowIfNull(postgres);

        _db = db;
        _commandTimeout = postgres.Value.CommandTimeoutSeconds;

        var hasher = new Argon2PasswordHasher(auth);
        _users = new PostgresUserDirectory(
            db, hasher, auth, postgres, NullLogger<PostgresUserDirectory>.Instance);

        // Nothing is sent from here: the migrator has no mail or SMS configuration. The audit entry
        // is the record, and the person is told by whoever ran the command.
        _twoStep = new PostgresTwoStepService(
            db, hasher, new DiscardingOutbox(), auth, postgres,
            NullLogger<PostgresTwoStepService>.Instance);
    }

    /// <summary>Gives the account a new password it must change at its next sign-in.</summary>
    /// <remarks>Also unlocks it and ends every session it has, as an administrator's reset does.</remarks>
    public async Task<BreakGlassOutcome> ResetPasswordAsync(
        string username, string newPassword, CancellationToken ct)
    {
        var account = await FindAsync(username, ct).ConfigureAwait(false);

        if (account is null)
        {
            return BreakGlassOutcome.NotFound;
        }

        if (!account.IsActive)
        {
            return BreakGlassOutcome.Inactive;
        }

        try
        {
            return await _users.ResetPasswordAsync(account.Id, newPassword, Actor, Context, ct)
                .ConfigureAwait(false)
                ? BreakGlassOutcome.Done
                : BreakGlassOutcome.NotFound;
        }
        catch (PasswordPolicyException ex)
        {
            throw new BreakGlassRefusedException(ex.Message, ex);
        }
    }

    /// <summary>Removes the account's authenticator and recovery codes, and ends its sessions.</summary>
    /// <remarks>
    /// With an authenticator demanded of every account, the person sets up a new one at their next
    /// sign-in, before anything else.
    /// </remarks>
    public async Task<BreakGlassOutcome> ResetTwoStepAsync(string username, CancellationToken ct)
    {
        var account = await FindAsync(username, ct).ConfigureAwait(false);

        if (account is null)
        {
            return BreakGlassOutcome.NotFound;
        }

        if (!account.IsActive)
        {
            return BreakGlassOutcome.Inactive;
        }

        return await _twoStep.ResetAsync(account.Id, Actor, Context, ct).ConfigureAwait(false)
            ? BreakGlassOutcome.Done
            : BreakGlassOutcome.NotFound;
    }

    private async Task<AccountRow?> FindAsync(string username, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        // Case-insensitive, as sign-in is: the person running this types the name they know.
        return await connection.QuerySingleOrDefaultAsync<AccountRow>(new CommandDefinition("""
            SELECT id AS Id, is_active AS IsActive
            FROM auth.user_account
            WHERE lower(username) = lower(@username)
            """, new { username = username?.Trim() }, commandTimeout: _commandTimeout,
            cancellationToken: ct)).ConfigureAwait(false);
    }

    private sealed record AccountRow(long Id, bool IsActive);

    private sealed class DiscardingOutbox : IAccountOutbox
    {
        public bool TryEnqueue(AccountWork work) => true;
    }
}

/// <summary>How a break-glass reset ended.</summary>
public enum BreakGlassOutcome
{
    /// <summary>Done, and audited.</summary>
    Done,

    /// <summary>No account has that name.</summary>
    NotFound,

    /// <summary>The account is deactivated; an administrator activates it first.</summary>
    Inactive,
}

/// <summary>The new password does not meet the policy.</summary>
public sealed class BreakGlassRefusedException : Exception
{
    /// <summary>Creates the exception.</summary>
    public BreakGlassRefusedException()
    {
    }

    /// <summary>Creates the exception with what to tell the person running the command.</summary>
    public BreakGlassRefusedException(string message) : base(message)
    {
    }

    /// <summary>Creates the exception with what to tell the person, and its cause.</summary>
    public BreakGlassRefusedException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}
