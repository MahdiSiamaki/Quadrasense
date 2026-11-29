using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Sqm.Application.DataImport;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Integration.Tests;

/// <summary>
/// The import repository owns a connection pool, and a host that stops must give its connections back.
/// </summary>
/// <remarks>
/// <para>
/// It did not: the repository was not disposable, so the container never closed its pool, and each API
/// host a test started and stopped left one open.
/// </para>
/// <para>
/// Found on 2026-11-28, tracing why a run of this assembly filled the development database's 100
/// connections - 98 at the peak, 97 of them idle - so that whichever tests opened a connection next failed
/// with 53300, "too many clients", different ones on each run. The larger share was not this: 71 of the
/// idle connections were last used by the start-up sweeps of hosts still alive. A class that builds its host
/// in its constructor builds one per test, and the fixture's factory disposed them only when the class
/// ended. Each such class now disposes its own host when its test ends: the peak fell to 61, and nothing
/// failed.
/// </para>
/// </remarks>
public sealed class ImportJobRepositoryPoolTests
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_host_that_stops_leaves_none_of_the_repositorys_connections_open()
    {
        // The pool's own name on every connection it opens, so only its connections are counted.
        var name = $"sqm-test-pool-{Guid.NewGuid():N}";

        try
        {
            await OpenConnectionsAsync(name);
        }
        catch (NpgsqlException ex)
        {
            Assert.Skip($"no database at {ImportQueueFixture.ConnectionString.Split(';')[0]}: {ex.Message}");
        }

        // As an API host or the worker registers it.
        var services = new ServiceCollection();
        services.AddLogging();
        services.Configure<PostgresOptions>(o =>
            o.ConnectionString = $"{ImportQueueFixture.ConnectionString};Application Name={name}");
        services.AddSingleton<IImportJobRepository, PostgresImportJobRepository>();

        await using (var host = services.BuildServiceProvider())
        {
            Assert.Null(await host.GetRequiredService<IImportJobRepository>().GetJobAsync(-1, Ct));

            // The pool keeps the connection it used, idle, for the next statement.
            Assert.True(await OpenConnectionsAsync(name) >= 1);
        }

        // Closing a connection ends its server process a moment later, not at once.
        var left = await OpenConnectionsAsync(name);
        for (var i = 0; left > 0 && i < 20; i++)
        {
            await Task.Delay(100, Ct);
            left = await OpenConnectionsAsync(name);
        }

        Assert.Equal(0, left);
    }

    private static async Task<int> OpenConnectionsAsync(string applicationName)
    {
        await using var connection = new NpgsqlConnection(ImportQueueFixture.ConnectionString);
        await connection.OpenAsync(Ct);

        await using var command = new NpgsqlCommand(
            "SELECT count(*)::int FROM pg_stat_activity WHERE application_name = @name", connection);
        command.Parameters.AddWithValue("name", applicationName);

        return (int)(await command.ExecuteScalarAsync(Ct))!;
    }
}
