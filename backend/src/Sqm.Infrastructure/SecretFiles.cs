namespace Sqm.Infrastructure;

/// <summary>Read a trusted, read-only Secret mount once per process. Never copy values into the environment.</summary>
public static class SecretFiles
{
    private static string? DirectoryPath => Environment.GetEnvironmentVariable("SQM_SECRET_DIR");

    public static IEnumerable<KeyValuePair<string, string?>> Settings()
    {
        if (DirectoryPath is not { Length: > 0 } directory) yield break;
        foreach (var path in Directory.EnumerateFiles(directory))
        {
            var name = Path.GetFileName(path);
            if (name.StartsWith('.') || !name.Contains("__", StringComparison.Ordinal)) continue;
            yield return new(name.Replace("__", ":", StringComparison.Ordinal), Value(path));
        }
    }

    public static string? Read(string variable)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(variable);
        if (variable != Path.GetFileName(variable)) throw new ArgumentException("Expected a file name.", nameof(variable));
        if (DirectoryPath is { Length: > 0 } root)
        {
            if (!Directory.Exists(root)) throw new DirectoryNotFoundException("Missing secret mount.");
            var file = Path.Combine(root, variable);
            if (File.Exists(file)) return Value(file);
        }
        return Environment.GetEnvironmentVariable(variable);
    }

    private static string Value(string path)
    {
        var value = File.ReadAllText(path).TrimEnd('\r', '\n');
        if (string.IsNullOrWhiteSpace(value)) throw new InvalidOperationException("Empty mounted secret.");
        return value;
    }
}
