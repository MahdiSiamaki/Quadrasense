using System.Collections.Frozen;
using System.Text.Json;
using Sqm.Application.Abstractions;
using Sqm.Application.Dashboards;
using Sqm.Application.DataImport;
using Sqm.Application.Devices;
using Sqm.Application.Identity;
using Sqm.Application.Planning;
using Sqm.Application.Quality;
using Sqm.Application.Risk;
using Sqm.Contracts.Dashboard;
using Sqm.Contracts.Dashboards;
using Sqm.Contracts.Planning;
using Sqm.Domain.Quality;
using Sqm.Domain.Risk;

namespace Sqm.Integration.Tests;

/// <summary>
/// The export loader's tables against what each card shows, over stub stores: the parity defects the
/// review confirmed - sort order, the rows a setting hides, readiness, scope, uncalibrated rules.
/// </summary>
public sealed class DashboardWidgetDataLoaderTests
{
    private static readonly WidgetContract Contract = WidgetContract.Load();

    private static readonly AuthenticatedUser Everyone = new(1, "user1", "Person 1", false, Permissions.All);

    private int _simChangeReads;
    private int _planningReads;

    private DashboardWidgetDataLoader Loader(
        IReadOnlyList<DimensionCount>? top = null, IReadOnlyList<DailyChange>? changes = null,
        RiskReadState? risk = null, RiskOptions? riskOptions = null, IReadOnlyList<RiskRuleCount>? counts = null,
        IReadOnlyList<RiskChangeDay>? simDays = null, WorkerHealth? health = null, KpiSummary? kpi = null, object? planning = null)
    {
        var analytics = TestStubs.Create<IDeviceAnalyticsStore>((m, _) => m.Name switch
        {
            "GetTopDimensionAsync" => Task.FromResult(top ?? []),
            "GetDailyChangesAsync" => Task.FromResult(changes ?? []),
            "GetDailyChurnAsync" => Task.FromResult<IReadOnlyList<DailyChurn>>([]),
            "GetKpiSummaryAsync" => Task.FromResult(kpi!),
            _ => throw new NotSupportedException(m.Name),
        });
        var reader = TestStubs.Create<IRiskReader>((m, _) => m.Name switch
        {
            "GetStateAsync" => Task.FromResult(risk ?? new RiskReadState(true, null, null, null, new HashSet<DateOnly>())),
            "DeviceTypesAsync" => Task.FromResult<IReadOnlyList<string>>([]),
            "CountAsync" => Task.FromResult(counts ?? []),
            "SimChangeDaysAsync" => Task.FromResult(Read(simDays ?? [])),
            _ => throw new NotSupportedException(m.Name),
        });
        var feed = TestStubs.Create<IFeedQualityReader>((m, _) => m.Name switch
        {
            "GetDaysAsync" => Task.FromResult<IReadOnlyList<FeedQualityDay>>([]),
            "GetFilesAsync" => Task.FromResult<IReadOnlyList<FileFigures>>([]),
            _ => throw new NotSupportedException(m.Name),
        });

        return new DashboardWidgetDataLoader(
            analytics,
            TestStubs.Create<IImportJobRepository>((m, _) => m.Name switch
            {
                "GetWorkerHealthAsync" => Task.FromResult(health ?? new WorkerHealth(0, 0, 0, 0, null, 0, 0)),
                "GetFreshnessAsync" => Task.FromResult<IReadOnlyList<SourceFreshness>>([]),
                _ => throw new NotSupportedException(m.Name),
            }),
            reader,
            feed,
            TestStubs.Create<IQualityReader>((m, _) => throw new NotSupportedException(m.Name)),
            TestStubs.Create<IModelArrivalReader>((m, _) => throw new NotSupportedException(m.Name)),
            TestStubs.Create<IDeviceImageStore>((m, _) => throw new NotSupportedException(m.Name)),
            TestStubs.Create<IPlanningReader>((m, args) => Planning(m.Name, args!, planning)),
            new FeedQualityOptions(),
            () => riskOptions ?? Calibrated(),
            TimeProvider.System);
    }

