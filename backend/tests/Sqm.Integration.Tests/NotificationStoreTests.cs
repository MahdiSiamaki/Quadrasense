using System.Globalization;
using Sqm.Application.Notifications;
using Sqm.Contracts.Notifications;
using Sqm.Infrastructure.Operations;

namespace Sqm.Integration.Tests;

/// <summary>
/// What the product tells people (NF-13), on a database of its own: each event once, only while it is news,
/// only to those it concerns, and no longer once there is nothing left to do.
/// </summary>
public sealed class NotificationStoreTests(OperationalScratch scratch) : IClassFixture<OperationalScratch>, IAsyncLifetime
{
    private static readonly string[] Everything = [.. NotificationKinds.All.Select(k => k.Kind)];
    private static readonly NotificationOptions Limits = new();

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        scratch.SkipWithoutDatabase();
        await scratch.EmptyAsync();
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private PostgresNotificationStore Store() => new(scratch.DataSource);

    /// <summary>One look, as the service takes it. Backups are not expected unless a test says so.</summary>
    private Task<int> LookAsync(TimeSpan? backupOverdueAfter = null) =>
        Store().RaiseDueAsync(Limits, backupOverdueAfter ?? TimeSpan.FromDays(3650), Ct);

    private static string Day(int daysAgo) =>
        DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-daysAgo).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    /// <summary>What a person with every permission is told.</summary>
    private Task<IReadOnlyList<NotificationInfo>> ToldAsync(long person) => Store().ListAsync(person, Everything, Ct);

    // ======================================================================= files

    [Fact]
    public async Task A_failed_import_is_told_once_however_often_it_is_seen()
    {
        var person = await scratch.PersonAsync("reader");
        var job = await scratch.FileAsync(3, "FAILED", hoursAgo: 2, "daily_1.csv");
        await scratch.FileAsync(4, "FAILED", hoursAgo: 24 * 8, "long ago.csv");

        Assert.Equal(1, await LookAsync());
        Assert.Equal(0, await LookAsync());

        var told = Assert.Single(await ToldAsync(person));
        Assert.Equal(("importFailed", "daily_1.csv", $"/imports/{job}", false), (told.Kind, told.Facts.File, told.To, told.Read));
        Assert.InRange(DateTimeOffset.UtcNow - told.RaisedAt, TimeSpan.FromMinutes(119), TimeSpan.FromMinutes(121));

        // Loaded after all: nothing is left to do about it, so nobody has it unread. Failed again: news again.
        await scratch.ExecuteAsync("UPDATE imports.import_job SET status = 'COMPLETED', finished_at = now() WHERE id = @job", new { job });
        Assert.Equal(0, await LookAsync());
        Assert.True(Assert.Single(await ToldAsync(person)).Read);

        await scratch.ExecuteAsync("UPDATE imports.import_job SET status = 'FAILED', finished_at = now() WHERE id = @job", new { job });
        Assert.Equal(1, await LookAsync());
        Assert.Equal([false, true], (await ToldAsync(person)).Select(n => n.Read));
    }

    [Fact]
    public async Task A_day_is_missing_when_a_later_one_has_been_in_for_hours_and_no_file_came_for_it()
    {
        var person = await scratch.PersonAsync("reader");
        await scratch.FileAsync(9, "COMPLETED", hoursAgo: 24 * 9);
        await scratch.FileAsync(7, "CANCELLED", hoursAgo: 24 * 6);
        var later = await scratch.FileAsync(6, "COMPLETED", hoursAgo: 5);

        // Several days are often sent together, and not in their order.
        Assert.Equal(0, await LookAsync());

        await scratch.ExecuteAsync("UPDATE imports.import_job SET finished_at = now() - interval '7 hours' WHERE id = @later", new { later });
        Assert.Equal(1, await LookAsync());

        // Not the seventh day back: a file came for it, whatever became of it.
        var told = Assert.Single(await ToldAsync(person));
        Assert.Equal(("feedMissing", Day(8), "/imports", false), (told.Kind, told.Facts.Day, told.To, told.Read));
        Assert.InRange(DateTimeOffset.UtcNow - told.RaisedAt, TimeSpan.FromMinutes(59), TimeSpan.FromMinutes(61));

        await scratch.FileAsync(8, "QUEUED", hoursAgo: 0);
        Assert.Equal(0, await LookAsync());
        Assert.True(Assert.Single(await ToldAsync(person)).Read);
    }

    [Fact]
    public async Task A_day_missing_for_long_is_no_news_when_the_days_after_it_are_loaded_again()
    {
        await scratch.FileAsync(50, "COMPLETED", hoursAgo: 24 * 50);
        var after = await scratch.FileAsync(48, "COMPLETED", hoursAgo: 24 * 48);
        await scratch.FileAsync(20, "COMPLETED", hoursAgo: 24 * 20);
        await scratch.ExecuteAsync("UPDATE imports.import_job SET is_effective = false WHERE id = @after", new { after });
        await scratch.FileAsync(48, "COMPLETED", hoursAgo: 10);

        Assert.Equal(0, await LookAsync());
    }

    [Fact]
    public async Task The_data_falling_behind_is_told_once_a_week_while_it_lasts()
    {
        var person = await scratch.PersonAsync("reader");
        var newest = await scratch.FileAsync(45, "COMPLETED", hoursAgo: 24 * 40);
        Assert.Equal(0, await LookAsync());

        await scratch.ExecuteAsync("UPDATE imports.import_job SET business_date = business_date - 1 WHERE id = @newest", new { newest });
        Assert.Equal(1, await LookAsync());
        var told = Assert.Single(await ToldAsync(person));
        Assert.Equal(("feedLate", Day(46), 46L, "/imports"), (told.Kind, told.Facts.Day, told.Facts.N, told.To));

        // A day comes in that is old as well: still the same week, still behind.
        await scratch.ExecuteAsync("UPDATE imports.import_job SET is_effective = false WHERE id = @newest", new { newest });
        await scratch.FileAsync(46, "COMPLETED", hoursAgo: 1);
        Assert.Equal(0, await LookAsync());

        await scratch.ExecuteAsync("UPDATE auth.notification SET raised_at = raised_at - interval '7 days', dedupe_key = 'feedLate:a week ago'");
        Assert.Equal(1, await LookAsync());
        Assert.Equal([false, false], (await ToldAsync(person)).Select(n => n.Read));

        await scratch.FileAsync(30, "COMPLETED", hoursAgo: 1);
        await LookAsync();
        Assert.All((await ToldAsync(person)).Where(n => n.Kind == "feedLate"), n => Assert.True(n.Read));
    }

    [Fact]
    public async Task A_held_file_is_told_until_somebody_decides()
    {
        var person = await scratch.PersonAsync("reader");
        var job = await scratch.FileAsync(2, "HELD", hoursAgo: 0, "daily_2.csv");
        await scratch.ExecuteAsync("INSERT INTO imports.import_hold (job_id, held_at, files, measures) VALUES (@job, now() - interval '20 days', 28, '[]')", new { job });

        // However long ago: it still waits.
        Assert.Equal(1, await LookAsync());
        var told = Assert.Single(await ToldAsync(person));
        Assert.Equal(("importHeld", "daily_2.csv", Day(2), $"/imports/{job}", false), (told.Kind, told.Facts.File, told.Facts.Day, told.To, told.Read));

        await scratch.ExecuteAsync("UPDATE imports.import_job SET status = 'QUEUED' WHERE id = @job", new { job });
        Assert.Equal(0, await LookAsync());
        Assert.True(Assert.Single(await ToldAsync(person)).Read);
    }

    // ======================================================================= requests

    private Task<long> RequestAsync(long person, string status = "pending", long? decidedBy = null) => scratch.ScalarAsync<long>("""
        INSERT INTO campaign.export_request (definition, row_count, reason, requested_by, needs_approval, status, decided_by, decided_at)
        VALUES ('{}', 18400, 'For the spring campaign', @person, true, @status, @decidedBy, CASE WHEN @decidedBy IS NULL THEN NULL ELSE now() END) RETURNING id
        """, new { person, status, decidedBy });

    [Fact]
    public async Task A_request_is_told_to_everyone_who_may_decide_but_whoever_made_it()
    {
        var asking = await scratch.PersonAsync("Nima");
        var deciding = await scratch.PersonAsync("Reza");
        var id = await RequestAsync(asking);

        Assert.Equal(1, await LookAsync());

        Assert.Empty(await ToldAsync(asking));
        var told = Assert.Single(await ToldAsync(deciding));
        Assert.Equal(("exportWaiting", "Nima", 18_400L, "/settings/identifier-exports", false), (told.Kind, told.Facts.Person, told.Facts.N, told.To, told.Read));

        await scratch.ExecuteAsync("UPDATE campaign.export_request SET status = 'withdrawn' WHERE id = @id", new { id });
        Assert.Equal(0, await LookAsync());
        Assert.True(Assert.Single(await ToldAsync(deciding)).Read);
    }

    [Fact]
    public async Task A_decision_is_told_only_to_the_person_who_asked()
    {
        var asking = await scratch.PersonAsync("Nima");
        var deciding = await scratch.PersonAsync("Reza");
        await RequestAsync(asking, "approved", deciding);
        await RequestAsync(asking, "rejected", deciding);

        Assert.Equal(2, await LookAsync());

        Assert.Empty(await ToldAsync(deciding));
        var told = await ToldAsync(asking);
        Assert.Equal(["approved", "rejected"], told.Select(n => n.Facts.Decision).Order());
        Assert.All(told, n => Assert.Equal(("exportDecided", "Reza", "/settings/identifier-exports"), (n.Kind, n.Facts.Person, n.To)));
    }

    // ======================================================================= backups

    [Fact]
    public async Task A_backup_is_overdue_when_none_is_good_within_the_limit_or_the_last_one_failed()
    {
        var person = await scratch.PersonAsync("reader");
        var limit = TimeSpan.FromHours(26);

        // Expected for three days, and never ran.
        await scratch.ExecuteAsync("INSERT INTO ops.backup_run (status, started_at) VALUES ('expected', now() - interval '3 days')");
        Assert.Equal(1, await LookAsync(limit));
        Assert.Equal(0, await LookAsync(limit));
        var never = Assert.Single(await ToldAsync(person));
        Assert.Equal(("backupOverdue", null, "/settings/security", false), (never.Kind, never.Facts.Day, never.To, never.Read));

        // A good one settles it.
        await scratch.ExecuteAsync("INSERT INTO ops.backup_run (status, started_at, finished_at) VALUES ('ok', now(), now() + interval '1 second')");
        Assert.Equal(0, await LookAsync(limit));
        Assert.True(Assert.Single(await ToldAsync(person)).Read);

        // The last good one is young enough, and the one after it failed.
        await scratch.ExecuteAsync("""
            TRUNCATE auth.notification CASCADE;
            UPDATE ops.backup_run SET finished_at = now() - interval '5 hours' WHERE status = 'ok';
            INSERT INTO ops.backup_run (status, started_at, finished_at) VALUES ('failed', now() - interval '1 hour', now() - interval '1 hour')
            """);
        Assert.Equal(1, await LookAsync(limit));
        var tehran = DateTimeOffset.UtcNow.AddHours(-5).ToOffset(TimeSpan.FromHours(3.5));
        Assert.Equal(tehran.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), Assert.Single(await ToldAsync(person)).Facts.Day);
    }

    // ======================================================================= results

    [Fact]
    public async Task An_event_found_elsewhere_is_told_once_with_its_facts()
    {
        var person = await scratch.PersonAsync("reader");
        NewNotification[] events =
        [
            new("dayFlagged", "dayFlagged:2026-09-24:a", new NotificationFacts(Day: "2026-09-24", Checks: ["MultiNumberSim", "simChanges"]), "/quality", DateTimeOffset.UtcNow.AddHours(-1)),
            new("riskReady", "riskReady:2026-09-24", new NotificationFacts(Day: "2026-09-24", N: 31), "/risk", DateTimeOffset.UtcNow),
        ];

        Assert.Equal(2, await Store().RaiseAsync(events, Ct));
        Assert.Equal(0, await Store().RaiseAsync(events, Ct));
        Assert.Equal(0, await Store().RaiseAsync([], Ct));
        Assert.Equal(["riskReady:2026-09-24"], await Store().KnownAsync(["riskReady:2026-09-24", "riskReady:2026-09-25"], Ct));

        var told = await ToldAsync(person);
        Assert.Equal(["riskReady", "dayFlagged"], told.Select(n => n.Kind));
        Assert.Equal((31L, null), (told[0].Facts.N, told[0].Facts.Checks));
        Assert.Equal(["MultiNumberSim", "simChanges"], told[1].Facts.Checks!);
    }

    [Fact]
    public async Task Days_that_came_in_lately_are_those_whose_file_in_use_did()
    {
        await scratch.FileAsync(3, "COMPLETED", hoursAgo: 10);
        await scratch.FileAsync(4, "FAILED", hoursAgo: 10);
        await scratch.FileAsync(5, "COMPLETED", hoursAgo: 24 * 8);

        var days = await Store().ImportedDaysAsync(DateTimeOffset.UtcNow.AddDays(-7), Ct);

        Assert.Equal([Day(3)], days.Keys.Select(d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)));
    }

    // ======================================================================= one person's list

    private Task TellAsync(string key, int daysAgo, string kind = "feedMissing") => scratch.ExecuteAsync("""
        INSERT INTO auth.notification (kind, dedupe_key, path, raised_at) VALUES (@kind, @key, '/imports', now() - make_interval(days => @daysAgo))
        """, new { kind, key, daysAgo });

    [Fact]
    public async Task A_person_is_told_what_their_permissions_cover_of_the_last_30_days_and_since_they_joined()
    {
        await TellAsync("old", 31);
        await TellAsync("before", 10);
        await TellAsync("after", 3);
        await TellAsync("risk", 2, "riskReady");
        var early = await scratch.PersonAsync("early");
        var late = await scratch.PersonAsync("late", daysAgo: 5);

        Assert.Equal(["riskReady", "feedMissing", "feedMissing"], (await ToldAsync(early)).Select(n => n.Kind));
        Assert.Equal(["riskReady", "feedMissing"], (await ToldAsync(late)).Select(n => n.Kind));
        Assert.Equal(["feedMissing"], (await Store().ListAsync(late, ["feedMissing", "importFailed"], Ct)).Select(n => n.Kind));
        Assert.Empty(await Store().ListAsync(late, [], Ct));
    }

    [Fact]
    public async Task Reading_is_each_persons_own()
    {
        await TellAsync("a", 3);
        await TellAsync("b", 2);
        await TellAsync("c", 1, "riskReady");
        var one = await scratch.PersonAsync("one");
        var other = await scratch.PersonAsync("other");
        var ids = (await ToldAsync(one)).Select(n => n.Id).ToArray();

        await Store().MarkReadAsync(one, Everything, [ids[1]], Ct);
        await Store().MarkReadAsync(one, Everything, [ids[1]], Ct);
        Assert.Equal([false, true, false], (await ToldAsync(one)).Select(n => n.Read));
        Assert.Equal([false, false, false], (await ToldAsync(other)).Select(n => n.Read));

        // What a person may not be told is not theirs to mark either.
        await Store().MarkReadAsync(other, ["feedMissing"], [ids[0]], Ct);
        Assert.Equal([false, false, false], (await ToldAsync(other)).Select(n => n.Read));

        await Store().MarkReadAsync(one, Everything, null, Ct);
        Assert.Equal([true, true, true], (await ToldAsync(one)).Select(n => n.Read));
    }

    [Fact]
    public async Task A_kind_turned_off_is_not_told_and_a_choice_out_of_reach_is_kept()
    {
        await TellAsync("a", 3);
        await TellAsync("b", 1, "riskReady");
        var person = await scratch.PersonAsync("chooser");

        await Store().SaveOffAsync(person, Everything, ["riskReady", "backupOverdue"], Ct);
        Assert.Equal(["feedMissing"], (await ToldAsync(person)).Select(n => n.Kind));

        // Without risk.view for a while: turning the rest on must not turn risk on for the day it comes back.
        await Store().SaveOffAsync(person, ["feedMissing", "backupOverdue"], ["feedMissing", "riskReady"], Ct);
        Assert.Equal(["feedMissing", "riskReady"], (await Store().GetOffAsync(person, Ct)).Order());

        await Store().SaveOffAsync(person, Everything, [], Ct);
        Assert.Empty(await Store().GetOffAsync(person, Ct));
        Assert.Equal(2, (await ToldAsync(person)).Count);
    }

    [Fact]
    public async Task One_replica_looks_at_a_time()
    {
        await using (var lead = await Store().TryLeadAsync(Ct))
        {
            Assert.NotNull(lead);
            Assert.Null(await Store().TryLeadAsync(Ct));
        }

        await using var next = await Store().TryLeadAsync(Ct);
        Assert.NotNull(next);
    }
}
