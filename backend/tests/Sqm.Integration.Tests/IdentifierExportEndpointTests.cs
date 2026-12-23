using System.Collections.Frozen;
using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Sqm.Application.Explorer;
using Sqm.Application.IdentifierExports;
using Sqm.Application.Identity;
using Sqm.Application.Planning;
using Sqm.Application.Quality;
using Sqm.Application.Risk;
using Sqm.Contracts.Explorer;
using Sqm.Contracts.Planning;
using Sqm.Domain.Quality;
using Sqm.Domain.Risk;

namespace Sqm.Integration.Tests;

/// <summary>
/// Every file that names somebody follows one rule (ADR-038), whichever page it is made on: that page's permissions, a
/// recorded reason, a second person where one is due, and a download that only the requester gets - made then, and with
/// no more rows than were counted when it was asked for.
/// </summary>
/// <remarks>
/// The real host with the readers and the store stubbed. When a second person is due is decided in the store's SQL,
/// which <see cref="IdentifierExportStoreTests"/> proves against PostgreSQL; here the store says so when a test does.
/// </remarks>
public sealed class IdentifierExportEndpointTests : IClassFixture<WebApplicationFactory<Program>>, IAsyncDisposable
{
    private const string Path = "/api/v1/identifier-exports";
    private const string Purpose = "2G/3G migration campaign, wave 1";
    private const string Number = "9121234567";
    private const string Sim = "432110123456789";
    private const string Iccid = "8998110100023456789"; // Sim's, by the operator's numbering
    private const string Handset = "35085748123456";
    private static readonly string[] Identifiers = [Number, Sim, Iccid, Handset];
    private static readonly DateOnly AsOf = new(2026, 9, 26);
    private static readonly PlanningRunInfo Run = new(1790000000000, 246, "2026-10-10", "2026-10-27T05:00:00Z", true, true, 1);

    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<AuditEntry> _audited = [];
    private readonly List<CheckedExplorerQuery> _ran = [];
    private readonly List<RiskListQuery> _lists = [];
    private readonly Dictionary<long, IdentifierExportRecord> _requests = [];
    private long _userId = 7;
    private string[] _held = [];
    private bool _waits;
    private long? _rows = 3;