    /// <summary>The newest run, unfiltered, is all a card may ask for; what it answers is the one view given, or none.</summary>
    private object Planning(string method, object?[] args, object? answer)
    {
        _planningReads++;
        Assert.Null(args[0]);
        switch (method)
        {
            case "GetSunsetAsync":
                Assert.Equal(PlanningFilter.None, args[1]);
                return Task.FromResult(answer as SunsetResponse);
            case "GetEsimAsync":
                Assert.Equal(PlanningFilter.None, args[1]);
                return Task.FromResult(answer as EsimResponse);
            case "GetSlotsAsync":
                Assert.Equal(PlanningFilter.None, args[1]);
                return Task.FromResult(answer as SlotsResponse);
            case "GetIotAsync":
                Assert.Equal(PlanningFilter.None, args[1]);
                return Task.FromResult(answer as IotResponse);
            case "GetLifecycleAsync":
                Assert.Equal(PlanningFilter.None, args[1]);
                return Task.FromResult(answer as LifecycleResponse);
            case "GetBrandsAsync":
                return Task.FromResult(answer is BrandsResponse b ? b with { Month = (string?)args[1] == "latest" ? "2026-10" : null } : null);
            default:
                throw new NotSupportedException(method);
        }
    }

    private IReadOnlyList<RiskChangeDay> Read(IReadOnlyList<RiskChangeDay> days)
    {
        _simChangeReads++;
        return days;
    }

    private static RiskOptions Calibrated() => new()
    {
        Thresholds = new RiskThresholdOptions
        {
            SharedImeiSims30 = 9, SharedImeiNumbers30 = 9, SharedImeiSimsEver = 40, SharedImeiSimsNotRemoved = 20,
            HighDeviceCount30 = 9, RapidDeviceChange7 = 5, Randomisation20Imeis = 9, Randomisation20Tacs = 3, RepeatedSimChange7 = 3,
        },
    };

    private static RiskReadState Published() => new(
        true, new RiskPublishedRun(1, new DateOnly(2026, 9, 30), 7, DateTimeOffset.UtcNow), null, new DateOnly(2026, 9, 30),
        new HashSet<DateOnly>());

    private static Task<WidgetDataResult> LoadAsync(DashboardWidgetDataLoader loader, string type, string config, DashboardLens? lens = null) =>
        loader.LoadAsync(
            new ValidatedWidget("w_test0001", type, 1, null, null, JsonDocument.Parse(config).RootElement.Clone(), new DashboardLens(), new WidgetLayout(0, 0, 6, 6)),
            Contract.Types[type], lens ?? new DashboardLens(), new WidgetLoadContext(Everyone, new DateOnly(2026, 3, 8), new DateOnly(2026, 10, 12)),
            TestContext.Current.CancellationToken);

    private static readonly PlanningRunInfo Run = new(7, 262, "2026-10-31", "2026-11-01T02:00:00Z", true, true, 2);

    private static PlanningClassRow Class(string key, string label, long numbers, double share) => new(key, label, numbers, numbers, numbers, share);

    /// <summary>What the page that shows the same view gets, as the browser reads it.</summary>
    private static JsonElement View(WidgetDataResult result) => JsonSerializer.SerializeToElement(result.Data).GetProperty("view");

    private static void EveryRowFitsTheHeadings(WidgetTable table) =>
        Assert.All(table.Rows, row => Assert.Equal(table.Headers.Count, row.Count));

    [Fact]
    public async Task A_moment_in_a_CSV_is_ISO_8601_in_UTC_like_the_dates_beside_it()
    {
        var queued = new DateTimeOffset(2026, 10, 3, 17, 35, 0, TimeSpan.FromHours(3.5));
        var loader = Loader(health: new WorkerHealth(1, 0, 0, 0, queued, 1, 0));
        var result = await LoadAsync(loader, "ops.workerHealth", """{"showPendingRebuild":true}""");

        var row = result.Table!.Rows.Single(r => (string)r[0]! == "Oldest queued at");
        Assert.Equal("2026-10-03T14:05:00Z", row[1]);
    }

