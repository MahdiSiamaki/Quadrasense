using System.Text.Json;
using Microsoft.Extensions.Options;
using Npgsql;
using Sqm.Application.IdentifierExports;
using Sqm.Contracts.Explorer;
using Sqm.Contracts.Risk;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// When a file that names somebody waits for a second person (ADR-038): the day's allowance and the threshold of
/// campaign lists are SQL, so they are proven on PostgreSQL, on a database of its own built from the migrations.
/// </summary>
public sealed class IdentifierExportStoreTests(OperationalScratch scratch) : IClassFixture<OperationalScratch>, IAsyncLifetime
{
    private const string Reason = "2G/3G migration, wave 1";
    private static readonly IdentifierExportOptions Rule = new() { DailyRows = 10_000, CampaignThreshold = 0, ValidHours = 72 };

    private static readonly ExplorerExportDefinition Query = new(
        new ExplorerQueryRequest(
            ExplorerDataset.Bindings,
            Where: new ExplorerFilter(ExplorerLogic.And,
            [
                new ExplorerFilter(Field: "msisdn", Operator: ExplorerOperator.Equals, Values: ["9121234567"]),
                new ExplorerFilter(Field: "tac", Operator: ExplorerOperator.In, Values: ["35085748", "35446411"], Not: true),
            ]),
            Columns: ["msisdn", "model"], Sort: [new ExplorerSort("msisdn", Descending: true)]),
        ["Number", "TAC"]);

    private static readonly RiskExportDefinition Risk = new(
        new RiskListRequest("HighDeviceCount30", "risk", Threshold: 30, DeviceTypes: ["Modem"], Level: "RiskSignal", NewOnly: true), "2026-09-26");

    private static readonly CampaignListDefinition Campaign = new(
        "sunset", "exposed", null, "Nokia", null, null, 1790000000000, 246, "2026-10-10");

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        scratch.SkipWithoutDatabase();
        await scratch.EmptyAsync();
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private PostgresIdentifierExportStore Store() => new(scratch.DataSource, Options.Create(new PostgresOptions()));

    private Task<IdentifierExportRecord> AskAsync(long person, long rows, ExportDefinition? definition = null, IdentifierExportOptions? rule = null) =>
        Store().CreateAsync(new NewIdentifierExport(definition ?? Query, ["msisdn"], rows, Reason, person), rule ?? Rule, Ct);

    // ======================================================================= the allowance

    [Fact]
    public async Task Within_the_days_allowance_a_file_is_approved_at_once_and_over_it_a_second_person_decides()
    {
        var person = await scratch.PersonAsync("analyst");

        var first = await AskAsync(person, 4_000);
        Assert.Equal(("approved", false), (first.Status, first.NeedsApproval));
        Assert.InRange(first.ExpiresAt!.Value - DateTimeOffset.UtcNow, TimeSpan.FromHours(71.9), TimeSpan.FromHours(72.1));

        // Exactly what is left is still within it; one row more is not.
        Assert.Equal("approved", (await AskAsync(person, 6_000, Risk)).Status);
        var over = await AskAsync(person, 1);
        Assert.Equal(("pending", true, null), (over.Status, over.NeedsApproval, over.ExpiresAt));
        Assert.Equal(10_000, await Store().TakenTodayAsync(person, Ct));

        // One file larger than the whole allowance waits on a day nothing was taken; and it is each person's own.
        var other = await scratch.PersonAsync("colleague");
        Assert.Equal("pending", (await AskAsync(other, 10_001)).Status);
        Assert.Equal("approved", (await AskAsync(other, 10_000)).Status);
    }

    [Fact]
    public async Task What_a_second_person_answers_for_takes_nothing_and_a_withdrawn_file_gives_nothing_back()
    {
        var (person, approver) = (await scratch.PersonAsync("analyst"), await scratch.PersonAsync("approver"));

        var large = await AskAsync(person, 10_001);
        await Store().DecideAsync(large.Id, approver, approve: true, "agreed", DateTimeOffset.UtcNow.AddHours(72), Ct);
        await Store().RecordDownloadAsync(large.Id, Ct);
        Assert.Equal(0, await Store().TakenTodayAsync(person, Ct));

        var own = await AskAsync(person, 9_000);
        Assert.True(await Store().WithdrawAsync(own.Id, person, Ct));
        Assert.Equal(9_000, await Store().TakenTodayAsync(person, Ct));
    }

