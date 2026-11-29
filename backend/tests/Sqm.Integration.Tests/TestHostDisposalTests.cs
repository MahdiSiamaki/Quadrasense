namespace Sqm.Integration.Tests;

/// <summary>
/// A host a test class builds in its constructor is disposed when the test ends.
/// </summary>
/// <remarks>
/// xUnit builds the class for every test, so a constructor that derives a host from the fixture's factory
/// builds one per test, and the fixture disposes the hosts derived from it only when the class ends. Kept
/// that long, with the connections their start-up sweeps had used, they filled the development database's
/// 100 connections and failed whichever tests asked for one next (ImportJobRepositoryPoolTests, 2026-11-28).
/// Read from the source, because what matters is a line every new test class has to remember - and a
/// class that keeps the fixture's own factory in <c>_factory</c> must not dispose it, so the rule is not
/// simply "be disposable".
/// </remarks>
public sealed class TestHostDisposalTests
{
    [Fact]
    public void Every_host_a_constructor_derives_is_disposed_when_its_test_ends()
    {
        var sources = SourceDirectory();

        var undisposed = Directory.EnumerateFiles(sources, "*.cs")
            .Where(path =>
            {
                var text = File.ReadAllText(path);
                return text.Contains("_factory = factory.WithWebHostBuilder(", StringComparison.Ordinal)
                    && !text.Contains("_factory.DisposeAsync()", StringComparison.Ordinal)
                    && !text.Contains("_factory.Dispose()", StringComparison.Ordinal);
            })
            .Select(Path.GetFileName)
            .Order(StringComparer.Ordinal)
            .ToList();

        Assert.True(
            undisposed.Count == 0,
            "These classes derive a host in their constructor and never dispose it; add "
            + "'public ValueTask DisposeAsync() => _factory.DisposeAsync();' and IAsyncDisposable: "
            + string.Join(", ", undisposed));
    }

    /// <summary>This project's own source folder, found from the test's output folder.</summary>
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