    [Fact]
    public async Task Top_values_sorted_by_name_come_out_in_the_cards_order()
    {
        var loader = Loader(top: [new("Redmi Note 8", 30, 30), new("iPhone 13", 20, 20), new("Galaxy A54", 10, 10)]);
        var result = await LoadAsync(loader, "device.top", """{"dimension":"marketingName","limit":10,"sort":"name"}""");

        Assert.Equal(["Galaxy A54", "iPhone 13", "Redmi Note 8"], result.Table!.Rows.Select(r => (string)r[0]!));
    }

    [Theory]
    [InlineData("vendorCanonical", "Vendor")]
    [InlineData("marketingName", "Model")]
    [InlineData("deviceType", "Device type")]
    public async Task A_top_lists_first_column_is_headed_as_the_card_heads_it_not_with_its_config_key(string dimension, string heading)
    {
        var loader = Loader(top: [new("Samsung", 30, 30)]);
        var result = await LoadAsync(loader, "device.top", $$$"""{"dimension":"{{{dimension}}}","limit":10}""");

        Assert.Equal(heading, result.Table!.Headers[0]);
    }

    [Fact]
    public async Task Daily_activity_exports_its_ineffective_labels_and_population_exports_the_last_state()
    {
        var loader = Loader(changes:
        [
            new DailyChange(new DateOnly(2026, 3, 5), 10, 4, 6, 105, 0, 2, 1),
            new DailyChange(new DateOnly(2026, 3, 7), 4, 5, -1, 105, 0, 0, 1),
        ]);
        var lens = new DashboardLens(Range: "2026-03-05..2026-03-08");
        var flow = await LoadAsync(loader, "change.daily", """{"series":["added","removed","net","ineffective"]}""", lens);
        Assert.Equal(["2026-03-05", 10L, 4L, 6L, 3L, 2L, 1L], flow.Table!.Rows[0].ToArray());
        EveryRowFitsTheHeadings(flow.Table);

        var stock = await LoadAsync(loader, "population.trend", """{"grain":"month"}""", lens);
        Assert.Equal(["Day", "Estimated active bindings"], stock.Table!.Headers);
        Assert.Equal(["2026-03-07", 105L], Assert.Single(stock.Table.Rows).ToArray());
    }

    [Fact]
    public async Task Period_comparison_writes_only_the_change_the_card_shows_one_cell_per_heading()
    {
        DailyChange Day(int d, long added) => new(new DateOnly(2026, 3, d), added, 0, added, 1000 + added, 0);
        var loader = Loader(changes: [Day(1, 10), Day(2, 20), Day(3, 30), Day(4, 40), Day(5, 50), Day(7, 70), Day(8, 80)]);
        var config = """{"metric":"added","baseline":"previous","baselineFrom":null,"baselineTo":null,"aggregate":"total","change":"absolute"}""";

        var result = await LoadAsync(loader, "change.periodComparison", config, new DashboardLens(Range: "2026-03-05..2026-03-08"));

        var labels = result.Table!.Rows.Select(r => (string)r[0]!).ToList();
        Assert.Equal(["Dashboard range", "Baseline", "Change"], labels);
        Assert.Equal(100.0, result.Table.Rows[2][^1]);
        EveryRowFitsTheHeadings(result.Table);
    }

    [Fact]
    public async Task SIM_change_evidence_waits_for_a_ready_risk_status_as_the_card_does()
    {
        var loader = Loader(risk: new RiskReadState(true, null, null, null, new HashSet<DateOnly>()));
        var result = await LoadAsync(loader, "risk.simChangeEvidence", """{"series":["changes","setAside"],"showFlagged":true}""");

        Assert.Equal("notReady", result.Status);
        Assert.Equal(0, _simChangeReads);
    }

