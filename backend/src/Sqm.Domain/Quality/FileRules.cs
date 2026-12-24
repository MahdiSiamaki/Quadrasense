namespace Sqm.Domain.Quality;

/// <summary>What one day's whole file measures.</summary>
/// <param name="Date">The business date.</param>
/// <param name="Rows">Rows in the file.</param>
/// <param name="Added">Rows that add a binding; every other row removes one.</param>
/// <param name="NoHandsetRows">Rows with the <c>000000</c> sentinel.</param>
/// <param name="MalformedRows">Rows whose IMEI is neither 14 digits nor the sentinel.</param>
/// <param name="SimChanges">Numbers that changed SIM on the day. Known only once the day is in.</param>
/// <param name="HandsetChanges">Numbers that changed handset on the day. Likewise.</param>
public sealed record FileFigures(
    DateOnly Date, long Rows, long Added, long NoHandsetRows, long MalformedRows, long SimChanges = 0, long HandsetChanges = 0);

/// <summary>A measure of a whole file that every file is compared by.</summary>
public enum FileMeasure
{
    /// <summary>Rows in the file.</summary>
    Rows,

    /// <summary>Numbers that changed SIM.</summary>
    SimChanges,

    /// <summary>Numbers that changed handset.</summary>
    HandsetChanges,
}

/// <summary>One file by one measure, beside the files before it.</summary>
/// <param name="Date">The business date.</param>
/// <param name="Value">What it measures.</param>
/// <param name="Usual">The middle value of the files before it; null while there are too few.</param>
/// <param name="Low">The lowest value that is still in line.</param>
/// <param name="High">The highest.</param>
public sealed record FileMeasureDay(DateOnly Date, long Value, long? Usual, long? Low, long? High)
{
    /// <summary>True when the value is outside the range, on either side.</summary>
    public bool Flagged => Value < Low || Value > High;
}

/// <summary>What the gate looks at in a file nobody has let in yet.</summary>
public enum GateMeasure
{
    /// <summary>Rows in the file.</summary>
    Rows,

    /// <summary>Additions, as a share of the rows.</summary>
    AddedShare,

    /// <summary>Rows without a handset, as a share of the rows.</summary>
    NoHandsetShare,

    /// <summary>Malformed IMEIs, as a share of the rows.</summary>
    MalformedShare,
}

/// <summary>One measure of a file at the gate.</summary>
/// <param name="Measure">Which one.</param>
/// <param name="Value">Rows, or a share from 0 to 1.</param>
/// <param name="Usual">The middle value of the files before it.</param>
/// <param name="Low">Below this the file is held; null where that side has no limit.</param>
/// <param name="High">Above this it is held; null likewise.</param>
public sealed record GateFinding(GateMeasure Measure, double Value, double Usual, double? Low, double? High)
{
    /// <summary>True when this measure alone holds the file.</summary>
    public bool Out => Value < Low || Value > High;
}

/// <summary>
/// How a whole file is judged: against the files just before it, never against a fixed number.
/// </summary>
/// <remarks>
/// <para>
/// Not the reference days of <see cref="FeedQualityRules"/>. Those say what the operator's files are like
/// without a defect; a file's size and its changes move with the network and with the feed itself, and what
/// tells a wrong one is that it is unlike its neighbours.
/// </para>
/// <para>
/// The middle value and the middle distance from it, not a mean and a deviation: one strange file among the 28
/// moves neither. The limits were set on the 298 files of 26 January to 30 November 2026
/// (docs/architecture/15-feed-quality.md): the measures flag 21 days in five episodes, two of them known defects
/// and three of them single days nothing else explains, and the gate would have stopped one episode, 25 and
/// 26 August, when a tenth of the rows carried an IMEI cut to eight digits.
/// </para>
/// </remarks>
public static class FileRules
{
    /// <summary>How many files each one is compared with.</summary>
    public const int Files = 28;

    /// <summary>With fewer files before it a day is measured and not judged: a week has not been seen twice.</summary>
    private const int LeastToMeasure = 14;

    /// <summary>With fewer files before it there is nothing to hold a file against.</summary>
    private const int LeastToHold = 7;

    /// <summary>How many times the usual distance from the middle is out of line.</summary>
    private const double Distances = 8;