    public IdentifierExportEndpointTests(WebApplicationFactory<Program> factory) =>
        _factory = factory.WithWebHostBuilder(host => host.ConfigureTestServices(services =>
        {
            services.AddSingleton(TestStubs.Create<ISessionStore>((method, _) => method.Name switch
            {
                "ResolveAsync" => Task.FromResult<ResolvedSession?>(new ResolvedSession(
                    Guid.NewGuid(),
                    new AuthenticatedUser(_userId, $"user{_userId}", "User", false, _held.ToFrozenSet(StringComparer.Ordinal)),
                    DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(1), DateTimeOffset.UtcNow.AddHours(1))),
                "TouchAsync" => Task.CompletedTask,
                "DeleteExpiredAsync" => Task.FromResult(0),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IAuditLog>((_, args) =>
            {
                _audited.Add((AuditEntry)args[0]!);
                return Task.CompletedTask;
            }));
            services.AddSingleton(TestStubs.Create<IOptionsMonitor<IdentifierExportOptions>>((method, _) => method.Name switch
            {
                "get_CurrentValue" => new IdentifierExportOptions { DailyRows = 10_000, CampaignThreshold = 0, ValidHours = 72 },
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IExplorerEngine>((method, args) => method.Name switch
            {
                "RunAsync" => Task.FromResult(Explore((CheckedExplorerQuery)args[0]!)),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IOptionsMonitor<RiskOptions>>((method, _) => method.Name switch
            {
                "get_CurrentValue" => Thresholds(),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IFeedQualityReader>((method, args) => method.Name == "GetFilesAsync"
                ? Task.FromResult<IReadOnlyList<FileFigures>>([])
                : Task.FromResult<IReadOnlyList<FeedQualityDay>>([])));
            services.AddSingleton(TestStubs.Create<IRiskReader>((method, args) => method.Name switch
            {
                "GetStateAsync" => Task.FromResult(new RiskReadState(
                    true, new RiskPublishedRun(1, AsOf, 1, DateTimeOffset.UtcNow), null, AsOf,
                    Enumerable.Range(0, 60).Select(i => AsOf.AddDays(-i)).ToHashSet(), null)),
                "ListAsync" => Task.FromResult(List((RiskListQuery)args[1]!)),
                "CountAsync" => Task.FromResult<IReadOnlyList<RiskRuleCount>>([]),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IPlanningReader>((method, args) => method.Name switch
            {
                "GetStatusAsync" => Task.FromResult(new PlanningStatusResponse(true, [Run], null, null, null)),
                "CountNumbersAsync" => Task.FromResult(_rows),
                "CanNarrowAsync" => Task.FromResult(true),
                "StreamNumbersAsync" => Stream((Func<PlanningNumberRead, ValueTask>)args[5]!),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IIdentifierExportStore>((method, args) => method.Name switch
            {
                "CreateAsync" => Task.FromResult(Record((NewIdentifierExport)args[0]!, (IdentifierExportOptions)args[1]!)),
                "TakenTodayAsync" => Task.FromResult(_requests.Values.Where(r => r.RequestedBy == (long)args[0]! && !r.NeedsApproval).Sum(r => r.RowCount)),
                "GetAsync" => Task.FromResult(_requests.GetValueOrDefault((long)args[0]!)),
                "ListAsync" => Task.FromResult<IReadOnlyList<IdentifierExportRecord>>(
                    [.. _requests.Values.Where(r => args[0] is null || r.RequestedBy == (long)args[0]!)]),
                "DecideAsync" => Task.FromResult(Decide((long)args[0]!, (long)args[1]!, (bool)args[2]!)),
                "RecordDownloadAsync" => Counted((long)args[0]!),
                _ => throw new NotSupportedException(method.Name),
            }));
        }));

    // ------------------------------------------------------------------ what the stubs answer

    private static RiskOptions Thresholds()
    {
        var options = new RiskOptions();
        options.Thresholds.HighDeviceCount30 = 20;
        return options;
    }

    private ExplorerRows Explore(CheckedExplorerQuery query)
    {
        _ran.Add(query);
        var row = query.Columns.Select(c => (object?)(c.Type switch
        {
            ExplorerFieldType.Msisdn => Number,
            ExplorerFieldType.Imsi => Sim,
            ExplorerFieldType.Imei => Handset,
            ExplorerFieldType.Number => 3L,
            _ => "Galaxy A32",
        })).ToList();
        return new ExplorerRows(
            new ExplorerPlanInfo("Current state, read by number", "KeyRead", 400_000, "Light", 100_000_000, []),
            [.. Enumerable.Repeat(row, (int)Math.Min(query.PageSize, _rows ?? 0))], _rows ?? 0, 12, 400_000);
    }

    private RiskListPage List(RiskListQuery query)
    {
        _lists.Add(query);
        var sim = new RiskEntityMeasures(
            RiskFamily.Sim, Sim, Sim: new RiskSimMeasures(40, 50, 30, 25, 12, 14, 60, 0, 20, 5, new DateOnly(2026, 9, 20), ["35000001", "35000002"]));
        return new RiskListPage([.. Enumerable.Repeat(sim, (int)Math.Min(query.PageSize, _rows ?? 0))], _rows ?? 0, 0, 3, 120);
    }

    private async Task<long> Stream(Func<PlanningNumberRead, ValueTask> onRow)
    {
        for (var i = 0; i < _rows; i++)
        {
            await onRow(new PlanningNumberRead(ulong.Parse(Number, CultureInfo.InvariantCulture), 0, 1, 1, ["Nokia 105"]));
        }

        return _rows ?? 0;
    }

    private IdentifierExportRecord Record(NewIdentifierExport request, IdentifierExportOptions rule)
    {
        var id = _requests.Count + 1;
        return _requests[id] = new IdentifierExportRecord(
            id, request.Definition, request.Identifiers, request.RowCount, request.Reason, request.RequestedBy, $"user{request.RequestedBy}",
            DateTimeOffset.UtcNow, _waits, _waits ? "pending" : "approved", null, null, null, null,
            _waits ? null : DateTimeOffset.UtcNow.AddHours(rule.ValidHours), 0, null);
    }

    private (ExportDecisionOutcome, IdentifierExportRecord?) Decide(long id, long decider, bool approve)
    {
        if (!_requests.TryGetValue(id, out var r) || r.RequestedBy == decider)
        {
            return (r is null ? ExportDecisionOutcome.NotFound : ExportDecisionOutcome.OwnRequest, r);
        }

        return (ExportDecisionOutcome.Decided, _requests[id] = r with
        {
            Status = approve ? "approved" : "rejected", DecidedBy = decider, DecidedByName = $"user{decider}",
            DecidedAt = DateTimeOffset.UtcNow, ExpiresAt = approve ? DateTimeOffset.UtcNow.AddHours(72) : null,
        });
    }

    private Task Counted(long id)
    {
        _requests[id] = _requests[id] with { Downloads = _requests[id].Downloads + 1 };
        return Task.CompletedTask;
    }

    // ------------------------------------------------------------------ asking

    /// <summary>What a person needs to ask for a file of each source, and to see whom it names.</summary>
    private static string[] Needs(string source) => source switch
    {
        "explorer" => [Permissions.ExplorerQuery, Permissions.DataExport, Permissions.LookupSubscriber, Permissions.LookupImsi,
            Permissions.LookupImei, Permissions.IdentifierReveal],
        "risk" => [Permissions.RiskView, Permissions.DataExport, Permissions.LookupImsi, Permissions.IdentifierReveal],
        _ => [Permissions.CampaignExport, Permissions.LookupSubscriber, Permissions.IdentifierReveal],
    };

    private static object Ask(string source, string? purpose = Purpose, string[]? columns = null) => source switch
    {
        "explorer" => new
        {
            source,
            purpose,
            query = new
            {
                dataset = "Bindings",
                where = new
                {
                    logic = "And",
                    children = new[]
                    {
                        new { field = "msisdn", @operator = "Equals", values = new[] { Number } },
                        new { field = "tac", @operator = "Equals", values = new[] { "35085748" } },
                    },
                },
                columns = columns ?? ["msisdn", "imsi", "imei", "model"],
                page = 7,
                pageSize = 25,
            },
        },
        "risk" => new { source, purpose, list = new { rule = "HighDeviceCount30", threshold = 30, page = 3 } },
        _ => new { source, purpose, view = "sunset", @class = "exposed", vendor = "Nokia" },
    };

    private async Task<(HttpStatusCode Status, string Body)> SendAsync(string path, object? body = null, HttpMethod? method = null)
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(method ?? HttpMethod.Post, path);
        if (method != HttpMethod.Get)
        {
            request.Content = JsonContent.Create(body ?? new { });
        }

        request.Headers.Add("Cookie", "sqm_session=user; sqm_csrf=t");
        request.Headers.Add("X-CSRF-Token", "t");

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);
        return (response.StatusCode, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    private static JsonElement Json(string body) => JsonDocument.Parse(body).RootElement.Clone();

    private static string[] Lines(string csv) => csv.Split("\r\n", StringSplitOptions.RemoveEmptyEntries);

    private static void NobodyIsNamed(string text)
    {
        foreach (var identifier in Identifiers)
        {
            Assert.DoesNotContain(identifier, text, StringComparison.Ordinal);
        }
    }

    /// <summary>
    /// Stops the host this test's constructor built, and closes its connections, when the test ends. xUnit
    /// builds the class for every test, and the fixture's factory disposes the hosts derived from it only
    /// when the class ends: kept that long, they filled the development database's connections
    /// (ImportJobRepositoryPoolTests).
    /// </summary>
    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    // ------------------------------------------------------------------ the request

    [Theory]
    [InlineData("explorer", Permissions.ExplorerQuery)]
    [InlineData("explorer", Permissions.DataExport)]
    [InlineData("explorer", Permissions.LookupImsi)]
    [InlineData("risk", Permissions.RiskView)]
    [InlineData("risk", Permissions.DataExport)]
    [InlineData("risk", Permissions.LookupImsi)]
    [InlineData("campaign", Permissions.CampaignExport)]
    [InlineData("campaign", Permissions.LookupSubscriber)]
    public async Task A_file_needs_what_its_page_needs_and_the_refusal_is_audited(string source, string without)
    {
        _held = [.. Needs(source).Where(p => p != without)];

        var (status, _) = await SendAsync(Path, Ask(source));

        Assert.Equal(HttpStatusCode.Forbidden, status);
        Assert.Empty(_requests);
        Assert.Equal(AuditOutcome.Denied, Assert.Single(_audited).Outcome);
    }

    [Theory]
    [InlineData("explorer")]
    [InlineData("risk")]
    [InlineData("campaign")]
    public async Task A_reason_is_required_before_anything_is_counted(string source)
    {
        _held = Needs(source);

        foreach (var purpose in new[] { null, "   too short   ", new string('x', 1001) })
        {
            var (status, body) = await SendAsync(Path, Ask(source, purpose));
            Assert.Equal(HttpStatusCode.BadRequest, status);
            Assert.Contains("purpose", body, StringComparison.Ordinal);
        }

        Assert.Empty(_requests);
        Assert.Empty(_ran);
        Assert.Empty(_lists);
    }

    [Fact]
    public async Task A_source_that_is_none_is_refused()
    {
        _held = [.. Needs("explorer"), .. Needs("risk"), .. Needs("campaign")];

        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(Path, new { source = "lookup", purpose = Purpose })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(Path, new { source = "explorer", purpose = Purpose })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(Path, new { source = "risk", purpose = Purpose })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(Path, new { source = "campaign", purpose = Purpose })).Status);
        Assert.Empty(_requests);
    }

    /// <summary>Its own page exports such a file; a request for it would take an allowance that is for naming people.</summary>
    [Fact]
    public async Task A_file_that_names_nobody_is_not_asked_for()
    {
        _held = Needs("explorer");
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await SendAsync(Path, Ask("explorer", columns: ["tac", "model"]))).Status);

        // Masked, as the page itself shows it.
        _held = [.. Needs("explorer").Where(p => p != Permissions.IdentifierReveal)];
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await SendAsync(Path, Ask("explorer"))).Status);
        _held = [.. Needs("risk").Where(p => p != Permissions.IdentifierReveal)];
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await SendAsync(Path, Ask("risk"))).Status);

        Assert.Empty(_requests);
    }

    [Fact]
    public async Task A_request_is_shown_with_what_it_names_and_never_with_a_value_a_query_looks_for()
    {
        _held = [.. Needs("explorer"), .. Needs("risk"), .. Needs("campaign")];
        _rows = 1_250;

        var (created, explorer) = await SendAsync(Path, Ask("explorer"));
        Assert.Equal(HttpStatusCode.Created, created);
        var subject = Json(explorer).GetProperty("subject");
        Assert.Equal(("explorer", "Bindings"), (subject.GetProperty("source").GetString(), subject.GetProperty("dataset").GetString()));
        Assert.Equal(["Number", "TAC"], subject.GetProperty("conditions").EnumerateArray().Select(c => c.GetString()));
        Assert.Equal(["msisdn", "imsi", "imei"], Json(explorer).GetProperty("identifiers").EnumerateArray().Select(c => c.GetString()));
        Assert.Equal((1_250L, Purpose), (Json(explorer).GetProperty("rowCount").GetInt64(), Json(explorer).GetProperty("purpose").GetString()));

        // Counted by a run of one row, whatever page the request came from.
        Assert.Equal((1, 1), (Assert.Single(_ran).Page, _ran[0].PageSize));

        var risk = Json((await SendAsync(Path, Ask("risk"))).Body);
        Assert.Equal(("risk", "HighDeviceCount30", "risk", "2026-09-26"), (
            risk.GetProperty("subject").GetProperty("source").GetString(), risk.GetProperty("subject").GetProperty("rule").GetString(),
            risk.GetProperty("subject").GetProperty("view").GetString(), risk.GetProperty("subject").GetProperty("asOf").GetString()));
        Assert.Equal("imsi", Assert.Single(risk.GetProperty("identifiers").EnumerateArray()).GetString());

        var campaign = Json((await SendAsync(Path, Ask("campaign"))).Body).GetProperty("subject");
        Assert.Equal(("campaign", "sunset", "exposed", "Nokia", 246, "2026-10-10"), (
            campaign.GetProperty("source").GetString(), campaign.GetProperty("view").GetString(), campaign.GetProperty("class").GetString(),
            campaign.GetProperty("filter").GetProperty("vendor").GetString(), campaign.GetProperty("asOfSequence").GetInt32(),
            campaign.GetProperty("asOfDate").GetString()));

        var audit = JsonSerializer.Serialize(_audited);
        Assert.Equal(3, _audited.Count(a => a is { Action: "identifier.export.request", Outcome: AuditOutcome.Success }));
        Assert.Contains(Purpose, audit, StringComparison.Ordinal);
        NobodyIsNamed(audit + explorer);
    }

    [Theory]
    [InlineData("explorer", 10_000)]
    [InlineData("risk", 10_000)]
    [InlineData("campaign", 1_000_000)]
    public async Task A_request_counts_what_its_file_can_hold(string source, long counted)
    {
        _held = Needs(source);
        _rows = 1_000_000;

        await SendAsync(Path, Ask(source));

        Assert.Equal(counted, Assert.Single(_requests).Value.RowCount);
    }

    [Theory]
    [InlineData("explorer")]
    [InlineData("risk")]
    [InlineData("campaign")]
    public async Task A_file_without_rows_is_refused(string source)
    {
        _held = Needs(source);
        _rows = 0;

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await SendAsync(Path, Ask(source))).Status);
        Assert.Empty(_requests);
    }

    // ------------------------------------------------------------------ the file

    /// <summary>The data moves on between the two: the file is of the day it is made, and stops at what was counted.</summary>
    [Theory]
    [InlineData("explorer", Number)]
    [InlineData("risk", Sim)]
    [InlineData("campaign", Number)]
    public async Task The_file_is_made_when_it_is_downloaded_with_no_more_rows_than_were_counted(string source, string names)
    {
        _held = Needs(source);
        await SendAsync(Path, Ask(source));
        _rows = 8;

        var (status, csv) = await SendAsync($"{Path}/1/download");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(1 + 3, Lines(csv).Length);
        Assert.Contains(names, csv, StringComparison.Ordinal);
        Assert.Equal(1, _requests[1].Downloads);

        var entry = _audited[^1];
        Assert.Equal(("identifier.export.download", AuditOutcome.Success, "1"), (entry.Action, entry.Outcome, entry.TargetId));
        Assert.Equal((3L, 3L), (Convert.ToInt64(entry.Detail!["rows"], CultureInfo.InvariantCulture), entry.Detail["approvedRows"]));
        NobodyIsNamed(JsonSerializer.Serialize(_audited));
    }

    [Fact]
    public async Task A_risk_list_is_read_as_it_was_asked_for()
    {
        _held = Needs("risk");
        await SendAsync(Path, Ask("risk"));
        await SendAsync($"{Path}/1/download");

        Assert.All(_lists, list => Assert.Equal((RiskRule.HighDeviceCount30, 30L, 1), (list.Rule, list.Threshold.Value, list.Page)));
        Assert.Equal([1, 3], _lists.Select(list => list.PageSize));
    }

    /// <summary>
    /// Each IMSI column of a file is followed by the ICCID the operator's numbering derives from it.
    /// </summary>
    /// <remarks>The feed carries no ICCID (2026-10-26); the heading says the column is derived.</remarks>
    [Fact]
    public async Task A_file_carries_each_sims_derived_iccid_beside_its_imsi()
    {
        _held = [.. Needs("explorer"), .. Needs("risk")];
        await SendAsync(Path, Ask("explorer"));
        await SendAsync(Path, Ask("risk"));

        var explorer = Lines((await SendAsync($"{Path}/1/download")).Body);
        Assert.Contains("ICCID (derived from SIM)", explorer[0], StringComparison.Ordinal);
        Assert.Contains($"{Sim},{Iccid},{Handset}", explorer[1], StringComparison.Ordinal);

        var risk = Lines((await SendAsync($"{Path}/2/download")).Body);
        Assert.Contains($"{Sim},{Iccid},RiskSignal,true,40,50", risk[1], StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_campaign_list_whose_run_is_gone_is_refused_rather_than_read_from_another()
    {
        _held = Needs("campaign");
        await SendAsync(Path, Ask("campaign"));

        _rows = null;

        Assert.Equal(HttpStatusCode.Gone, (await SendAsync($"{Path}/1/download")).Status);
        Assert.Equal(0, _requests[1].Downloads);
    }

    // ------------------------------------------------------------------ who decides, who downloads

    [Theory]
    [InlineData("explorer")]
    [InlineData("risk")]
    [InlineData("campaign")]
    public async Task A_second_person_approves_and_only_the_requester_downloads(string source)
    {
        _waits = true;
        _held = [.. Needs(source), Permissions.CampaignApprove];
        var (_, body) = await SendAsync(Path, Ask(source));
        Assert.Equal(("pending", false, false), (
            Json(body).GetProperty("status").GetString(), Json(body).GetProperty("canDownload").GetBoolean(), Json(body).GetProperty("canDecide").GetBoolean()));

        // Not before, and not by themselves.
        Assert.Equal(HttpStatusCode.Conflict, (await SendAsync($"{Path}/1/download")).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync($"{Path}/1/approve", new { note = "fine" })).Status);
        Assert.Equal("pending", _requests[1].Status);

        // Somebody else, who may decide, approves - and cannot take the file.
        _userId = 8;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync($"{Path}/1/approve", new { note = "agreed" })).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync($"{Path}/1/download")).Status);

        _userId = 7;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync($"{Path}/1/download")).Status);
        Assert.Equal(
            ["request Success", "download Denied", "approve Denied", "approve Success", "download Denied", "download Success"],
            _audited.Select(a => $"{a.Action["identifier.export.".Length..]} {a.Outcome}"));
    }

    [Fact]
    public async Task Deciding_needs_campaign_approve()
    {
        _waits = true;
        _held = Needs("explorer");
        await SendAsync(Path, Ask("explorer"));

        _userId = 8;
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync($"{Path}/1/approve", new { note = "fine" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync($"{Path}/1/reject", new { note = "no" })).Status);
        Assert.Equal("pending", _requests[1].Status);
    }

    [Fact]
    public async Task A_file_is_refused_once_its_approval_has_run_out_or_a_permission_is_gone()
    {
        _held = Needs("explorer");
        await SendAsync(Path, Ask("explorer"));

        foreach (var lost in new[] { Permissions.ExplorerQuery, Permissions.DataExport, Permissions.LookupImei })
        {
            _held = [.. Needs("explorer").Where(p => p != lost)];
            Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync($"{Path}/1/download")).Status);
        }

        _held = Needs("explorer");
        _requests[1] = _requests[1] with { ExpiresAt = DateTimeOffset.UtcNow.AddSeconds(-1) };
        Assert.Equal(HttpStatusCode.Gone, (await SendAsync($"{Path}/1/download")).Status);

        Assert.Equal(0, _requests[1].Downloads);
        Assert.Equal(["permission", "permission", "permission", "expired"], _audited.Skip(1).Select(a => a.Detail!["why"]));
    }

    // ------------------------------------------------------------------ the page

    [Fact]
    public async Task One_sees_ones_own_requests_and_whoever_decides_sees_everybodys()
    {
        _held = Needs("explorer");
        await SendAsync(Path, Ask("explorer"));
        _userId = 8;
        _waits = true;
        await SendAsync(Path, Ask("explorer"));

        var own = Json((await SendAsync(Path, method: HttpMethod.Get)).Body);
        Assert.Equal(2, Assert.Single(own.GetProperty("requests").EnumerateArray()).GetProperty("id").GetInt64());
        Assert.Equal((10_000L, 0L), (own.GetProperty("allowance").GetProperty("rows").GetInt64(), own.GetProperty("allowance").GetProperty("taken").GetInt64()));
        Assert.Equal((0L, 72), (own.GetProperty("campaignThreshold").GetInt64(), own.GetProperty("validHours").GetInt32()));

        _userId = 7;
        _held = [.. Needs("explorer"), Permissions.CampaignApprove];
        var all = Json((await SendAsync(Path, method: HttpMethod.Get)).Body);
        Assert.Equal(3, all.GetProperty("allowance").GetProperty("taken").GetInt64());
        Assert.Equal(["1 True False", "2 False True"], all.GetProperty("requests").EnumerateArray().Select(r =>
            $"{r.GetProperty("id").GetInt64()} {r.GetProperty("canDownload").GetBoolean()} {r.GetProperty("canDecide").GetBoolean()}"));

        _held = [Permissions.DashboardView, Permissions.LookupSubscriber];
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(Path, method: HttpMethod.Get)).Status);
    }
}