    [Fact]
    public async Task SIM_change_evidence_of_one_series_is_the_visible_rows_with_that_series_only()
    {
        // Inside the last 7 days of the context's data (to 2026-03-08), and one day outside it.
        var loader = Loader(risk: Published(), simDays:
        [
            new(new DateOnly(2026, 2, 20), 90, 9, 4), new(new DateOnly(2026, 3, 7), 100, 10, 5), new(new DateOnly(2026, 3, 8), 120, 12, 6),
        ]);
        var result = await LoadAsync(loader, "risk.simChangeEvidence", """{"series":["changes"],"showFlagged":false}""", new DashboardLens(Range: "last7"));

        Assert.Equal("ok", result.Status);
        Assert.Equal("visible", result.Table!.Scope);
        Assert.Equal(["Day", "Numbers whose SIM changed"], result.Table.Headers);
        Assert.Equal([["2026-03-07", 100L], ["2026-03-08", 120L]], result.Table.Rows.Select(r => r.ToArray()));
        EveryRowFitsTheHeadings(result.Table);
    }

    [Fact]
    public async Task Risk_overview_keeps_every_rule_the_card_lists_an_uncalibrated_one_too()
    {
        var partly = new RiskOptions { Thresholds = new RiskThresholdOptions { SharedImeiSims30 = 9 } };
        var run = Published() with { Before = new RiskPublishedRun(0, new DateOnly(2026, 9, 28), 6, DateTimeOffset.UtcNow) };
        var loader = Loader(risk: run, riskOptions: partly, counts: [new(RiskRule.SharedImeiSims30, Risk: 5, Clean: 3, New: 2, DataQuality: 1)]);
        var result = await LoadAsync(loader, "risk.overview", """{"rules":["SharedImeiSims30","HighDeviceCount30"],"display":"table"}""");

        Assert.Equal("ok", result.Status);
        Assert.Equal(2, result.Table!.Rows.Count);
        Assert.Equal([5L, 2L, "RiskSignal", 3L, 2L, false, 1L, null], result.Table.Rows[0].Skip(1).ToArray());
        Assert.EndsWith(" New: not on the list on 2026-09-28.", result.Table.ScopeNote, StringComparison.Ordinal);
        Assert.Equal("Not calibrated: nothing is judged.", result.Table.Rows[1][^1]);
        EveryRowFitsTheHeadings(result.Table);
    }

    // ------------------------------------------------------------------ planning

    [Fact]
    public async Task Physical_phones_are_a_key_figure_and_empty_until_a_run_has_counted_them()
    {
        var kpi = new KpiSummary(100, 60, 62, 80, 0, 0, 100, 100, 262, new DateOnly(2026, 10, 31));
        const string Config = """{"metrics":["distinctDevices","physicalPhones"]}""";

        var counted = await LoadAsync(Loader(kpi: kpi with { PhysicalPhones = 69, ImeisPerPhone = 1.159 }), "metric.kpiSummary", Config);
        Assert.Equal([["Handsets (estimated)", 80.0], ["Physical phones (estimated)", 69.0]], counted.Table!.Rows.Select(r => r.ToArray()));
        Assert.Contains(counted.Notes, n => n.StartsWith("Physical phones are of the newest planning run", StringComparison.Ordinal));

        // Never a zero: nobody counted them.
        var before = await LoadAsync(Loader(kpi: kpi), "metric.kpiSummary", Config);
        Assert.Equal(["Physical phones (estimated)", null], before.Table!.Rows[1].ToArray());
    }

