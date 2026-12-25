using System.Globalization;
using Microsoft.Extensions.Logging.Abstractions;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;
using Sqm.Infrastructure.Operations;

namespace Sqm.Migrator;

/// <summary>Authorises one restore of the database with an administrator's authenticator code (ADR-029).</summary>
internal static class AuthoriseRestore
{
    public const string Usage = """
        usage: Sqm.Migrator --authorise-restore --username <administrator> --file <sqm-...dump[.gpg]>
                            [--connection <connection-string>]

        Asks for that administrator's current authenticator code and, if it is right, prints a token
        that lets deploy/compose/backup/restore.sh restore that one file, once, within ten minutes.
        The administrator must hold system.admin and have an authenticator set up. A wrong code counts
        towards the account's lockout and is audited.

        Needs SQM_TWO_STEP_KEY, the key the authenticator secrets are sealed with, and the owner's
        connection (SQM_POSTGRES_CONNECTION). The code is read from stdin, or SQM_RESTORE_CODE.
        """;

    public static async Task<int> RunAsync(string[] args, CancellationToken ct)
    {
        string? username = null;
        string? file = null;
        string? connection = null;

        for (var i = 0; i < args.Length; i++)
        {
            switch (args[i])
            {
                case "--username" when i + 1 < args.Length:
                    username = args[++i];
                    break;
                case "--file" when i + 1 < args.Length:
                    file = Path.GetFileName(args[++i]);
                    break;
                case "--connection" when i + 1 < args.Length:
                    connection = args[++i];
                    break;
                default:
                    break;
            }
        }

        connection ??= Sqm.Infrastructure.SecretFiles.Read("SQM_POSTGRES_CONNECTION");
        var key = Sqm.Infrastructure.SecretFiles.Read("SQM_TWO_STEP_KEY");

        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(file)
            || string.IsNullOrWhiteSpace(connection))
        {
            Console.Error.WriteLine(Usage);
            return 2;
        }

        if (string.IsNullOrWhiteSpace(key))
        {
            Console.Error.WriteLine("SQM_TWO_STEP_KEY is not set: without it no authenticator code can be checked.");
            return 2;
        }

        // Fully qualified: this assembly has its own `Options` record for migration arguments.
        var postgres = Microsoft.Extensions.Options.Options.Create(
            new PostgresOptions { ConnectionString = connection });
        var auth = Microsoft.Extensions.Options.Options.Create(new AuthOptions
        {
            TwoStep = new TwoStepOptions
            {
                SecretKey = key,
                PreviousSecretKeys = Sqm.Infrastructure.SecretFiles.Read("SQM_PREVIOUS_TWO_STEP_KEYS")
                    ?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries) ?? [],
            },
        });

        await using var dataSource = new IdentityDataSource(postgres);

        var twoStep = new PostgresTwoStepService(
            dataSource, new Argon2PasswordHasher(auth), new DiscardingOutbox(), auth, postgres,
            NullLogger<PostgresTwoStepService>.Instance);

        var code = Environment.GetEnvironmentVariable("SQM_RESTORE_CODE");
        if (string.IsNullOrWhiteSpace(code))
        {
            if (!Console.IsInputRedirected)
            {
                Console.Write($"Authenticator code of {username}: ");
            }

            code = Console.ReadLine();
        }

        if (string.IsNullOrWhiteSpace(code))
        {
            Console.Error.WriteLine("no code supplied");
            return 2;
        }

        var result = await new RestoreAuthorisation(dataSource, twoStep, postgres)
            .AuthoriseAsync(username, file, code.Trim(), ct).ConfigureAwait(false);

        if (!result.IsGranted)
        {
            Console.Error.WriteLine($"refused: {result.Reason}");
            return 1;
        }

        Console.WriteLine(string.Create(CultureInfo.InvariantCulture,
            $"authorised: restoring {file} until {result.ExpiresAt:yyyy-MM-dd HH:mm} UTC, once."));
        Console.WriteLine($"token: {result.Token}");
        Console.WriteLine("restore.sh asks for it: docker compose --profile restore run --rm restore " + file
            + ", or on OpenShift in the maintenance job (deploy/openshift/README.md).");
        return 0;
    }

    private sealed class DiscardingOutbox : IAccountOutbox
    {
        public bool TryEnqueue(AccountWork work) => true;
    }
}
