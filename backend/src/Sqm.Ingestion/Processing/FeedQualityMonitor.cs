using System.Globalization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Sqm.Application.DataImport;
using Sqm.Application.Quality;
using Sqm.Domain.Quality;

namespace Sqm.Ingestion.Processing;

/// <summary>
/// Measures each imported day's file and says so on the job when it is unlike the ordinary days.
/// </summary>
/// <remarks>
/// <para>
/// The alarm the import did not have. On 2026-09-15 a quarter of the operator's rows began to
/// carry IMEIs shifted by one digit, and from 2026-07-27 SIMs began to carry several numbers a
/// day; every row was well-formed, so validation passed them all, and the dashboard's SIM and
/// handset changes rose 15-fold and 5-fold before a chart gave it away. Measured here, both would
/// have been on the jobs' timelines as they arrived: shifted IMEIs on the first day's job, multi-number
/// SIMs from the second (measured against the whole history in docs/architecture/15-feed-quality.md).
/// </para>
/// <para>
/// A finding is a note, not a failure. The data is what the operator sent, and refusing it would
/// leave a gap the dashboard counts as a missing day; what the operator must be told is that the
/// day looks wrong, and on what evidence. Only a file unlike the files before it as a whole is stopped,
/// before a row of it is written, and then a person decides (<see cref="BeforeDayAsync"/>).
/// </para>
/// </remarks>
internal sealed partial class FeedQualityMonitor(
    IAnalyticsIngestionStore analytics,
    IFeedQualityReader reader,
    IOptions<FeedQualityOptions> options,
    ILogger<FeedQualityMonitor> logger)
{
    [LoggerMessage(EventId = 3500, Level = LogLevel.Warning,
        Message = "Feed quality {Date}: {Check} at {Rate:P3}, threshold {Threshold:P3}")]
    private partial void LogFlagged(DateOnly date, string check, double rate, double? threshold);

    [LoggerMessage(EventId = 3501, Level = LogLevel.Warning,
        Message = "Feed quality {Date}: {Measure} is {Value}, usually {Usual}")]
    private partial void LogUnusual(DateOnly date, string measure, long value, long usual);

    /// <summary>A file at the gate: what stops it, or null when it may go in.</summary>
    public async Task<HoldRequest?> BeforeDayAsync(FileFigures file, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(file);

        var before = await reader.GetFilesAsync(file.Date.AddDays(-1), ct).ConfigureAwait(false);
        var findings = FileRules.AtTheGate(file, before);

        return findings.Any(f => f.Out)
            ? new HoldRequest(Math.Min(before.Count, FileRules.Files), [.. findings.Select(f => new HoldMeasure(
                NameOf(f.Measure), f.Value, f.Usual, f.Low, f.High, f.Out))])
            : null;
    }

    private static string NameOf(GateMeasure measure) => measure switch
    {
        GateMeasure.Rows => "rows",
        GateMeasure.AddedShare => "addedShare",
        GateMeasure.NoHandsetShare => "noHandsetShare",
        GateMeasure.MalformedShare => "malformedShare",
        _ => throw new ArgumentOutOfRangeException(nameof(measure), measure, "Unknown measure."),
    };

    /// <summary>Measures the day, judges it, and notes what was found on the job.</summary>
    public async Task AfterDayAsync(DateOnly businessDate, IImportContext context, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(context);

        if (!await analytics.RefreshFeedQualityForDayAsync(businessDate, ct).ConfigureAwait(false))
        {
            // Said on every job until it is fixed, rather than failing them: the day's data is
            // sound either way, and a missing check is the operator's to notice, not the import's
            // to refuse over.
            await context.NoteAsync("warning",
                "Feed quality was not measured: its tables do not exist. Apply the analytics "
                + "migrations (020_feed_quality) and run Sqm.Ingestion --refresh-quality.",
                null, ct).ConfigureAwait(false);
            return;
        }

        var report = await FeedQualityReport.BuildAsync(
            reader, options.Value, businessDate, businessDate, ct).ConfigureAwait(false);

        if (report.Days is not [var day])
        {
            await context.NoteAsync("warning",
                $"Feed quality could not be read back for {businessDate:yyyy-MM-dd} after it was measured.",
                null, ct).ConfigureAwait(false);
            return;
        }

        if (!day.Flagged)
        {
            await context.NoteAsync("info",
                report.Reference.Days == 0
                    ? "Feed quality measured. There are no reference days yet to judge it against."
                    : $"Feed quality: in line with the {report.Reference.Days} reference days on every check.",
                null, ct).ConfigureAwait(false);
            return;
        }

        foreach (var file in day.Unusual)
        {
            LogUnusual(businessDate, file.Measure.ToString(), file.Value, file.Usual);

            await context.NoteAsync("warning", "Feed quality: " + Describe(file),
                new { measure = file.Measure.ToString(), value = file.Value, usual = file.Usual }, ct).ConfigureAwait(false);
        }

        foreach (var finding in day.Findings.Where(f => f.Flagged))
        {
            LogFlagged(businessDate, finding.Check.ToString(), finding.Rate, finding.Threshold);

            await context.NoteAsync("warning", "Feed quality: " + finding.Explanation,
                new { check = finding.Check.ToString(), rate = finding.Rate, threshold = finding.Threshold },
                ct).ConfigureAwait(false);
        }
    }

    private static string Describe(UnusualFile file) => file.Measure switch
    {
        FileMeasure.Rows => string.Create(CultureInfo.InvariantCulture,
            $"The file has {file.Value:N0} rows, usually {file.Usual:N0}."),
        FileMeasure.SimChanges => string.Create(CultureInfo.InvariantCulture,
            $"{file.Value:N0} numbers changed SIM, usually {file.Usual:N0}."),
        FileMeasure.HandsetChanges => string.Create(CultureInfo.InvariantCulture,
            $"{file.Value:N0} numbers changed handset, usually {file.Usual:N0}."),
        _ => throw new ArgumentOutOfRangeException(nameof(file), file.Measure, "Unknown measure."),
    };
}
