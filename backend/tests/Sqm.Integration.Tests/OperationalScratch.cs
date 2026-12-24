using Dapper;
using Microsoft.Extensions.Options;
using Npgsql;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// An operational database of its own on the real PostgreSQL, built from every migration as it ships and
/// dropped with the test class.
/// </summary>
/// <remarks>
/// For the tests of what the product tells people. They need files that failed, days that never came and
/// backups that did not succeed, and on the shared development database those rows are somebody's.
/// </remarks>
public sealed class OperationalScratch : IAsyncLifetime
{
    private readonly string _database = "scratch_" + Guid.NewGuid().ToString("N")[..12];
    private int _files;

    /// <summary>Why the tests cannot run here, or null.</summary>
    public string? Unavailable { get; private set; }

    public IdentityDataSource DataSource { get; private set; } = null!;

    private string ConnectionString =>
        new NpgsqlConnectionStringBuilder(ImportQueueFixture.ConnectionString) { Database = _database }.ConnectionString;

    public async ValueTask InitializeAsync()
    {
        try
        {
            await OnServerAsync($"CREATE DATABASE {_database}");
        }
        catch (NpgsqlException ex)
        {
            Unavailable = $"no database at {ImportQueueFixture.ConnectionString.Split(';')[0]}: {ex.Message}";
            return;
        }

        foreach (var migration in Directory.GetFiles(Path.Combine(AppContext.BaseDirectory, "Migrations", "operational"), "*.sql").Order(StringComparer.Ordinal))
        {
            await ExecuteAsync(await File.ReadAllTextAsync(migration));
        }

        DataSource = new IdentityDataSource(Options.Create(new PostgresOptions { ConnectionString = ConnectionString }));
    }

    public async ValueTask DisposeAsync()
    {
        if (Unavailable is null)
        {
            if (DataSource is not null)
            {
                await DataSource.DisposeAsync();
            }

            await OnServerAsync($"DROP DATABASE IF EXISTS {_database} WITH (FORCE)");
        }
    }

    public void SkipWithoutDatabase()
    {
        if (Unavailable is not null)
        {
            Assert.Skip(Unavailable);
        }
    }

    /// <summary>Empties what tests write, and nothing the migrations put there.</summary>
    public Task EmptyAsync() => Unavailable is not null ? Task.CompletedTask : ExecuteAsync("""
        TRUNCATE auth.notification, imports.import_file, campaign.export_request, ops.backup_run, dashboard.day_note, auth.user_account CASCADE
        """);

    public async Task ExecuteAsync(string sql, object? parameters = null)
    {
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.ExecuteAsync(sql, parameters);
    }

    public async Task<T?> ScalarAsync<T>(string sql, object? parameters = null)
    {
        await using var connection = new NpgsqlConnection(ConnectionString);
        return await connection.ExecuteScalarAsync<T>(sql, parameters);
    }

    /// <summary>Somebody with an account, made so many days ago.</summary>
    public async Task<long> PersonAsync(string name, int daysAgo = 60) => await ScalarAsync<long>("""
        INSERT INTO auth.user_account (username, display_name, provider, external_id, created_at)
        VALUES (@name, @name, 'ldap', @name, now() - make_interval(days => @daysAgo)) RETURNING id
        """, new { name, daysAgo });

    /// <summary>A day's file and its job; the day counted back from today in UTC, as the freshness figures count.</summary>
    public async Task<long> FileAsync(int daysAgo, string status, double hoursAgo, string? name = null) => await ScalarAsync<long>("""
        WITH f AS (
            INSERT INTO imports.import_file (source_code, original_file_name, stored_path, file_bytes, sha256, uploaded_by)
            VALUES ('SQM', coalesce(@name, @n || '.csv'), @n::text, 1, lpad(@n::text, 64, '0'), 'tests') RETURNING id)
        INSERT INTO imports.import_job (source_code, file_id, status, business_date, is_effective, created_by, finished_at)
        SELECT 'SQM', f.id, @status::imports.job_status, (now() AT TIME ZONE 'UTC')::date - @daysAgo,
               @status IN ('COMPLETED', 'PARTIALLY_COMPLETED'), 'tests',
               CASE WHEN @status IN ('QUEUED', 'HELD') THEN NULL ELSE now() - make_interval(secs => @hoursAgo * 3600) END
          FROM f RETURNING id
        """, new { daysAgo, status, hoursAgo, name, n = ++_files });

    private static async Task OnServerAsync(string sql)
    {
        await using var connection = new NpgsqlConnection(ImportQueueFixture.ConnectionString);
        await connection.ExecuteAsync(sql);
    }
}
