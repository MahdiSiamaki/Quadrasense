using System.Collections.Frozen;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Application.Quality;
using Sqm.Application.Risk;
using Sqm.Domain.Quality;
using Sqm.Domain.Risk;

namespace Sqm.Integration.Tests;

/// <summary>
/// Risk lists follow the identifier rules - risk.view, the unit's own lookup permission, masking
/// without reveal, an audit without identifiers - judge every row with the rule set in force, and
/// refuse to judge at all before a threshold is calibrated.
/// </summary>
/// <remarks>The real host with the reader stubbed; the reader's SQL is proven against ClickHouse elsewhere.</remarks>
public sealed class RiskEndpointTests : IClassFixture<WebApplicationFactory<Program>>, IAsyncDisposable
{
    private const string Sim = "432110123456789";
    private static readonly DateOnly AsOf = new(2026, 9, 26);

    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<AuditEntry> _audited = [];
    private readonly List<RiskListQuery> _lists = [];
    private string[] _held = [Permissions.RiskView, Permissions.LookupImsi, Permissions.LookupImei, Permissions.LookupSubscriber];
    private long? _threshold = 20;
    private long? _imeiThreshold;
    private List<RiskEntityMeasures> _linked = [];
    private DateOnly? _flagged;
    private long _setAside;
    private long? _reference;
    private RiskRuleCount _count = new(RiskRule.HighDeviceCount30, Risk: 12, Clean: 9, New: 4, DataQuality: 340);
    private RiskPublishedRun? _before;