    [Theory]
    [InlineData("sunset")]
    [InlineData("esim")]
    [InlineData("slots")]
    public async Task A_readiness_card_exports_its_classes_or_when_it_draws_a_line_every_run_of_them(string view)
    {
        IReadOnlyList<PlanningClassRow> classes = [Class("a", "First class", 75, 75), Class("b", "Second class", 25, 25)];
        IReadOnlyList<PlanningTrendPoint> trend =
        [
            new(262, "2026-10-31", "a", 75, 75, 2), new(241, "2026-10-10", "a", 70, 70, 1), new(241, "2026-10-10", "gone", 5, 5, 1),
        ];
        object answer = view switch
        {
            "esim" => new EsimResponse(Run, false, 100, classes, trend, [], []),
            "slots" => new SlotsResponse(Run, false, true, 100, classes, trend, new PlanningPhones(80, 69), []),
            _ => new SunsetResponse(Run, false, 100, classes, [], 0, 0, 0, trend, [], []),
        };
        var loader = Loader(planning: answer);

        var shares = await LoadAsync(loader, "planning.classes", $$"""{"view":"{{view}}","display":"composition"}""");
        Assert.Equal("ok", shares.Status);
        Assert.Equal("2026-10-31", shares.AsOf);
        Assert.Equal(["Class", "Numbers", "Percent of every number"], shares.Table!.Headers);
        Assert.Equal([["First class", 75L, 75.0], ["Second class", 25L, 25.0]], shares.Table.Rows.Select(r => r.ToArray()));
        Assert.Equal(100, View(shares).GetProperty("TotalNumbers").GetInt64());

        var line = await LoadAsync(loader, "planning.classes", $$"""{"view":"{{view}}","display":"chart"}""");
        Assert.Equal(["Delivery", "Class", "Numbers", "Counting method"], line.Table!.Headers);
        Assert.Equal(
            [["2026-10-10", "First class", 70L, 1], ["2026-10-10", "gone", 5L, 1], ["2026-10-31", "First class", 75L, 2]],
            line.Table.Rows.Select(r => r.ToArray()));

        // Two cards of one view are one read.
        Assert.Equal(1, _planningReads);
    }

    [Fact]
    public async Task IoT_devices_are_counted_as_the_card_counts_them_in_each_split()
    {
        // By the SIMs a device carried, the reader's first figure is the devices, and its handsets are empty.
        var view = new IotResponse(
            Run, Class("iot", "IoT / M2M devices", 90, 9) with { Handsets = 80 },
            [new("Modem", "Modem", null, 50, 60, 60), new("Module", "Module", null, 40, 40, 20)],
            [new("2g-only", "GSM (2G) only", null, 90, 90, 80)],
            [new("1 SIM", "1 SIM", null, 60, 60, 0), new("2 SIMs", "2 SIMs", null, 20, 40, 0)],
            Class("none", "Not classified", 0, 0), []);
        var loader = Loader(planning: view);

        var types = await LoadAsync(loader, "planning.iot", """{"split":"deviceType"}""");
        Assert.Equal(["Device type", "Devices (estimated)", "Percent"], types.Table!.Headers);
        Assert.Equal([["Modem", 60L, 75.0], ["Module", 20L, 25.0]], types.Table.Rows.Select(r => r.ToArray()));

        var sims = await LoadAsync(loader, "planning.iot", """{"split":"simRotation"}""");
        Assert.Equal("SIMs carried", sims.Table!.Headers[0]);
        Assert.Equal([["1 SIM", 60L, 75.0], ["2 SIMs", 20L, 25.0]], sims.Table.Rows.Select(r => r.ToArray()));
    }

    [Fact]
    public async Task Handset_changes_export_every_kind_and_only_the_moves_the_card_shows()
    {
        var view = new LifecycleResponse(
            Run, false, true, "2026-01", "2026-10", 100, [new("newer", "To a newer model", 60, 60), new("older", "To an older model", 40, 40)],
            [new("Samsung", "Xiaomi", 9, 5), new("Xiaomi", "Samsung", 8, 4), new("Nokia", "Samsung", 7, 7), new("Apple", "Samsung", 6, 1)],
            [new("Galaxy A12", "Galaxy A13", 3, 3)], [], null, 0, 4012, [], [], []);
        var loader = Loader(planning: view);

        var vendors = await LoadAsync(loader, "planning.lifecycle", """{"by":"vendor","limit":3}""");
        Assert.Equal(
            [
                ["To a newer model", null, null, 60L, 60.0], ["To an older model", null, null, 40L, 40.0],
                ["Every kind", "Samsung", "Xiaomi", 9L, null], ["Every kind", "Xiaomi", "Samsung", 8L, null], ["Every kind", "Nokia", "Samsung", 7L, null],
            ],
            vendors.Table!.Rows.Select(r => r.ToArray()));
        Assert.Equal("topN", vendors.Table.Scope);
        EveryRowFitsTheHeadings(vendors.Table);

        var models = await LoadAsync(loader, "planning.lifecycle", """{"by":"model","limit":3}""");
        Assert.Equal(["Every kind", "Galaxy A12", "Galaxy A13", 3L, null], models.Table!.Rows[^1].ToArray());
    }

