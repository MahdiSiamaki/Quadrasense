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
