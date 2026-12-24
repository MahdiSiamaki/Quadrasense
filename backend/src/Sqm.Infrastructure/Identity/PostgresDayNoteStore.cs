using System.Globalization;
using Dapper;
using Sqm.Application.Notes;

namespace Sqm.Infrastructure.Identity;

/// <summary>Notes on days in <c>dashboard.day_note</c>, and the GSMA versions that came into use.</summary>
public sealed class PostgresDayNoteStore : IDayNoteStore
{
    private readonly IdentityDataSource _db;

    /// <summary>Creates the store.</summary>
    public PostgresDayNoteStore(IdentityDataSource db) => _db = db;

    /// <inheritdoc />
    public async Task<IReadOnlyList<DayNote>> ListAsync(CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var rows = await connection.QueryAsync<NoteRow>(_db.Command("""
            SELECT n.id AS Id, to_char(n.day, 'YYYY-MM-DD') AS Day, n.text AS Text, n.author_id AS AuthorId, u.display_name AS Author
              FROM dashboard.day_note n JOIN auth.user_account u ON u.id = n.author_id
             ORDER BY n.day, n.id
            """, null, ct)).ConfigureAwait(false);

        return [.. rows.Select(r => new DayNote(r.Id, Date(r.Day), r.Text, r.AuthorId, r.Author))];
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<CatalogueChange>> GetCatalogueChangesAsync(CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);

        // The day as it was where the people are: a version taken into use after midnight is that day's.
        var rows = await connection.QueryAsync<VersionRow>(_db.Command("""
            SELECT v.id AS Id, to_char(v.activated_at AT TIME ZONE 'Asia/Tehran', 'YYYY-MM-DD') AS Day, v.version_label AS Version
              FROM imports.tac_version v
             WHERE v.activated_at > (SELECT min(activated_at) FROM imports.tac_version)
             ORDER BY v.activated_at
            """, null, ct)).ConfigureAwait(false);

        return [.. rows.Select(r => new CatalogueChange(r.Id, Date(r.Day), r.Version))];
    }

    /// <inheritdoc />
    public async Task<long> AddAsync(DateOnly day, string text, long authorId, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        return await connection.ExecuteScalarAsync<long>(_db.Command(
            "INSERT INTO dashboard.day_note (day, text, author_id) VALUES (@day::date, @text, @authorId) RETURNING id",
            new { day = day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), text, authorId }, ct)).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<DateOnly?> RemoveAsync(long id, long authorId, CancellationToken ct)
    {
        await using var connection = await _db.OpenAsync(ct).ConfigureAwait(false);
        var day = await connection.ExecuteScalarAsync<string?>(_db.Command(
            "DELETE FROM dashboard.day_note WHERE id = @id AND author_id = @authorId RETURNING to_char(day, 'YYYY-MM-DD')",
            new { id, authorId }, ct)).ConfigureAwait(false);

        return day is null ? null : Date(day);
    }

    private static DateOnly Date(string day) => DateOnly.ParseExact(day, "yyyy-MM-dd", CultureInfo.InvariantCulture);

    // In the reader's column order: Dapper matches a record constructor by position. Days as text, so that
    // nothing here depends on another store having registered a handler for them.
    private sealed record NoteRow(long Id, string Day, string Text, long AuthorId, string Author);

    private sealed record VersionRow(long Id, string Day, string Version);
}
