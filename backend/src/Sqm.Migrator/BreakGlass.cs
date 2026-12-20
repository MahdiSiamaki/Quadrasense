using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Migrator;

/// <summary>The way back into an account when no administrator can help (ADR-027).</summary>
/// <remarks>
/// A command of the migrator because that is where the database's owner credentials already are, on
/// the server and nowhere else. The work and its rules are <see cref="BreakGlassReset"/>'s; this reads
/// the command line.
/// </remarks>
internal static class BreakGlass
{
    public const string Usage = """
        usage: Sqm.Migrator --reset-password --username <name> [--connection <connection-string>]
               Sqm.Migrator --reset-two-step --username <name> [--connection <connection-string>]

        --reset-password gives the account a new password, which it must change at its next sign-in;
        unlocks it and signs it out everywhere. The password is read from stdin, or from
        SQM_BREAKGLASS_PASSWORD - never from the command line, which shell history and process lists
        keep.

        --reset-two-step removes the account's authenticator and recovery codes and signs it out
        everywhere; a new authenticator is set up at the next sign-in.

        Both are audited, naming the command line as the actor. The connection string falls back to
        SQM_POSTGRES_CONNECTION.
        """;

    public static bool Handles(string[] args) =>
        args.Contains("--reset-password") || args.Contains("--reset-two-step");

    public static async Task<int> RunAsync(string[] args, CancellationToken ct)
    {
        string? username = null;
        string? connection = null;

        for (var i = 0; i < args.Length; i++)
        {
            switch (args[i])
            {
                case "--username" when i + 1 < args.Length:
                    username = args[++i];
                    break;
                case "--connection" when i + 1 < args.Length:
                    connection = args[++i];
                    break;
                default:
                    break;
            }
        }

        connection ??= Sqm.Infrastructure.SecretFiles.Read("SQM_POSTGRES_CONNECTION");
        var password = args.Contains("--reset-password");

        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(connection)
            || (password && args.Contains("--reset-two-step")))
        {
            Console.Error.WriteLine(Usage);
            return 2;
        }

        // Fully qualified: this assembly has its own `Options` record for migration arguments.
        var postgres = Microsoft.Extensions.Options.Options.Create(
            new PostgresOptions { ConnectionString = connection });
        var auth = Microsoft.Extensions.Options.Options.Create(new AuthOptions());

        await using var dataSource = new IdentityDataSource(postgres);
        var reset = new BreakGlassReset(dataSource, auth, postgres);

        BreakGlassOutcome outcome;

        if (password)
        {
            var newPassword = BootstrapAdmin.ReadPassword("SQM_BREAKGLASS_PASSWORD");
            if (newPassword is null)
            {
                Console.Error.WriteLine("no password supplied");
                return 2;
            }

            try
            {
                outcome = await reset.ResetPasswordAsync(username, newPassword, ct).ConfigureAwait(false);
            }
            catch (BreakGlassRefusedException ex)
            {
                Console.Error.WriteLine($"password rejected: {ex.Message}");
                return 2;
            }
        }
        else
        {
            outcome = await reset.ResetTwoStepAsync(username, ct).ConfigureAwait(false);
        }

        switch (outcome)
        {
            case BreakGlassOutcome.Done:
                Console.WriteLine(password
                    ? $"'{username}' has a new password, to change at the next sign-in; unlocked and signed out everywhere."
                    : $"'{username}' has no authenticator now and is signed out everywhere; a new one is set up at the next sign-in.");
                Console.WriteLine("Audited, with the command line as the actor.");
                return 0;

            case BreakGlassOutcome.Inactive:
                Console.Error.WriteLine($"'{username}' is deactivated. Activate it first, or reset an active administrator.");
                return 1;

            default:
                Console.Error.WriteLine($"no account is called '{username}'.");
                return 1;
        }
    }
}
