using System.Globalization;
using Sqm.Application.Quality;
using Sqm.Application.Risk;
using Sqm.Contracts.Notifications;
using Sqm.Contracts.Planning;

namespace Sqm.Application.Notifications;

/// <summary>The notifications about results: what a report, a risk run and a planning run give reason to tell.</summary>
public static class ResultNotifications
{
    /// <summary>The days flagged by a check or a measure, among those whose file came in lately.</summary>
    /// <remarks>
    /// Told once for a day and what flagged it: the same file loaded again is no news, one flagged for something
    /// else is.
    /// </remarks>
    public static IReadOnlyList<NewNotification> FlaggedDays(FeedQualityReport report, IReadOnlyDictionary<DateOnly, DateTimeOffset> imported)
    {
        ArgumentNullException.ThrowIfNull(report);
        ArgumentNullException.ThrowIfNull(imported);

        var events = new List<NewNotification>();
        foreach (var day in report.Days.Where(d => d.Flagged))
        {
            if (imported.TryGetValue(day.Day.Date, out var at))
            {
                string[] checks =
                [
                    .. day.Findings.Where(f => f.Flagged).Select(f => f.Check.ToString()),
                    .. day.Unusual.Select(u => QualityQueries.NameOf(u.Measure)),
                ];
                var date = Iso(day.Day.Date);
                events.Add(new NewNotification(
                    NotificationKinds.DayFlagged, $"dayFlagged:{date}:{string.Join('+', checks)}",
                    new NotificationFacts(Day: date, Checks: checks), "/quality", at));
            }
        }

        return events;
    }

    /// <summary>The name of a risk run's notification: one for each day of data, however often it is built.</summary>
    public static string RiskKey(RiskPublishedRun run)
    {
        ArgumentNullException.ThrowIfNull(run);
        return "riskReady:" + Iso(run.AsOf);
    }

    /// <summary>Risk signals are ready, with how many entries are new; without a number when there is nothing to compare with.</summary>
    public static NewNotification RiskReady(RiskPublishedRun run, long? entries)
    {
        ArgumentNullException.ThrowIfNull(run);
        return new NewNotification(
            NotificationKinds.RiskReady, RiskKey(run), new NotificationFacts(Day: Iso(run.AsOf), N: entries), "/risk", run.PublishedAt);
    }

    /// <summary>Network planning is ready for the newest day, if its run was published since then.</summary>
    public static NewNotification? PlanningReady(PlanningStatusResponse status, DateTimeOffset since)
    {
        ArgumentNullException.ThrowIfNull(status);

        // The run of the initial load has no day of its own, and nobody waits for it.
        return status.Runs is [{ AsOfDate: { } day } run, ..]
               && DateTimeOffset.Parse(run.PublishedAt, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal) is var at && at > since
            ? new NewNotification(
                NotificationKinds.PlanningReady, "planningReady:" + day, new NotificationFacts(Day: day), "/planning", at)
            : null;
    }

    private static string Iso(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
