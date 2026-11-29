using Dapper;
using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Infrastructure.Identity;

/// <summary>The sign-in policy in <c>auth.sign_in_policy</c>, read every few seconds at most (ADR-030).</summary>
/// <remarks>
/// Read on every sign-in and every request's session, so it is kept in memory for
/// <see cref="CacheFor"/>: a change reaches every replica within that, and the database is asked once
/// in that time however busy the API is. A change made here is seen at once by this replica.
/// </remarks>
public sealed class PostgresSignInPolicyStore : ISignInPolicyStore, IDisposable
{
    /// <summary>How long one reading is used.</summary>
    public static readonly TimeSpan CacheFor = TimeSpan.FromSeconds(15);

    private const string Columns = """
        session_hours AS SessionHours, idle_minutes AS IdleMinutes, remember_days AS RememberDays,
        lockout_attempts AS LockoutAttempts, lockout_first_minutes AS LockoutFirstMinutes,
        lockout_longest_minutes AS LockoutLongestMinutes, password_min_length AS PasswordMinLength,
        password_max_age_days AS PasswordMaxAgeDays, password_history AS PasswordHistory
        """;

    private readonly IdentityDataSource _db;
    private readonly SignInPolicy _configured;
    private readonly int _commandTimeout;
    private readonly SemaphoreSlim _reading = new(1, 1);
    private (DateTimeOffset At, SignInPolicy Policy)? _cached;

    /// <summary>Creates the store.</summary>
    public PostgresSignInPolicyStore(IdentityDataSource db, IOptions<AuthOptions> auth, IOptions<PostgresOptions> postgres)
    {
        ArgumentNullException.ThrowIfNull(auth);
        ArgumentNullException.ThrowIfNull(postgres);

        _db = db;
        _configured = SignInPolicy.FromOptions(auth.Value);
        _commandTimeout = postgres.Value.CommandTimeoutSeconds;
    }

    /// <inheritdoc />
    public async Task<SignInPolicy> GetAsync(CancellationToken ct)
    {
        if (_cached is { } cached && DateTimeOffset.UtcNow - cached.At < CacheFor)
        {
            return cached.Policy;
        }

        await _reading.WaitAsync(ct).ConfigureAwait(false);

        try
        {
            if (_cached is { } again && DateTimeOffset.UtcNow - again.At < CacheFor)
            {
                return again.Policy;
            }

            await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

            // No row - a database the migration has not reached - is configuration's policy, which is
            // what applied before the row existed.
            var policy = await connection.QuerySingleOrDefaultAsync<SignInPolicy>(new CommandDefinition(
                $"SELECT {Columns} FROM auth.sign_in_policy WHERE id = 1",
                commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false) ?? _configured;

            _cached = (DateTimeOffset.UtcNow, policy);
            return policy;
        }
        finally
        {
            _reading.Release();
        }
    }

    /// <inheritdoc />
    public void Dispose() => _reading.Dispose();

    /// <inheritdoc />
    public async Task<SignInPolicy> UpdateAsync(
        SignInPolicy policy, string actor, AuthenticationContext context, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(policy);
        ArgumentNullException.ThrowIfNull(context);

        if (policy.Problems().Count > 0)
        {
            throw new ArgumentException(string.Join(" ", policy.Problems().Values.SelectMany(v => v)), nameof(policy));
        }

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(ct).ConfigureAwait(false);

        var before = await connection.QuerySingleAsync<SignInPolicy>(new CommandDefinition(
            $"SELECT {Columns} FROM auth.sign_in_policy WHERE id = 1 FOR UPDATE",
            transaction: transaction, commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        var after = await connection.QuerySingleAsync<SignInPolicy>(new CommandDefinition($"""
            UPDATE auth.sign_in_policy
            SET session_hours = @SessionHours, idle_minutes = @IdleMinutes, remember_days = @RememberDays,
                lockout_attempts = @LockoutAttempts, lockout_first_minutes = @LockoutFirstMinutes,
                lockout_longest_minutes = @LockoutLongestMinutes, password_min_length = @PasswordMinLength,
                password_max_age_days = @PasswordMaxAgeDays, password_history = @PasswordHistory,
                updated_at = now(), updated_by = @actor
            WHERE id = 1
            RETURNING {Columns}
            """, new
        {
            policy.SessionHours, policy.IdleMinutes, policy.RememberDays, policy.LockoutAttempts,
            policy.LockoutFirstMinutes, policy.LockoutLongestMinutes, policy.PasswordMinLength,
            policy.PasswordMaxAgeDays, policy.PasswordHistory, actor,
        }, transaction, _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        // Turned off, history is forgotten: an old hash kept for nothing is a gift to whoever steals it.
        if (after.PasswordHistory == 0)
        {
            await connection.ExecuteAsync(new CommandDefinition(
                "DELETE FROM auth.password_history", transaction: transaction,
                commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);
        }

        var actorId = await IdentitySql.ResolveActorIdAsync(connection, transaction, actor, _commandTimeout, ct)
            .ConfigureAwait(false);

        await IdentitySql.WriteAuditAsync(connection, transaction, new AuditEntry(
            ActorName: actor,
            Action: "system.sign_in_policy.update",
            Category: AuditCategory.System,
            Outcome: AuditOutcome.Success,
            ActorUserId: actorId,
            Ip: context.Ip,
            UserAgent: context.UserAgent,
            CorrelationId: context.CorrelationId,
            Detail: new Dictionary<string, object?> { ["before"] = Describe(before), ["after"] = Describe(after) }),
            _commandTimeout, ct).ConfigureAwait(false);

        await transaction.CommitAsync(ct).ConfigureAwait(false);

        _cached = (DateTimeOffset.UtcNow, after);
        return after;
    }

    private static Dictionary<string, object?> Describe(SignInPolicy p) => new()
    {
        ["sessionHours"] = p.SessionHours,
        ["idleMinutes"] = p.IdleMinutes,
        ["rememberDays"] = p.RememberDays,
        ["lockoutAttempts"] = p.LockoutAttempts,
        ["lockoutFirstMinutes"] = p.LockoutFirstMinutes,
        ["lockoutLongestMinutes"] = p.LockoutLongestMinutes,
        ["passwordMinLength"] = p.PasswordMinLength,
        ["passwordMaxAgeDays"] = p.PasswordMaxAgeDays,
        ["passwordHistory"] = p.PasswordHistory,
    };
}
