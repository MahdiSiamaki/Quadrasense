using System.Collections.Frozen;
using Sqm.Application.Identity;
using Sqm.Application.Notes;
using Sqm.Application.Notifications;
using Sqm.Application.Quality;
using Sqm.Application.Risk;
using Sqm.Contracts.Planning;
using Sqm.Domain.Quality;

namespace Sqm.Application.Tests;

/// <summary>Who may be told what, what results give reason to tell, and what a note may hold.</summary>
public sealed class NotificationTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 1, 9, 0, 0, TimeSpan.Zero);

    private static AuthenticatedUser Person(params string[] permissions) =>
        new(1, "person", "Person", false, permissions.ToFrozenSet(StringComparer.Ordinal));

    [Fact]
    public void A_person_may_be_told_only_what_the_page_behind_it_would_show_them()
    {
        Assert.Empty(NotificationKinds.For(Person()));
        Assert.Equal(["planningReady"], NotificationKinds.For(Person(Permissions.PlanningView, Permissions.DashboardView)));
        Assert.Equal(["feedLate", "feedMissing", "importFailed", "importHeld", "dayFlagged"], NotificationKinds.For(Person(Permissions.ImportView)));

        // Whoever can ask for a file of identifiers hears the answer: by either way of asking.
        Assert.Equal(["exportDecided"], NotificationKinds.For(Person(Permissions.DataExport)));
        Assert.Equal(["exportWaiting", "exportDecided"], NotificationKinds.For(Person(Permissions.CampaignExport, Permissions.CampaignApprove)));

        Assert.Equal(NotificationKinds.All.Select(k => k.Kind), NotificationKinds.For(new(1, "a", "A", false, Permissions.All)));
    }

    private static AssessedFeedDay Day(DateOnly date, FeedQualityCheck[] flagged, params FileMeasure[] unusual) => new(
        new FeedQualityDay(date, 100, 90, 1, 1, 1, 0, 0, 0, 1),
        [.. Enum.GetValues<FeedQualityCheck>().Select(c => new FeedQualityFinding(c, 0.1, 0.05, 0.01, flagged.Contains(c), "said"))],
        [.. unusual.Select(m => new UnusualFile(m, 200, 100))]);

    [Fact]
    public void A_flagged_day_is_told_by_what_flagged_it_and_only_when_its_file_came_in_lately()
    {
        var day = new DateOnly(2026, 11, 28);
        var report = new FeedQualityReport(
            new FeedQualityReference(1, new Dictionary<FeedQualityCheck, double>()),
            [
                Day(day.AddDays(-2), [FeedQualityCheck.MultiNumberSim]),
                Day(day.AddDays(-1), []),
                Day(day, [FeedQualityCheck.MultiNumberSim], FileMeasure.SimChanges, FileMeasure.Rows),
            ]);

        // The day two before it was flagged too, and imported long ago.
        var told = Assert.Single(ResultNotifications.FlaggedDays(report, new Dictionary<DateOnly, DateTimeOffset> { [day.AddDays(-1)] = Now, [day] = Now }));

        Assert.Equal(("dayFlagged", "/quality", Now, "2026-11-28"), (told.Kind, told.Path, told.At, told.Facts.Day));
        Assert.Equal(["MultiNumberSim", "simChanges", "rows"], told.Facts.Checks!);

        // Loaded again and flagged for the same: the same event. For something else: another one.
        Assert.Equal("dayFlagged:2026-11-28:MultiNumberSim+simChanges+rows", told.Key);
    }

    [Fact]
    public void A_risk_run_is_told_once_for_its_day_with_its_new_entries_when_there_is_an_earlier_day()
    {
        var run = new RiskPublishedRun(12, new DateOnly(2026, 11, 30), 3, Now);
        var again = run with { RunId = 13, PublishedAt = Now.AddHours(4) };

        Assert.Equal(ResultNotifications.RiskKey(run), ResultNotifications.RiskKey(again));
        Assert.Equal(("riskReady", "2026-11-30", 31L, "/risk", Now), Of(ResultNotifications.RiskReady(run, 31)));
        Assert.Equal(("riskReady", "2026-11-30", null, "/risk", Now), Of(ResultNotifications.RiskReady(run, null)));

        static (string, string?, long?, string, DateTimeOffset) Of(NewNotification n) => (n.Kind, n.Facts.Day, n.Facts.N, n.Path, n.At);
    }

    private static PlanningStatusResponse Planning(params (string? Day, string At)[] runs) => new(
        true, [.. runs.Select((r, i) => new PlanningRunInfo((ulong)(100 - i), 1, r.Day, r.At, true, true, 2))], null, null, null);

    [Fact]
    public void Planning_is_ready_when_its_newest_run_is_news()
    {
        var since = Now.AddDays(-7);
        var told = ResultNotifications.PlanningReady(Planning(("2026-11-30", "2026-11-30T20:00:00.0000000Z"), ("2026-11-28", "2026-11-29T20:00:00.0000000Z")), since);

        Assert.NotNull(told);
        Assert.Equal(("planningReady", "planningReady:2026-11-30", "2026-11-30", "/planning"), (told.Kind, told.Key, told.Facts.Day, told.Path));
        Assert.Equal(new DateTimeOffset(2026, 11, 30, 20, 0, 0, TimeSpan.Zero), told.At);

        Assert.Null(ResultNotifications.PlanningReady(Planning(("2026-10-31", "2026-11-05T20:00:00.0000000Z")), since));
        Assert.Null(ResultNotifications.PlanningReady(Planning((null, "2026-11-30T20:00:00.0000000Z")), since));
        Assert.Null(ResultNotifications.PlanningReady(Planning(), since));
    }

    [Theory]
    [InlineData("Nowruz holidays began", false)]
    [InlineData("آغاز کمپین پاییزی 5G در ۱۴۰۵/۰۸/۲۹", false)]
    [InlineData("No files 2026-05-08 to 2026-05-17", false)]
    [InlineData("Ticket 20261120", false)]
    [InlineData("Asked by 09120001234", true)]
    [InlineData("Asked by 9120001234", true)]
    [InlineData("Asked by 0912 000 1234", true)]
    [InlineData("Asked by 912-000-1234", true)]
    [InlineData("به درخواست ۰۹۱۲۰۰۰۱۲۳۴", true)]
    [InlineData("به درخواست ۰۹۱۲ ۰۰۰ ۱۲۳۴", true)]
    [InlineData("SIM 432110000000001 moved", true)]
    [InlineData("Handset 35000001000000", true)]
    public void A_note_names_nobody(string text, bool named) => Assert.Equal(named, DayNotes.NamesSomebody(text));

    [Fact]
    public void A_note_is_one_line()
    {
        Assert.Equal("Two days sent together", DayNotes.Tidy("  Two days\n sent \t together "));
        Assert.Equal(string.Empty, DayNotes.Tidy(null));
    }
}