    [Fact]
    public async Task Brand_retention_exports_the_period_and_the_brands_the_card_shows()
    {
        PlanningBrandRow Brand(string name, long left, long stayed, long gained) =>
            new(name, left, stayed, gained, left - stayed, gained - (left - stayed), [], [], []);
        var view = new BrandsResponse(Run, true, ["2026-09", "2026-10"], null, 1_000, 50,
            [Brand("Samsung", 400, 170, 200), Brand("Xiaomi", 300, 98, 250), Brand("Nokia", 200, 44, 20), Brand("Apple", 0, 0, 5)]);
        var loader = Loader(planning: view);

        var all = await LoadAsync(loader, "planning.brands", """{"period":"all","limit":3}""");
        Assert.Equal(
            [["Samsung", 400L, 170L, 42.5, 200L, 230L, -30L], ["Xiaomi", 300L, 98L, 32.7, 250L, 202L, 48L], ["Nokia", 200L, 44L, 22.0, 20L, 156L, -136L]],
            all.Table!.Rows.Select(r => r.ToArray()));
        Assert.Equal(("topN", "In all months: 1000 changes of handset with both brands known."), (all.Table.Scope, all.Table.ScopeNote));
        EveryRowFitsTheHeadings(all.Table);

        // A brand nobody left has no share, not a share of zero.
        var month = await LoadAsync(loader, "planning.brands", """{"period":"month","limit":8}""");
        Assert.Null(month.Table!.Rows[3][3]);
        Assert.Equal("full", month.Table.Scope);
        Assert.StartsWith("In 2026-10:", month.Table.ScopeNote, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("planning.classes", """{"view":"sunset","display":"composition"}""")]
    [InlineData("planning.classes", """{"view":"slots","display":"composition"}""")]
    [InlineData("planning.iot", """{"split":"deviceType"}""")]
    [InlineData("planning.lifecycle", """{"by":"vendor","limit":5}""")]
    [InlineData("planning.brands", """{"period":"all","limit":8}""")]
    public async Task Before_the_first_run_a_planning_card_says_so_and_holds_no_figure(string type, string config)
    {
        var result = await LoadAsync(Loader(), type, config);

        Assert.Equal("notReady", result.Status);
        Assert.StartsWith("No planning run is published yet", result.Reason, StringComparison.Ordinal);
        Assert.Null(result.Table);
    }

    [Fact]
    public async Task A_run_from_before_a_measure_is_not_read_as_a_network_with_none_of_it()
    {
        var slots = new SlotsResponse(Run, false, Built: false, 0, [], [], null, []);
        var brands = new BrandsResponse(Run, Built: false, [], null, 0, 0, []);
        var changes = new LifecycleResponse(Run, false, Built: false, null, null, 0, [], [], [], [], null, 0, null, [], [], []);

        foreach (var (answer, type, config) in new (object, string, string)[]
        {
            (slots, "planning.classes", """{"view":"slots","display":"table"}"""),
            (brands, "planning.brands", """{"period":"all","limit":8}"""),
            (changes, "planning.lifecycle", """{"by":"vendor","limit":5}"""),
        })
        {
            var result = await LoadAsync(Loader(planning: answer), type, config);
            Assert.Equal("notReady", result.Status);
            Assert.StartsWith("The newest planning run was built before this was counted", result.Reason, StringComparison.Ordinal);
            Assert.Null(result.Table);
        }
    }
}