    /// <summary>The least the usual distance can be, of the middle value: files that agree to a row are no rule.</summary>
    private const double LeastDistance = 0.02;

    /// <summary>
    /// The least a share must be off to hold a file, in either direction. Two rows in a thousand without a handset,
    /// from 30 July to 1 August, were far above the usual share and no reason to stop anything.
    /// </summary>
    private const double LeastShare = 0.08;

    /// <summary>Under this part of the usual rows a file is not a whole day. The smallest so far had 61%.</summary>
    private const double LeastRows = 0.5;

    /// <summary>Every measure of a whole file, in the order they are reported.</summary>
    public static IReadOnlyList<FileMeasure> Measures { get; } = [FileMeasure.Rows, FileMeasure.SimChanges, FileMeasure.HandsetChanges];

    /// <summary>Every file by one measure, each beside the files before it.</summary>
    /// <param name="files">Consecutive files, oldest first.</param>
    /// <param name="measure">What to measure.</param>
    public static IReadOnlyList<FileMeasureDay> Judge(IReadOnlyList<FileFigures> files, FileMeasure measure)
    {
        ArgumentNullException.ThrowIfNull(files);
        var values = files.Select(f => measure switch
        {
            FileMeasure.Rows => f.Rows,
            FileMeasure.SimChanges => f.SimChanges,
            FileMeasure.HandsetChanges => f.HandsetChanges,
            _ => throw new ArgumentOutOfRangeException(nameof(measure), measure, "Unknown measure."),
        }).ToList();

        return [.. files.Select((file, i) =>
        {
            var first = Math.Max(0, i - Files);
            if (i - first < LeastToMeasure)
            {
                return new FileMeasureDay(file.Date, values[i], null, null, null);
            }

            var (middle, distance) = Usual(values.GetRange(first, i - first).Select(v => (double)v));
            var margin = Distances * Math.Max(distance, middle * LeastDistance);
            return new FileMeasureDay(
                file.Date, values[i], (long)Math.Round(middle),
                (long)Math.Round(Math.Max(0, middle - margin)), (long)Math.Round(middle + margin));
        })];
    }

    /// <summary>A file at the gate, measure by measure. Empty while there are too few files before it.</summary>
    /// <param name="file">The file, not in the data yet.</param>
    /// <param name="before">The files before it, in any order; the newest <see cref="Files"/> count.</param>
    public static IReadOnlyList<GateFinding> AtTheGate(FileFigures file, IEnumerable<FileFigures> before)
    {
        ArgumentNullException.ThrowIfNull(file);
        ArgumentNullException.ThrowIfNull(before);

        var last = before.Where(f => f.Date < file.Date && f.Rows > 0).OrderByDescending(f => f.Date).Take(Files).ToList();
        if (last.Count < LeastToHold || file.Rows == 0)
        {
            return [];
        }

        var rows = Usual(last.Select(f => (double)f.Rows)).Middle;
        return
        [
            new GateFinding(GateMeasure.Rows, file.Rows, Math.Round(rows), Math.Round(rows * LeastRows), null),
            Share(GateMeasure.AddedShare, f => f.Added, bothSides: true),
            Share(GateMeasure.NoHandsetShare, f => f.NoHandsetRows, bothSides: false),
            Share(GateMeasure.MalformedShare, f => f.MalformedRows, bothSides: false),
        ];

        GateFinding Share(GateMeasure measure, Func<FileFigures, long> part, bool bothSides)
        {
            var (middle, distance) = Usual(last.Select(f => (double)part(f) / f.Rows));
            var margin = Math.Max(Distances * distance, LeastShare);
            return new GateFinding(
                measure, (double)part(file) / file.Rows, middle,
                bothSides ? Math.Max(0, middle - margin) : null, Math.Min(1, middle + margin));
        }
    }

    /// <summary>
    /// The middle value, and the middle distance from it scaled to read as a standard deviation does.
    /// </summary>
    private static (double Middle, double Distance) Usual(IEnumerable<double> values)
    {
        var sorted = values.Order().ToList();
        var middle = Middle(sorted);
        return (middle, 1.4826 * Middle([.. sorted.Select(v => Math.Abs(v - middle)).Order()]));
    }

    private static double Middle(List<double> sorted)
    {
        var half = sorted.Count / 2;
        return sorted.Count % 2 == 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
    }
}