    [Fact]
    public async Task The_allowance_starts_again_at_midnight_in_Tehran()
    {
        var person = await scratch.PersonAsync("analyst");
        var file = await AskAsync(person, 10_000);

        const string midnight = "date_trunc('day', now() AT TIME ZONE 'Asia/Tehran') AT TIME ZONE 'Asia/Tehran'";
        await scratch.ExecuteAsync($"UPDATE campaign.export_request SET requested_at = {midnight} WHERE id = @id", new { id = file.Id });
        Assert.Equal(10_000, await Store().TakenTodayAsync(person, Ct));

        await scratch.ExecuteAsync($"UPDATE campaign.export_request SET requested_at = {midnight} - interval '1 second' WHERE id = @id", new { id = file.Id });
        Assert.Equal(0, await Store().TakenTodayAsync(person, Ct));
        Assert.Equal("approved", (await AskAsync(person, 10_000)).Status);
    }

    /// <summary>Twelve files at the same moment, each more than half of what is allowed: only one fits.</summary>
    [Fact]
    public async Task Requests_of_one_moment_cannot_each_take_what_is_left()
    {
        var person = await scratch.PersonAsync("analyst");

        var asked = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ => AskAsync(person, 6_000)));

        Assert.Equal(1, asked.Count(r => r.Status == "approved"));
        Assert.Equal(6_000, await Store().TakenTodayAsync(person, Ct));
    }

    // ======================================================================= campaign lists

    [Fact]
    public async Task A_campaign_list_waits_whatever_its_size_unless_a_threshold_is_set()
    {
        var person = await scratch.PersonAsync("campaigns");
        Assert.Equal("pending", (await AskAsync(person, 1, Campaign)).Status);

        var rule = new IdentifierExportOptions { DailyRows = 10_000, CampaignThreshold = 5_000 };
        Assert.Equal("pending", (await AskAsync(person, 5_001, Campaign, rule)).Status);
        Assert.Equal("approved", (await AskAsync(person, 5_000, Campaign, rule)).Status);

        // Below the threshold it is a file like any other, and the allowance still counts it.
        Assert.Equal("approved", (await AskAsync(person, 5_000, Campaign, rule)).Status);
        Assert.Equal("pending", (await AskAsync(person, 1, Campaign, rule)).Status);
    }

    // ======================================================================= the decision

    [Fact]
    public async Task A_second_person_decides_once_and_the_requester_never()
    {
        var (person, approver) = (await scratch.PersonAsync("analyst"), await scratch.PersonAsync("approver"));
        var store = Store();
        var request = await AskAsync(person, 1_250, Campaign);

        var own = await store.DecideAsync(request.Id, person, approve: true, "mine", DateTimeOffset.UtcNow.AddHours(72), Ct);
        Assert.Equal(ExportDecisionOutcome.OwnRequest, own.Outcome);

        var decided = await store.DecideAsync(request.Id, approver, approve: true, "agreed", DateTimeOffset.UtcNow.AddHours(72), Ct);
        Assert.Equal(ExportDecisionOutcome.Decided, decided.Outcome);
        Assert.Equal(("approved", approver, "approver", "agreed"),
            (decided.Request!.Status, decided.Request.DecidedBy, decided.Request.DecidedByName, decided.Request.DecisionNote));
        Assert.NotNull(decided.Request.ExpiresAt);

        var again = await store.DecideAsync(request.Id, approver, approve: false, "changed my mind", null, Ct);
        Assert.Equal(ExportDecisionOutcome.NotPending, again.Outcome);
        Assert.Equal("approved", (await store.GetAsync(request.Id, Ct))!.Status);
        Assert.Equal(ExportDecisionOutcome.NotFound, (await store.DecideAsync(0, approver, approve: true, null, null, Ct)).Outcome);
    }

    [Fact]
    public async Task The_table_refuses_what_the_application_should_have()
    {
        var person = await scratch.PersonAsync("analyst");
        var request = await AskAsync(person, 1_250, Campaign);

        foreach (var wrong in new[]
        {
            "status = 'approved', decided_by = requested_by, decided_at = now()",    // a requester's own decision
            "status = 'approved'",                                                   // approved by nobody
            "source = 'lookup'",
            "identifiers = '{}'",
            "identifiers = '{msisdn,name}'",
        })
        {
            var refused = await Assert.ThrowsAsync<PostgresException>(() =>
                scratch.ExecuteAsync($"UPDATE campaign.export_request SET {wrong} WHERE id = @id", new { id = request.Id }));
            Assert.Equal("23514", refused.SqlState);
        }
    }

    // ======================================================================= the record

    [Fact]
    public async Task What_a_file_is_made_from_reads_back_as_it_was_asked_for()
    {
        var person = await scratch.PersonAsync("analyst");

        foreach (var definition in new ExportDefinition[] { Query, Risk, Campaign })
        {
            var read = (await Store().GetAsync((await AskAsync(person, 5, definition)).Id, Ct))!.Definition;
            Assert.IsType(definition.GetType(), read);
            Assert.Equal(JsonSerializer.Serialize(definition, definition.GetType()), JsonSerializer.Serialize(read, read.GetType()));
        }

        // A query may be as long as a saved one: a thousand numbers looked for.
        var numbers = Enumerable.Range(0, 1000).Select(i => $"912{i:D4}000").ToList();
        var large = Query with { Query = Query.Query with { Where = new ExplorerFilter(Field: "msisdn", Operator: ExplorerOperator.In, Values: numbers) } };
        var kept = (ExplorerExportDefinition)(await AskAsync(person, 5, large)).Definition;
        Assert.Equal(numbers, kept.Query.Where!.Values);
    }

    /// <summary>A version from before this one names neither column: its requests are campaign lists of numbers.</summary>
    [Fact]
    public async Task A_request_of_before_reads_as_a_campaign_list_of_numbers()
    {
        var person = await scratch.PersonAsync("campaigns");
        var id = await scratch.ScalarAsync<long>("""
            INSERT INTO campaign.export_request (definition, row_count, reason, requested_by, needs_approval, status)
            VALUES ('{"view":"esim","class":"capable","reason":null,"vendor":null,"model":null,"deviceType":null,"runId":1790000000000,"asOfSequence":246,"asOfDate":"2026-10-10"}',
                    40, 'A small pilot of forty', @person, true, 'pending') RETURNING id
            """, new { person });

        var read = (await Store().GetAsync(id, Ct))!;
        Assert.Equal(new CampaignListDefinition("esim", "capable", null, null, null, null, 1790000000000, 246, "2026-10-10"), read.Definition);
        Assert.Equal(["msisdn"], read.Identifiers);
    }

    [Fact]
    public async Task The_list_is_newest_first_and_never_without_a_request_that_waits()
    {
        var (person, other) = (await scratch.PersonAsync("analyst"), await scratch.PersonAsync("colleague"));
        var waiting = await AskAsync(person, 1, Campaign);
        var small = new List<long>();
        for (var i = 0; i < 4; i++)
        {
            small.Add((await AskAsync(i == 3 ? other : person, 10)).Id);
        }

        await scratch.ExecuteAsync("UPDATE campaign.export_request SET requested_at = now() - make_interval(mins => (100 - id)::int)");

        Assert.Equal([small[3], small[2], small[1], small[0], waiting.Id], (await Store().ListAsync(null, 200, Ct)).Select(r => r.Id));
        Assert.Equal([small[3], small[2], waiting.Id], (await Store().ListAsync(null, 3, Ct)).Select(r => r.Id));
        Assert.Equal([small[2], small[1], small[0], waiting.Id], (await Store().ListAsync(person, 200, Ct)).Select(r => r.Id));
    }
}