    public RiskEndpointTests(WebApplicationFactory<Program> factory) =>
        _factory = factory.WithWebHostBuilder(host => host.ConfigureTestServices(services =>
        {
            services.AddSingleton(TestStubs.Create<ISessionStore>((method, _) => method.Name switch
            {
                "ResolveAsync" => Task.FromResult<ResolvedSession?>(new ResolvedSession(
                    Guid.NewGuid(),
                    new AuthenticatedUser(7, "analyst", "Analyst", false, _held.ToFrozenSet(StringComparer.Ordinal)),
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
            services.AddSingleton(TestStubs.Create<IOptionsMonitor<RiskOptions>>((method, _) => method.Name switch
            {
                "get_CurrentValue" => Options(),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IFeedQualityReader>((method, args) => method.Name == "GetFilesAsync"
                ? Task.FromResult<IReadOnlyList<FileFigures>>([])
                : Task.FromResult<IReadOnlyList<FeedQualityDay>>(Days((DateOnly?)args[0], (DateOnly?)args[1]))));
            services.AddSingleton(TestStubs.Create<IRiskReader>((method, args) => method.Name switch
            {
                "GetStateAsync" => Task.FromResult(new RiskReadState(
                    true, new RiskPublishedRun(1, AsOf, 1, DateTimeOffset.UtcNow), null, AsOf,
                    Enumerable.Range(0, 60).Select(i => AsOf.AddDays(-i)).ToHashSet(), _before)),
                "ListAsync" => List((RiskListQuery)args[1]!),
                "CountAsync" => Counts((RiskPublishedRun?)args[1], (IReadOnlyDictionary<RiskRule, RiskThreshold>)args[2]!),
                "GetEntityAsync" => Task.FromResult<RiskEntityMeasures?>(Measures()),
                "GetLinkedAsync" => Task.FromResult<IReadOnlyList<RiskEntityMeasures>>(_linked),
                "DeviceTypesAsync" => Task.FromResult<IReadOnlyList<string>>(["Modem", "Smartphone"]),
                "DistributionAsync" => Task.FromResult<IReadOnlyList<RiskBucket>>(
                    [.. ((IReadOnlyList<long>)args[2]!).Select((e, i) => new RiskBucket(e, null, i, null))]),
                "DeviceTypesOfListAsync" => Task.FromResult<IReadOnlyList<(string, long)>>([("Modem", 7), ("Smartphone", 5)]),
                "SimChangeDaysAsync" => Task.FromResult<IReadOnlyList<RiskChangeDay>>(
                    [new RiskChangeDay(AsOf.AddDays(-1), 100, 60, 0), new RiskChangeDay(AsOf, 90, 0, 0)]),
                _ => throw new NotSupportedException(method.Name),
            }));
        }));

    private RiskOptions Options()
    {
        var options = new RiskOptions();
        options.Thresholds.HighDeviceCount30 = _threshold;
        options.Thresholds.SharedImeiSims30 = _imeiThreshold;
        options.References.HighDeviceCount30 = _reference;
        return options;
    }

    /// <summary>Counted at the configured thresholds and against the run before, whatever a list was asked for with.</summary>
    private Task<IReadOnlyList<RiskRuleCount>> Counts(RiskPublishedRun? before, IReadOnlyDictionary<RiskRule, RiskThreshold> thresholds)
    {
        Assert.Equal(_before, before);
        Assert.Equal(_threshold, thresholds.GetValueOrDefault(RiskRule.HighDeviceCount30)?.Value ?? _threshold);
        return Task.FromResult<IReadOnlyList<RiskRuleCount>>([.. thresholds.Keys.Select(rule => _count with { Rule = rule })]);
    }

    /// <summary>A million rows a day; on the flagged day, one in twenty is the shifted shape.</summary>
    private List<FeedQualityDay> Days(DateOnly? from, DateOnly? to)
    {
        var days = new List<FeedQualityDay>();
        for (var d = from ?? new DateOnly(2026, 1, 26); d <= (to ?? AsOf); d = d.AddDays(1))
        {
            days.Add(new FeedQualityDay(d, 1_000_000, 500_000, 10, 10, 100, d == _flagged ? 50_000 : 10, 10, 20, 1));
        }

        return days;
    }

    private RiskEntityMeasures Measures() => new(
        RiskFamily.Sim, Sim,
        Sim: new RiskSimMeasures(40, 50, 30, 25, 12, 14, 60, _setAside, 20, 5, new DateOnly(2026, 9, 20), ["35000001", "35000002"]));

    private Task<RiskListPage> List(RiskListQuery query)
    {
        _lists.Add(query);
        var entity = RiskRules.Spec(query.Rule).Family == RiskFamily.Imei ? Handset() : Measures();
        return Task.FromResult(new RiskListPage([entity with { IsNew = query.Before is not null }], 1, query.Before is null ? 0 : 1, 3, 120));
    }

    private async Task<(HttpStatusCode Status, JsonElement Body, string Raw)> SendAsync(HttpMethod method, string path, object? body = null)
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(method, path);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        request.Headers.Add("Cookie", "sqm_session=analyst; sqm_csrf=t");
        request.Headers.Add("X-CSRF-Token", "t");

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);
        var text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        var json = text.StartsWith('{') ? JsonDocument.Parse(text).RootElement.Clone() : default;
        return (response.StatusCode, json, text);
    }

    private Task<(HttpStatusCode Status, JsonElement Body, string Raw)> ListAsync(object body) =>
        SendAsync(HttpMethod.Post, "/api/v1/risk/list", body);

    /// <summary>
    /// Stops the host this test's constructor built, and closes its connections, when the test ends. xUnit
    /// builds the class for every test, and the fixture's factory disposes the hosts derived from it only
    /// when the class ends: kept that long, they filled the development database's connections
    /// (ImportJobRepositoryPoolTests).
    /// </summary>
    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    [Fact]
    public async Task A_row_over_its_threshold_is_a_potential_risk_signal_with_the_servers_reason()
    {
        _held = [.. _held, Permissions.IdentifierReveal];

        var (status, body, _) = await ListAsync(new { rule = "HighDeviceCount30" });

        Assert.Equal(HttpStatusCode.OK, status);
        var row = body.GetProperty("rows")[0];
        Assert.Equal((Sim, "RiskSignal", true), (row.GetProperty("key").GetString(), row.GetProperty("level").GetString(), row.GetProperty("drillable").GetBoolean()));

        var reason = row.GetProperty("reasons")[0];
        Assert.Equal("HighDeviceCount30", reason.GetProperty("rule").GetString());
        Assert.StartsWith(
            "Potential risk signal: this SIM (IMSI) was added to 40 different IMEIs in the 30 days to 2026-09-26 (30 of 30 days have data) (threshold: more than 20; rules ",
            reason.GetProperty("text").GetString(), StringComparison.Ordinal);
        Assert.Equal(40, row.GetProperty("values").GetProperty("imeis30").GetInt64());
        Assert.Equal(new RiskThreshold(20), Assert.Single(_lists).Threshold);
    }

    /// <summary>The cap is on the entry (ADR-014): the same flagged day, with and without evidence set aside.</summary>
    [Theory]
    [InlineData(0, "RiskSignal")]
    [InlineData(10, "Anomaly")]
    public async Task An_entry_is_judged_by_its_own_evidence_also_in_a_window_with_flagged_days(long setAside, string level)
    {
        _flagged = new DateOnly(2026, 9, 20);
        _setAside = setAside;

        var (_, body, _) = await ListAsync(new { rule = "HighDeviceCount30" });

        var row = body.GetProperty("rows")[0];
        var reason = row.GetProperty("reasons")[0];
        Assert.Equal(level, row.GetProperty("level").GetString());
        Assert.Equal((level, setAside > 0), (reason.GetProperty("level").GetString(), reason.GetProperty("capped").GetBoolean()));
        if (setAside > 0)
        {
            Assert.Equal((10L, 60L), (reason.GetProperty("setAside").GetInt64(), reason.GetProperty("additions").GetInt64()));
            Assert.EndsWith(" 10 of its 60 additions were set aside as feed defects.", reason.GetProperty("text").GetString(), StringComparison.Ordinal);
        }

        var (_, state, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/status");
        var rule = state.GetProperty("rules").EnumerateArray().Single(r => r.GetProperty("rule").GetString() == "HighDeviceCount30");
        Assert.Equal(["2026-09-20"], rule.GetProperty("flaggedDays").EnumerateArray().Select(d => d.GetString()));
    }

    [Theory]
    [InlineData(12, false)]    // exactly a fifth longer than 10
    [InlineData(13, true)]
    public async Task A_list_more_than_a_fifth_longer_than_in_the_reference_month_is_held_as_a_whole(long listed, bool held)
    {
        _reference = 10;
        _count = _count with { Risk = listed };

        var (_, body, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/overview");
        var rule = body.GetProperty("rules")[0];
        Assert.Equal((held, held ? 0L : 9L, held ? 13L : 3L, 10L),
            (rule.GetProperty("capped").GetBoolean(), rule.GetProperty("signals").GetInt64(), rule.GetProperty("anomalies").GetInt64(), rule.GetProperty("reference").GetInt64()));
        Assert.Equal(held ? "Anomaly" : "RiskSignal", rule.GetProperty("level").GetString());

        // The list itself, also when it is asked for with a threshold of its own, and the entity's page.
        var level = held ? "Anomaly" : "RiskSignal";
        var (_, list, _) = await ListAsync(new { rule = "HighDeviceCount30" });
        Assert.Equal(level, list.GetProperty("rows")[0].GetProperty("level").GetString());
        var (_, other, _) = await ListAsync(new { rule = "HighDeviceCount30", threshold = 30 });
        Assert.Equal(level, other.GetProperty("rows")[0].GetProperty("level").GetString());
        var (_, entity, _) = await SendAsync(HttpMethod.Post, "/api/v1/risk/entity", new { identifier = Sim });
        Assert.Equal(level, entity.GetProperty("level").GetString());
        Assert.Equal(held, entity.GetProperty("reasons")[0].GetProperty("text").GetString()!
            .EndsWith("this list holds 13 entries against 10 in the clean reference month, so it is held as a whole.", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("HighDeviceCount30", null, 12, RiskEvidenceFilter.Any)]
    [InlineData("HighDeviceCount30", "RiskSignal", 12, RiskEvidenceFilter.Clean)]
    [InlineData("HighDeviceCount30", "Anomaly", 12, RiskEvidenceFilter.Mixed)]
    [InlineData("HighDeviceCount30", "RiskSignal", 13, RiskEvidenceFilter.None)]    // held as a whole
    [InlineData("HighDeviceCount30", "Anomaly", 13, RiskEvidenceFilter.Any)]
    [InlineData("SharedImeiSimsEver", "RiskSignal", 12, RiskEvidenceFilter.None)]   // all-time, so an anomaly at most
    [InlineData("SharedImeiSimsEver", "Anomaly", 12, RiskEvidenceFilter.Any)]
    public async Task A_level_is_asked_of_the_reader_as_the_evidence_it_follows_from(string rule, string? level, long listed, RiskEvidenceFilter evidence)
    {
        _reference = 10;
        _count = _count with { Risk = listed };

        var (status, _, _) = await ListAsync(new { rule, level, threshold = 30 });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(evidence, Assert.Single(_lists).Evidence);
        Assert.Equal(level, _audited[^1].Detail!["level"]);
    }

    /// <summary>
    /// A handset on an all-time list that is also over the 30-day limit: the list shows what its own rule says, so
    /// that its rows, its filter and the overview's count agree, and names the other rule after it.
    /// </summary>
    [Fact]
    public async Task A_list_shows_the_level_of_its_own_rule_and_that_rules_reason_first()
    {
        _imeiThreshold = 20;

        var (_, body, _) = await ListAsync(new { rule = "SharedImeiSimsEver", threshold = 30 });

        var row = body.GetProperty("rows")[0];
        Assert.Equal("Anomaly", row.GetProperty("level").GetString());
        Assert.Equal(["SharedImeiSimsEver:Anomaly", "SharedImeiSims30:RiskSignal", "SharedImeiNumbers30:Observation", "SharedImeiSimsNotRemoved:Observation"],
            row.GetProperty("reasons").EnumerateArray().Select(r => $"{r.GetProperty("rule").GetString()}:{r.GetProperty("level").GetString()}"));
    }

    [Fact]
    public async Task New_entries_are_told_from_the_last_run_of_an_earlier_day()
    {
        // Nothing to compare with: nothing is called new, and new entries alone cannot be asked for.
        var (_, alone, _) = await ListAsync(new { rule = "HighDeviceCount30" });
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (alone.GetProperty("comparedWith").ValueKind, alone.GetProperty("newEntries").ValueKind));
        var (_, before, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/overview");
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (before.GetProperty("comparedWith").ValueKind, before.GetProperty("rules")[0].GetProperty("newEntries").ValueKind));
        var (refused, problem, _) = await ListAsync(new { rule = "HighDeviceCount30", newOnly = true });
        Assert.Equal((HttpStatusCode.UnprocessableEntity, "Nothing to compare with"), (refused, problem.GetProperty("title").GetString()));

        _before = new RiskPublishedRun(0, AsOf.AddDays(-2), 1, DateTimeOffset.UtcNow);
        var (_, body, _) = await ListAsync(new { rule = "HighDeviceCount30", newOnly = true });
        Assert.Equal(("2026-09-24", 1L), (body.GetProperty("comparedWith").GetString(), body.GetProperty("newEntries").GetInt64()));
        Assert.True(body.GetProperty("rows")[0].GetProperty("isNew").GetBoolean());
        Assert.Equal((_before, true), (_lists[^1].Before, _lists[^1].NewOnly));
        Assert.Equal((true, 1L), (_audited[^1].Detail!["newOnly"], _audited[^1].Detail!["new"]));

        var (_, overview, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/overview");
        Assert.Equal(("2026-09-24", 4L), (overview.GetProperty("comparedWith").GetString(), overview.GetProperty("rules")[0].GetProperty("newEntries").GetInt64()));
    }

    [Theory]
    [InlineData("risk", "Observation", false, "level")]
    [InlineData("dataQuality", "Anomaly", false, "view")]
    [InlineData("dataQuality", null, true, "view")]
    public async Task An_unknown_level_and_one_asked_of_the_data_quality_view_are_refused(string view, string? level, bool newOnly, string field)
    {
        _before = new RiskPublishedRun(0, AsOf.AddDays(-2), 1, DateTimeOffset.UtcNow);

        var (status, body, _) = await ListAsync(new { rule = "HighDeviceCount30", view, level, newOnly });

        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.True(body.GetProperty("errors").TryGetProperty(field, out _));
        Assert.Empty(_lists);
    }

    [Fact]
    public async Task Without_reveal_keys_are_masked_and_the_audit_names_nobody()
    {
        var (status, body, raw) = await ListAsync(new { rule = "HighDeviceCount30" });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.True(body.GetProperty("masked").GetBoolean());
        Assert.DoesNotContain(Sim, raw, StringComparison.Ordinal);
        Assert.False(body.GetProperty("rows")[0].GetProperty("drillable").GetBoolean());

        var entry = Assert.Single(_audited);
        Assert.Equal(("risk.list", AuditOutcome.Success, "risk"), (entry.Action, entry.Outcome, entry.TargetType));
        Assert.Equal(("HighDeviceCount30", 20L, true), (entry.Detail!["rule"], entry.Detail["threshold"], entry.Detail["masked"]));
        Assert.DoesNotContain(Sim, JsonSerializer.Serialize(entry), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_list_needs_the_lookup_permission_of_its_unit_and_a_refusal_is_audited()
    {
        _held = [Permissions.RiskView, Permissions.LookupImei];

        var (status, _, _) = await ListAsync(new { rule = "HighDeviceCount30" });

        Assert.Equal(HttpStatusCode.Forbidden, status);
        Assert.Empty(_lists);
        var entry = Assert.Single(_audited);
        Assert.Equal(("risk.list", AuditOutcome.Denied), (entry.Action, entry.Outcome));
    }

    [Fact]
    public async Task Without_risk_view_nothing_is_served()
    {
        _held = [Permissions.LookupImsi, Permissions.IdentifierReveal];

        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/risk/status")).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await ListAsync(new { rule = "HighDeviceCount30" })).Status);
        Assert.Empty(_lists);
    }

    [Fact]
    public async Task Risk_status_carries_the_readiness_reason_and_its_original_diagnostics()
    {
        _threshold = null;
        var (_, waiting, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/status");
        Assert.Equal("risk.notCalibrated", waiting.GetProperty("notReadyCode").GetString());
        Assert.StartsWith("Risk thresholds are not calibrated yet.", waiting.GetProperty("notReady").GetString(), StringComparison.Ordinal);

        _threshold = -2;
        var (_, invalid, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/status");
        Assert.Equal("risk.invalidSettings", invalid.GetProperty("notReadyCode").GetString());
        var problem = Assert.Single(invalid.GetProperty("settingsProblems").EnumerateArray()).GetString();
        Assert.Equal("The Risk settings are invalid: " + problem, invalid.GetProperty("notReady").GetString());
    }

    [Fact]
    public async Task Nothing_is_judged_before_a_threshold_is_calibrated()
    {
        _threshold = null;

        var (status, body, _) = await ListAsync(new { rule = "HighDeviceCount30", threshold = 30 });
        Assert.Equal(HttpStatusCode.ServiceUnavailable, status);
        Assert.Contains("not calibrated", body.GetProperty("detail").GetString(), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await SendAsync(HttpMethod.Get, "/api/v1/risk/overview")).Status);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await SendAsync(HttpMethod.Post, "/api/v1/risk/entity", new { identifier = Sim })).Status);
        Assert.Empty(_lists);

        var (ok, state, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/status");
        Assert.Equal(HttpStatusCode.OK, ok);
        Assert.Equal((false, false), (state.GetProperty("ready").GetBoolean(), state.GetProperty("calibrated").GetBoolean()));
    }

    [Theory]
    [InlineData(4, HttpStatusCode.UnprocessableEntity)]   // lists 5 and up; 5 is below the floor of 6
    [InlineData(5, HttpStatusCode.OK)]
    public async Task An_override_is_applied_only_from_the_storage_floor_up(long threshold, HttpStatusCode expected)
    {
        var (status, body, _) = await ListAsync(new { rule = "HighDeviceCount30", threshold });

        Assert.Equal(expected, status);
        if (expected == HttpStatusCode.OK)
        {
            Assert.True(body.GetProperty("overridden").GetBoolean());
            Assert.Equal(threshold, Assert.Single(_lists).Threshold.Value);
            Assert.Equal((threshold, true), (_audited[^1].Detail!["threshold"], _audited[^1].Detail!["overridden"]));
        }
        else
        {
            Assert.Empty(_lists);
        }
    }

    [Fact]
    public async Task An_all_time_count_has_no_data_quality_view()
    {
        var (status, body, _) = await ListAsync(new { rule = "SharedImeiSimsEver", view = "dataQuality", threshold = 30 });

        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.True(body.GetProperty("errors").TryGetProperty("view", out _));
    }

    [Fact]
    public async Task An_entity_is_read_by_POST_only_and_judged_like_a_row()
    {
        Assert.Equal(HttpStatusCode.MethodNotAllowed, (await SendAsync(HttpMethod.Get, "/api/v1/risk/entity?identifier=" + Sim)).Status);

        var (status, body, _) = await SendAsync(HttpMethod.Post, "/api/v1/risk/entity", new { identifier = Sim });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(("imsi", "RiskSignal", true), (body.GetProperty("kind").GetString(), body.GetProperty("level").GetString(), body.GetProperty("stored").GetBoolean()));
        var entry = Assert.Single(_audited);
        Assert.Equal(("risk.entity", "imsi"), (entry.Action, entry.Detail!["kind"]));
        Assert.DoesNotContain(Sim, JsonSerializer.Serialize(entry), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Risk_signals_in_two_families_among_bound_entities_are_a_suspected_pattern_counted_not_named()
    {
        const string Imei = "35000001000001";
        _held = [.. _held, Permissions.IdentifierReveal];
        _linked =
        [
            new RiskEntityMeasures(RiskFamily.Imei, Imei, ImeiWindow: new RiskImeiWindowMeasures(40, 40, 3, 40, 50, 0, 10, 4, AsOf)),
            new RiskEntityMeasures(RiskFamily.Imei, "35000001000002", ImeiWindow: new RiskImeiWindowMeasures(8, 8, 1, 8, 8, 0, 3, 2, AsOf)),
        ];

        // Without a threshold for IMEIs, the handset is not judged: one family, no pattern.
        var (_, alone, _) = await SendAsync(HttpMethod.Post, "/api/v1/risk/entity", new { identifier = Sim });
        Assert.Equal("RiskSignal", alone.GetProperty("pattern").GetString());

        _imeiThreshold = 20;
        var (status, body, raw) = await SendAsync(HttpMethod.Post, "/api/v1/risk/entity", new { identifier = Sim });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(("RiskSignal", "SuspiciousPattern"), (body.GetProperty("level").GetString(), body.GetProperty("pattern").GetString()));
        var linked = Assert.Single(body.GetProperty("linked").EnumerateArray());
        Assert.Equal(("Imei", 2, 1), (linked.GetProperty("family").GetString(), linked.GetProperty("stored").GetInt32(), linked.GetProperty("riskSignals").GetInt32()));
        Assert.DoesNotContain(Imei, raw, StringComparison.Ordinal);
        Assert.Equal("SuspiciousPattern", _audited[^1].Detail!["pattern"]);
    }

    [Fact]
    public async Task A_list_is_narrowed_to_known_device_types_only_and_the_audit_says_which()
    {
        var (status, _, _) = await ListAsync(new { rule = "HighDeviceCount30", deviceTypes = new[] { "Modem" } });
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(["Modem"], Assert.Single(_lists).DeviceTypes!);
        Assert.Equal("Modem", _audited[^1].Detail!["deviceTypes"]);

        var (unknown, body, _) = await ListAsync(new { rule = "HighDeviceCount30", deviceTypes = new[] { "Modem'; DROP TABLE x" } });
        Assert.Equal(HttpStatusCode.BadRequest, unknown);
        Assert.True(body.GetProperty("errors").TryGetProperty("deviceTypes", out _));
        Assert.Single(_lists);

        var (_, state, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/status");
        Assert.Equal(["Modem", "Smartphone"], state.GetProperty("deviceTypes").EnumerateArray().Select(e => e.GetString()));
    }

    [Fact]
    public async Task The_analyses_name_nobody_and_place_the_threshold()
    {
        _flagged = AsOf;

        var (status, distribution, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/distribution?rule=HighDeviceCount30");
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal((20L, 6), (distribution.GetProperty("threshold").GetInt64(), distribution.GetProperty("floor").GetInt32()));
        Assert.Equal(6, distribution.GetProperty("buckets")[0].GetProperty("from").GetInt64());

        var (_, types, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/device-types?rule=HighDeviceCount30");
        Assert.Equal("most frequent TAC in 20 days", types.GetProperty("basis").GetString());
        Assert.Equal("Modem", types.GetProperty("rows")[0].GetProperty("deviceType").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(HttpMethod.Get, "/api/v1/risk/device-types?rule=RepeatedSimChange7")).Status);

        var (_, daily, _) = await SendAsync(HttpMethod.Get, "/api/v1/risk/daily");
        var last = daily.GetProperty("days")[1];
        Assert.Equal(("2026-09-26", 90L, "ShiftedImei"), (last.GetProperty("date").GetString(), last.GetProperty("changes").GetInt64(), last.GetProperty("flagged")[0].GetString()));
        Assert.Equal(60, daily.GetProperty("days")[0].GetProperty("setAside").GetInt64());

        _held = [Permissions.LookupImsi];
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/risk/daily")).Status);
    }

    [Fact]
    public async Task A_list_of_numbers_has_no_device_type()
    {
        var (status, body, _) = await ListAsync(new { rule = "RepeatedSimChange7", threshold = 2, deviceTypes = new[] { "Modem" } });

        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.True(body.GetProperty("errors").TryGetProperty("deviceTypes", out _));
        Assert.Empty(_lists);
    }

    private static RiskEntityMeasures Handset() => new(
        RiskFamily.Imei, "35000001000003", ImeiWindow: new RiskImeiWindowMeasures(40, 45, 3, 39, 50, 0, 17, 8, AsOf),
        ImeiLifetime: new RiskImeiLifetimeMeasures(90, 88, 95, 12, 2), DeviceType: "Modem");

    [Fact]
    public async Task Only_a_list_page_adds_days_with_adds_peaks_and_the_device_type()
    {
        _imeiThreshold = 20;
        var (status, page, _) = await ListAsync(new { rule = "SharedImeiSims30" });
        Assert.Equal(HttpStatusCode.OK, status);
        var values = page.GetProperty("rows")[0].GetProperty("values");
        Assert.Equal(17, values.GetProperty("addDays30").GetInt32());
        Assert.Equal(8, values.GetProperty("maxSimsOneDay30").GetInt32());
        Assert.Equal("2026-09-26", values.GetProperty("maxDay30").GetString());
        Assert.Equal("Modem", values.GetProperty("deviceType").GetString());
        CheckColumns(page, values);

        var (_, sims, _) = await ListAsync(new { rule = "HighDeviceCount30" });
        var sim = sims.GetProperty("rows")[0].GetProperty("values");
        Assert.Equal(20, sim.GetProperty("addDays30").GetInt32());
        Assert.Equal(14, sim.GetProperty("imeis7Raw").GetInt32());
        CheckColumns(sims, sim);

        static void CheckColumns(JsonElement page, JsonElement values) =>
            Assert.Equal(values.EnumerateObject().Select(p => p.Name),
                page.GetProperty("columns").EnumerateArray().Select(c => c.GetProperty("name").GetString()));
    }

    [Fact]
    public async Task Exports_keep_the_original_headings_in_order()
    {
        _held = [.. _held, Permissions.DataExport];
        _imeiThreshold = 20;
        var (ok, _, csv) = await SendAsync(HttpMethod.Post, "/api/v1/risk/export", new { rule = "SharedImeiSims30" });
        Assert.Equal(HttpStatusCode.OK, ok);
        Assert.Equal(
            """imei,Level,Assessable,TAC,Brand,Model,"SIMs added, 30 days","SIMs added, 30 days, before screens","Numbers added, 30 days","SIMs added, 7 days",Adds set aside as feed defects,SIMs ever,Numbers ever,SIMs not yet removed by the feed,SIMs known only from the initial dump,Reasons,As of,Rules""",
            csv.Split('\r')[0].TrimStart('\uFEFF'));

        var (simStatus, _, sims) = await SendAsync(HttpMethod.Post, "/api/v1/risk/export", new { rule = "HighDeviceCount30" });
        Assert.Equal(HttpStatusCode.OK, simStatus);
        Assert.Equal(
            """imsi,ICCID (derived from IMSI),Level,Assessable,"IMEIs added, 30 days","IMEIs added, 30 days, before screens","IMEIs added, 7 days","IMEIs added, 20 days","TACs, 20 days","Adds, 30 days",Adds set aside as feed defects,Most IMEIs in one day,On,"Top TACs, 20 days",Reasons,As of,Rules""",
            sims.Split('\r')[0].TrimStart('\uFEFF'));
    }

    /// <summary>A list that names somebody is asked for with a reason (ADR-038, <see cref="IdentifierExportEndpointTests"/>).</summary>
    [Fact]
    public async Task Export_needs_data_export_and_names_nobody()
    {
        var (status, _, _) = await SendAsync(HttpMethod.Post, "/api/v1/risk/export", new { rule = "HighDeviceCount30" });
        Assert.Equal(HttpStatusCode.Forbidden, status);

        _held = [.. _held, Permissions.DataExport];
        var (ok, _, csv) = await SendAsync(HttpMethod.Post, "/api/v1/risk/export", new { rule = "HighDeviceCount30" });
        Assert.Equal(HttpStatusCode.OK, ok);
        // A list of SIMs carries each one's ICCID, derived from its IMSI, right after it - masked as the IMSI is.
        Assert.Contains("43211******6789,899811*********6789,RiskSignal,true,40,50", csv, StringComparison.Ordinal);
        Assert.Equal(RiskEndpointsMaxReachable, _lists[^1].PageSize);

        _held = [.. _held, Permissions.IdentifierReveal];
        var (refused, body, _) = await SendAsync(HttpMethod.Post, "/api/v1/risk/export", new { rule = "HighDeviceCount30" });
        Assert.Equal(HttpStatusCode.Forbidden, refused);
        Assert.Contains("a reason is asked for first", body.GetProperty("detail").GetString(), StringComparison.Ordinal);
        Assert.Single(_lists);
        Assert.Equal((Permissions.DataExport, AuditOutcome.Denied), (_audited[^1].Action, _audited[^1].Outcome));
    }

    private const int RiskEndpointsMaxReachable = 10_000;
}
