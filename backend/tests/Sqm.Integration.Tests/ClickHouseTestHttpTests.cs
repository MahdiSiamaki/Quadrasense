using System.Globalization;
using System.Net.Http.Headers;
using System.Text;

namespace Sqm.Integration.Tests;

/// <summary>The tests' ClickHouse clients share one pooled handler (<see cref="ClickHouseTestHttp"/>).</summary>
/// <remarks>
/// Read from the source, as <see cref="TestHostDisposalTests"/> is: the rule is a line a new test class copies
/// from an old one, and every old one used to build a handler of its own - a new connection through Docker
/// Desktop's port forwarding for every statement.
/// </remarks>
public sealed class ClickHouseTestHttpTests
{
    // A delegating handler of its own around the application's canceller, and the grants drill's one client.
    private static readonly string[] Allowed = ["AbandonedQueryCancellerTests.cs", "ClickHouseGrantsTests.cs"];

    [Fact]
    public void No_test_builds_a_handler_of_its_own()
    {
        var sources = SourceDirectory();

        var own = Directory.EnumerateFiles(sources, "*.cs")
            .Where(path => !Allowed.Contains(Path.GetFileName(path), StringComparer.Ordinal)
                && Path.GetFileName(path) != nameof(ClickHouseTestHttpTests) + ".cs"
                && File.ReadAllText(path).Contains("new HttpClientHandler", StringComparison.Ordinal))
            .Select(Path.GetFileName)
            .Order(StringComparer.Ordinal)
            .ToList();

        Assert.True(
            own.Count == 0,
            "These build an HttpClientHandler of their own; hand the stores ClickHouseTestHttp.Client() instead: "
            + string.Join(", ", own));
    }

    private static string SourceDirectory()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "Sqm.Integration.Tests.csproj")))
            {
                return directory.FullName;
            }
        }

        throw new InvalidOperationException($"no Sqm.Integration.Tests.csproj above {AppContext.BaseDirectory}");
    }
}

/// <summary>A test's statement whose client gives up is killed, not left to run under the next test.</summary>
/// <remarks>
/// In the full run of 2026-11-29 a statement needing 753 CPU-seconds outran its client's two minutes and ran
/// two more, until the server ran out of memory, and the next test's statement, run on top of it, failed the
/// same way. <see cref="ClickHouseTestHttp"/> puts the application's own canceller in front of every client.
/// </remarks>
[Collection("clickhouse-scratch")]
public sealed class ClickHouseTestHttpCancelTests
{
    private const string Endpoint = "http://localhost:18123/";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_statement_whose_client_gives_up_is_killed()
    {
        var tag = $"sqm-test-abandoned-{Guid.NewGuid():N}";
        using var watcher = Client(TimeSpan.FromSeconds(30));

        try
        {
            await RunningAsync(watcher, tag);
        }
        catch (HttpRequestException ex)
        {
            Assert.Skip($"no ClickHouse at {Endpoint}: {ex.Message}");
        }

        try
        {
            using (var client = Client(TimeSpan.FromSeconds(2)))
            {
                await Assert.ThrowsAnyAsync<OperationCanceledException>(() => client.PostAsync(
                    Endpoint,
                    new StringContent($"SELECT count() FROM numbers(1000000000000) WHERE number % 7 = 9 /* {tag} */", Encoding.UTF8, "text/plain"),
                    Ct));
            }

            // The kill goes out as the client gives up; the server ends the statement a moment later.
            var running = await RunningAsync(watcher, tag);
            for (var i = 0; running > 0 && i < 50; i++)
            {
                await Task.Delay(200, Ct);
                running = await RunningAsync(watcher, tag);
            }

            Assert.Equal(0, running);
        }
        finally
        {
            using var kill = await watcher.PostAsync(
                Endpoint, new StringContent($"KILL QUERY WHERE query LIKE '%{tag}%' ASYNC", Encoding.UTF8, "text/plain"), Ct);
        }
    }

    private static HttpClient Client(TimeSpan timeout)
    {
        var client = ClickHouseTestHttp.Client(timeout);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes("sqm_app:sqm_dev")));
        return client;
    }

    private static async Task<int> RunningAsync(HttpClient http, string tag)
    {
        using var response = await http.PostAsync(
            Endpoint,
            new StringContent(
                $"SELECT count() FROM system.processes WHERE query LIKE '%{tag}%' AND query NOT LIKE '%system.processes%'",
                Encoding.UTF8,
                "text/plain"),
            Ct);
        response.EnsureSuccessStatusCode();
        return int.Parse((await response.Content.ReadAsStringAsync(Ct)).Trim(), CultureInfo.InvariantCulture);
    }
}
