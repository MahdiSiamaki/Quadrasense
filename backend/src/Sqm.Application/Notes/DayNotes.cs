using System.Globalization;
using System.Text.RegularExpressions;
using Sqm.Application.Planning;
using Sqm.Contracts.Notes;
using Sqm.Contracts.Planning;

namespace Sqm.Application.Notes;

/// <summary>A note a person wrote on a day.</summary>
public sealed record DayNote(long Id, DateOnly Day, string Text, long AuthorId, string Author);

/// <summary>A GSMA version, and the day it came into use here.</summary>
public sealed record CatalogueChange(long VersionId, DateOnly Day, string Version);

/// <summary>The notes on days (operational migration 034).</summary>
public interface IDayNoteStore
{
    /// <summary>Every note people wrote.</summary>
    Task<IReadOnlyList<DayNote>> ListAsync(CancellationToken ct);

    /// <summary>The GSMA versions that replaced another one, and when.</summary>
    /// <remarks>Not the first: with nothing in use before it, nothing was counted another way.</remarks>
    Task<IReadOnlyList<CatalogueChange>> GetCatalogueChangesAsync(CancellationToken ct);

    /// <summary>Writes a note, and returns its id.</summary>
    Task<long> AddAsync(DateOnly day, string text, long authorId, CancellationToken ct);

    /// <summary>Removes one's own note, and returns its day; null when there is no such note of theirs.</summary>
    Task<DateOnly?> RemoveAsync(long id, long authorId, CancellationToken ct);
}

/// <summary>The list every chart by day reads, and what may be written on it.</summary>
public static partial class DayNotes
{
    /// <summary>The shortest note.</summary>
    public const int MinLength = 3;

    /// <summary>The longest note: it is read in a tooltip.</summary>
    public const int MaxLength = 120;

    /// <summary>People's notes and the product's own, oldest first.</summary>
    /// <remarks>
    /// The product marks the day a GSMA version replaced another, and the day planning began to count numbers
    /// another way: the two reasons a line can bend with nothing having happened on the network.
    /// </remarks>
    public static async Task<IReadOnlyList<DayNoteInfo>> ListAsync(IDayNoteStore store, IPlanningReader planning, long userId, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(store);
        ArgumentNullException.ThrowIfNull(planning);

        var written = await store.ListAsync(ct).ConfigureAwait(false);
        var versions = await store.GetCatalogueChangesAsync(ct).ConfigureAwait(false);
        var status = await planning.GetStatusAsync(ct).ConfigureAwait(false);

        // Ids of the product's own notes are negative, and odd or even by kind, so no two notes share one.
        IEnumerable<DayNoteInfo> all =
        [
            .. written.Select(n => new DayNoteInfo(n.Id, n.Day, "person", n.Text, new DayNoteFacts(), n.Author, n.AuthorId == userId)),
            .. versions.Select(v => new DayNoteInfo(-2 * v.VersionId, v.Day, "gsmaVersion", null, new DayNoteFacts(v.Version), null, false)),
            .. MethodChanges(status.Runs).Select(m => new DayNoteInfo(-2L * m.Method - 1, m.Day, "countingMethod", null, new DayNoteFacts(), null, false)),
        ];
        return [.. all.OrderBy(n => n.Day).ThenBy(n => n.Id)];
    }

    /// <summary>The first day of each way planning counted numbers, but the first way.</summary>
    private static IEnumerable<(int Method, DateOnly Day)> MethodChanges(IReadOnlyList<PlanningRunInfo> runs) => runs
        .Where(r => r.AsOfDate is not null)
        .GroupBy(r => r.Method)
        .Select(g => (Method: g.Key, Day: g.Min(r => DateOnly.ParseExact(r.AsOfDate!, "yyyy-MM-dd", CultureInfo.InvariantCulture))))
        .OrderBy(m => m.Method)
        .Skip(1);

    /// <summary>A note's words as they are kept: one line, no spaces around it.</summary>
    public static string Tidy(string? text) => Spaces().Replace(text ?? string.Empty, " ").Trim();

    /// <summary>
    /// Whether the words hold what looks like a subscriber's identifier: ten digits or more in a row, or a
    /// phone number written in groups, in Latin or Persian digits.
    /// </summary>
    /// <remarks>
    /// Everyone who sees a chart sees its notes, also those who may not look a subscriber up. The dialog asks
    /// people to leave numbers out, and this holds it.
    /// </remarks>
    public static bool NamesSomebody(string text) => Identifier().IsMatch(text);

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();

    // \d is every script's digits.
    [GeneratedRegex(@"\d{10,}|(?<!\d)\d?[9۹٩]\d{2}[ -]\d{3}[ -]?\d{4}(?!\d)")]
    private static partial Regex Identifier();
}
