using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Dapper;
using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Infrastructure.Operations;

/// <summary>
/// Authorises one restore of the database, with an administrator's current authenticator code (ADR-029).
/// </summary>
/// <remarks>
/// <para>
/// A restore replaces every account, every grant and the audit trail with what a file holds. Whoever can
/// run it on the server already holds the owner's credentials and could restore without asking; this is
/// the sanctioned way, and it makes that way need a second factor of a named administrator and leave a
/// record. Runs in the migrator, which has the owner's connection and the authenticator key.
/// </para>
/// <para>
/// The token it returns works once, for one file, for ten minutes, and is stored as its hash: the
/// restore script takes it (deploy/compose/backup/restore.sh).
/// </para>
/// </remarks>
public sealed partial class RestoreAuthorisation
{
    /// <summary>How long a token works.</summary>
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);

    /// <summary>The audit action of an authorisation, granted or refused.</summary>
    public const string Action = "system.backup.restore.authorise";

    private static readonly AuthenticationContext Context =
        new(Ip: null, UserAgent: "Sqm.Migrator --authorise-restore", CorrelationId: null);

    private readonly IdentityDataSource _db;
    private readonly ITwoStepService _twoStep;
    private readonly int _commandTimeout;

    /// <summary>Creates the authoriser over the owner's connection.</summary>
    public RestoreAuthorisation(IdentityDataSource db, ITwoStepService twoStep, IOptions<PostgresOptions> postgres)
    {
        ArgumentNullException.ThrowIfNull(postgres);

        _db = db;
        _twoStep = twoStep;
        _commandTimeout = postgres.Value.CommandTimeoutSeconds;
    }

    [GeneratedRegex(@"^sqm-\d{8}T\d{6}Z\.dump(\.gpg)?$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 1000)]
    private static partial Regex BackupName();

    /// <summary>Checks the person and their code, and returns a token for one restore of one file.</summary>
    public async Task<RestoreAuthorisationResult> AuthoriseAsync(
        string username, string file, string code, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(file) || !BackupName().IsMatch(file))
        {
            return RestoreAuthorisationResult.Refused(
                "name one of the backup job's files, as sqm-YYYYMMDDTHHMMSSZ.dump or .dump.gpg");
        }

        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        var person = await connection.QuerySingleOrDefaultAsync<Person>(new CommandDefinition($"""
            SELECT u.id AS Id, u.username AS Username, u.is_active AS IsActive,
                   @permission = ANY(ARRAY({IdentitySql.GrantedPermissionCodes("u.id")})) AS IsAdministrator,
                   EXISTS (SELECT 1 FROM auth.user_two_step t
                           WHERE t.user_id = u.id AND t.confirmed_at IS NOT NULL) AS HasAuthenticator
            FROM auth.user_account u
            WHERE lower(u.username) = lower(@username)
            """, new { username = username?.Trim(), permission = Permissions.SystemAdmin },
            commandTimeout: _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        if (person is null || !person.IsActive)
        {
            return RestoreAuthorisationResult.Refused("no active account has that name");
        }

        if (!person.IsAdministrator)
        {
            return RestoreAuthorisationResult.Refused($"{person.Username} does not hold {Permissions.SystemAdmin}");
        }

        if (!person.HasAuthenticator)
        {
            return RestoreAuthorisationResult.Refused($"{person.Username} has no authenticator set up");
        }

        // Counted towards the lockout and audited when wrong, as a wrong second step is.
        if (!await _twoStep.VerifyAuthenticatorCodeAsync(person.Id, code, Action, Context, ct).ConfigureAwait(false))
        {
            return RestoreAuthorisationResult.Refused("that is not the code showing in the authenticator now");
        }

        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24))
            .TrimEnd('=').Replace('+', '-').Replace('/', '_');

        await using var transaction = await connection.BeginTransactionAsync(ct).ConfigureAwait(false);

        var expires = await connection.ExecuteScalarAsync<DateTimeOffset>(new CommandDefinition("""
            INSERT INTO ops.restore_authorisation (token_sha256, file, authorised_by, expires_at)
            VALUES (@hash, @file, @username, now() + @lifetime)
            RETURNING expires_at
            """, new
        {
            hash = SHA256.HashData(Encoding.UTF8.GetBytes(token)),
            file,
            username = person.Username,
            lifetime = Lifetime,
        }, transaction, _commandTimeout, cancellationToken: ct)).ConfigureAwait(false);

        await IdentitySql.WriteAuditAsync(connection, transaction, new AuditEntry(
            ActorName: person.Username,
            Action: Action,
            Category: AuditCategory.System,
            Outcome: AuditOutcome.Success,
            ActorUserId: person.Id,
            UserAgent: Context.UserAgent,
            Detail: new Dictionary<string, object?> { ["file"] = file, ["expiresAt"] = expires }),
            _commandTimeout, ct).ConfigureAwait(false);

        await transaction.CommitAsync(ct).ConfigureAwait(false);

        return RestoreAuthorisationResult.Granted(token, expires);
    }

    private sealed record Person(long Id, string Username, bool IsActive, bool IsAdministrator, bool HasAuthenticator);
}

/// <summary>How an authorisation ended.</summary>
/// <param name="Token">The token, when granted: shown once.</param>
/// <param name="ExpiresAt">When it stops working.</param>
/// <param name="Reason">Why not, when refused.</param>
public sealed record RestoreAuthorisationResult(string? Token, DateTimeOffset? ExpiresAt, string? Reason)
{
    /// <summary>Whether it was granted.</summary>
    public bool IsGranted => Token is not null;

    /// <summary>Granted.</summary>
    public static RestoreAuthorisationResult Granted(string token, DateTimeOffset expires) => new(token, expires, null);

    /// <summary>Refused, and why.</summary>
    public static RestoreAuthorisationResult Refused(string reason) => new(null, null, reason);
}
