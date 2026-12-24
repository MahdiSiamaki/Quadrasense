using Sqm.Application.Planning;
using Sqm.Contracts.Planning;

namespace Sqm.Integration.Tests;

/// <summary>
/// The second SIM and the physical phones (analytics migration 040): whether our SIMs are in one slot of a
/// phone or in both, when the other slot's SIM is on another number and another number's chunk; and which
/// brands keep their customers, read from the same run.
/// </summary>
/// <remarks>Every model, TAC, number and serial here is made up, and looks it: a digit four times.</remarks>
[Collection("clickhouse-scratch")]
public sealed class PlanningSlotTests : IAsyncLifetime
{
    private static readonly PlanningOptions Options = new() { Chunks = 2 };

    private readonly PlanningScratch _scratch = new("itest_slots_");
    private readonly List<(string Current, string History)> _bindings = [];

    public async ValueTask InitializeAsync() => await _scratch.CreateAsync(async () =>
    {
        await _scratch.QueryAsync($"""
            INSERT INTO {_scratch.Database}.tac_all (version_id, tac, manufacturer, brandName, marketingName, imeiQuantity, deviceType, allocationDate, bandDetails) VALUES
                (1, '35100001', 'Alpha Mobile', 'Alpha', 'Twin elsewhere', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35777799', 'Alpha Mobile', 'Alpha', 'Twin elsewhere', '2', 'Smartphone', '01-Jan-2022', '4G: LTE FDD BAND 3'),
                (1, '35200001', 'Beta Mobile', 'Beta', 'Lower halves even', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35200002', 'Beta Mobile', 'Beta', 'Lower halves odd', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35400001', 'Delta Mobile', 'Delta', 'Next serial', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35400002', 'Delta Mobile', 'Delta', 'Next serial, either side', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35600001', 'Sigma Mobile', 'Sigma', 'Nearly always the twin TAC', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35600002', 'Sigma Mobile', 'Sigma', 'Nearly always the twin TAC', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35500001', 'Apple Inc', 'Apple', 'iPhone one', '2', 'Smartphone', '01-Jan-2023', '4G: LTE FDD BAND 3'),
                (1, '35555001', 'Zeta Mobile', 'Zeta', 'Two IMEIs, not learned', '2', 'Smartphone', '', '4G: LTE FDD BAND 3'),
                (1, '35555002', 'Zeta Mobile', 'Zeta', 'A phone, nothing stated', '00', 'Mobile Phone/Feature phone', '01-Jan-2009', '2G/3G: GSM 900'),
                (1, '35700001', 'Eta Devices', 'Eta', 'A modem, nothing stated', '00', 'Modem', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35800001', 'Theta Mobile', 'Theta', 'One IMEI', '1', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3')
            """);

        Teach();
        Cases();
        await _scratch.WriteAsync(_bindings);
    });

    public ValueTask DisposeAsync() => _scratch.DisposeAsync();

    /// <summary>What the rules are learned from: numbers that held both IMEIs of a phone, and hold neither now.</summary>
    private void Teach()
    {
        for (var i = 1; i <= 4; i++)
        {
            Ended(100 + i, $"3510000100010{i}", $"3577779900010{i}");
            Ended(110 + i, $"3520000100011{i}", $"3520000125011{i}");       // 250,000 apart, the lower in 0 to 249,999
            Ended(120 + i, $"3520000230012{i}", $"3520000255012{i}");       // the lower in 250,000 to 499,999
            Ended(130 + i, $"354000010001{i}0", $"354000010001{i}1");       // the lower serial is even
            Ended(140 + i, $"354000020001{i}{i % 2}", $"354000020001{i}{(i % 2) + 1}");  // ... or odd, one phone in two
        }

        for (var i = 0; i < 150; i++)
        {
            Ended(200 + i, $"35600001{100000 + (2 * i):D6}", $"35600002{100000 + (2 * i):D6}");
        }

        for (var i = 0; i < 3; i++)
        {
            Ended(180 + i, $"35600001{200000 + (2 * i):D6}", $"35600001{200001 + (2 * i):D6}");
        }
    }

    /// <summary>Each number's class, by the code the run stores: 1 both slots, 2 one slot, 3 not known, 4 one IMEI.</summary>
    private static readonly Dictionary<int, int> Expected = new()
    {
        [401] = 1, [402] = 1,       // two numbers, each on one IMEI of the same phone
        [403] = 2,                  // the phone's other IMEI is not in use here
        [404] = 2,                  // one SIM listed on both: it was moved
        [405] = 2,                  // two SIMs of one number: it was replaced, and the old one never removed
        [432] = 2, [433] = 2,       // two numbers of one SIM: it was given another number, and moved
        [406] = 1, [407] = 1,
        [408] = 2, [409] = 2,       // 250,000 apart too, and two phones: the first is a higher IMEI, the second a lower
        [410] = 1, [411] = 1,       // the same distance in a model whose lower IMEIs are in the other stretches
        [412] = 1, [413] = 1,
        [414] = 2, [415] = 2,       // next to each other, and two phones
        [416] = 3, [417] = 3,       // next to each other in a model that has the lower one on either side
        [418] = 2,                  // ... and nobody on either side
        [419] = 2, [420] = 2,       // next to each other, in a model of which two phones in a hundred are
        [421] = 3,                  // an iPhone: no distance
        [422] = 3, [423] = 3,       // two IMEIs with no rule; a phone GSMA says nothing of
        [424] = 3,                  // a TAC the catalogue lacks
        [425] = 4, [426] = 4,       // a modem GSMA says nothing of; a phone it gives one
        [427] = 2,                  // one IMEI, and one slot of two: the better known goes first
        [428] = 3,                  // one IMEI, and an iPhone
        [429] = 1, [430] = 1,       // an iPhone beside a phone with both slots ours
        [431] = 0,                  // no handset at all
    };

    private void Cases()
    {
        Held(401, 1, "35100001500001"); Held(402, 1, "35777799500001");
        Held(403, 1, "35100001500003");
        Held(404, 1, "35100001500004"); Held(404, 1, "35777799500004");
        Held(405, 1, "35100001500005"); Held(405, 2, "35777799500005");
        Held(432, 1, "35100001500032"); Held(433, 1, "35777799500032", simOf: 432);
        Held(406, 1, "35200001100006"); Held(407, 1, "35200001350006");
        Held(408, 1, "35200001350008"); Held(409, 1, "35200001600008");
        Held(410, 1, "35200002300010"); Held(411, 1, "35200002550010");
        Held(412, 1, "35400001000120"); Held(413, 1, "35400001000121");
        Held(414, 1, "35400001000131"); Held(415, 1, "35400001000132");
        Held(416, 1, "35400002000140"); Held(417, 1, "35400002000141");
        Held(418, 1, "35400002000150");
        Held(419, 1, "35600001000160"); Held(420, 1, "35600001000161");
        Held(421, 1, "35500001000001");
        Held(422, 1, "35555001000001"); Held(423, 1, "35555002000001");
        Held(424, 1, "35999901000001");
        Held(425, 1, "35700001000001"); Held(426, 1, "35800001000001");
        Held(427, 1, "35800001000002"); Held(427, 2, "35100001500027");
        Held(428, 1, "35800001000003"); Held(428, 2, "35500001000003");
        Held(429, 1, "35500001000004"); Held(429, 2, "35100001500029"); Held(430, 1, "35777799500029");
        Held(431, 1, "000000");
    }

    [Fact]
    public async Task A_number_is_classed_by_the_other_slot_of_its_phone_wherever_that_sim_is()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        var run = await _scratch.BuildAsync(Options, ct);

        Assert.Equal(
            Expected.OrderBy(e => e.Key).Select(e => $"{9120000000 + e.Key}|{e.Value}"),
            await _scratch.LinesAsync("toString(msisdn), toString(slot)", $"FROM {_scratch.Database}.planning_number WHERE run_id = {run.RunId} ORDER BY msisdn"));

        // The phones with both IMEIs in use, whoever is on them: 401, 404, 405, 429 and 432 of the first model.
        Assert.Equal(
            ["35100001|35777799|5", "35200001|35200001|1", "35200002|35200002|1", "35400001|35400001|1"],
            await _scratch.LinesAsync(
                "tac, other_tac, toString(phones)", $"FROM {_scratch.Database}.planning_phone_pair WHERE run_id = {run.RunId} ORDER BY tac, other_tac"));
    }

    [Fact]
    public async Task The_page_reads_the_classes_the_phones_and_their_breakdown()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        var run = await _scratch.BuildAsync(Options, ct);
        Assert.Null(await _scratch.Store().TryPublishPlanningAsync(run, ct));
        Assert.Equal("0", await _scratch.QueryAsync(
            $"SELECT (SELECT count() FROM {_scratch.Database}.planning_slot_stage) + (SELECT count() FROM {_scratch.Database}.planning_slot_handset)"));

        // 32 numbers hold a handset, on 37 rows; 404 and 405 have a row on each IMEI.
        var reader = _scratch.Reader();
        var view = (await reader.GetSlotsAsync(run.RunId, PlanningFilter.None, ct))!;
        Assert.True(view.Built);
        Assert.Equal(32, view.TotalNumbers);
        Assert.Equal(["one-slot 13 16", "both-slots 10 11", "single-sim 2 2", "not-known 7 8"], view.Classes.Select(c => $"{c.Class} {c.Numbers} {c.Bindings}"));
        Assert.Equal(["both-slots 10", "not-known 7", "one-slot 13", "single-sim 2"], view.Trend.Select(p => $"{p.Class} {p.Numbers}").Order());

        // 37 IMEIs in use, and eight phones have both of theirs in use.
        Assert.Equal(new PlanningPhones(37, 29), view.Phones);

        // Narrowed to a maker, whose phones have their two IMEIs in two TACs.
        var alpha = (await reader.GetSlotsAsync(run.RunId, new PlanningFilter("Alpha Mobile", null, null), ct))!;
        Assert.Equal(["one-slot 6", "both-slots 4", "single-sim 0", "not-known 0"], alpha.Classes.Select(c => $"{c.Class} {c.Numbers}"));
        Assert.Equal(new PlanningPhones(12, 7), alpha.Phones);

        var bands = new OperatorBandsOptions();
        var byYear = (await reader.GetBreakdownAsync(run.RunId, "slots", "not-known", "year", PlanningFilter.None, 50, bands, ct))!;
        Assert.Equal(
            ["2023 2023 2", "2021 2021 3", "2009 2009 1", "(unknown year) Not stated, or a TAC the catalogue lacks 2"],
            byYear.Rows.Select(r => $"{r.Key} {r.Label} {r.Numbers}"));
        var byVendor = (await reader.GetBreakdownAsync(run.RunId, "slots", "single-sim", "vendor", PlanningFilter.None, 50, bands, ct))!;
        Assert.Equal(["Eta Devices 1", "Theta Mobile 1"], byVendor.Rows.Select(r => $"{r.Label} {r.Numbers}").Order());

        // The list of numbers, whole and narrowed, and what a file of it would hold.
        var both = await reader.ListNumbersAsync(run.RunId, "slots", "both-slots", null, PlanningFilter.None, 1, 50, ct);
        Assert.Equal(Expected.Where(e => e.Value == 1).Select(e => (ulong)(9120000000 + e.Key)).Order(), both!.Value.Rows.Select(r => r.Msisdn));
        var narrowed = await reader.ListNumbersAsync(run.RunId, "slots", "both-slots", null, new PlanningFilter("Beta Mobile", null, null), 1, 50, ct);
        Assert.Equal([9120000406UL, 9120000407UL, 9120000410UL, 9120000411UL], narrowed!.Value.Rows.Select(r => r.Msisdn));
        Assert.Equal(10, await reader.CountNumbersAsync(run.RunId, "slots", "both-slots", null, PlanningFilter.None, ct));

        // Each with its models, on the page and in the file, although a number ready for LTE keeps none on its
        // own row - and a number whose TAC the catalogue lacks is in the file as well.
        Assert.Equal(["Twin elsewhere"], both.Value.Rows[0].Models);
        var page = await reader.ListNumbersAsync(run.RunId, "slots", "not-known", null, PlanningFilter.None, 1, 50, ct);
        var file = new List<string>();
        await reader.StreamNumbersAsync(run.RunId, "slots", "not-known", null, PlanningFilter.None, r => { file.Add(Line(r)); return ValueTask.CompletedTask; }, ct);
        Assert.Equal(page!.Value.Rows.Select(Line), file);
        Assert.Equal(
            ["9120000416 Next serial, either side", "9120000417 Next serial, either side", "9120000421 iPhone one", "9120000422 Two IMEIs, not learned",
                "9120000423 A phone, nothing stated", "9120000424 TAC 35999901", "9120000428 One IMEI + iPhone one"],
            file);
        Assert.True(await reader.CanNarrowAsync(run.RunId, "slots", "both-slots", ct));
        Assert.Equal(0, await reader.CountNumbersAsync(run.RunId, "slots", "exposed", null, PlanningFilter.None, ct));
    }

    private static string Line(PlanningNumberRead read) => $"{read.Msisdn} {string.Join(" + ", read.Models.Order(StringComparer.Ordinal))}";

    [Fact]
    public async Task A_run_from_before_says_that_it_did_not_count_them()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        await _scratch.QueryAsync($"""
            INSERT INTO {_scratch.Database}.planning_run (run_id, as_of_seq, as_of_date, state, chunks, updated_at, method)
            VALUES (7, 1, '2026-05-01', 'published', 2, now64(3), 1)
            """);
        await _scratch.QueryAsync($"INSERT INTO {_scratch.Database}.planning_number (run_id, chunk, msisdn, sunset) VALUES (7, 0, 9120000401, 1)");

        var slots = (await _scratch.Reader().GetSlotsAsync(7, PlanningFilter.None, ct))!;
        Assert.False(slots.Built);
        Assert.Empty(slots.Classes);
        Assert.Null(slots.Phones);
        Assert.False((await _scratch.Reader().GetBrandsAsync(7, null, ct))!.Built);
    }

    [Fact]
    public async Task A_view_is_read_once_until_something_it_is_made_of_changes()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        var run = await _scratch.BuildAsync(Options, ct);
        Assert.Null(await _scratch.Store().TryPublishPlanningAsync(run, ct));

        var reader = _scratch.Reader();
        var slots = await reader.GetSlotsAsync(null, PlanningFilter.None, ct);
        Assert.NotNull(slots);
        Assert.Same(slots, await reader.GetSlotsAsync(run.RunId, PlanningFilter.None, ct));

        // Another filter, another month and another number of moves are other answers.
        var alpha = await reader.GetSlotsAsync(null, new PlanningFilter("Alpha Mobile", null, null), ct);
        Assert.NotSame(slots, alpha);
        Assert.Same(alpha, await reader.GetSlotsAsync(null, new PlanningFilter("Alpha Mobile", null, null), ct));
        var brands = await reader.GetBrandsAsync(null, null, ct);
        Assert.Same(brands, await reader.GetBrandsAsync(null, null, ct));
        Assert.NotSame(brands, await reader.GetBrandsAsync(null, "latest", ct));
        var moves = await reader.GetLifecycleAsync(null, PlanningFilter.None, 5, ct);
        Assert.Same(moves, await reader.GetLifecycleAsync(null, PlanningFilter.None, 5, ct));
        Assert.NotSame(moves, await reader.GetLifecycleAsync(null, PlanningFilter.None, 50, ct));

        foreach (var change in new[]
        {
            $"INSERT INTO {_scratch.Database}.tac_active (singleton, version_id, activated_at) VALUES (1, 1, now64(3) + 60)",
            $"INSERT INTO {_scratch.Database}.tac_vendor_map (raw_manufacturer, vendor_canonical, updated_at) VALUES ('Alpha Mobile', 'Alpha', now64(3))",
            $"INSERT INTO {_scratch.Database}.mart_ready (seq, completed_at, statements) VALUES (1, now64(3), 1)",
            $"INSERT INTO {_scratch.Database}.planning_run (run_id, as_of_seq, as_of_date, state, chunks, updated_at, method) VALUES (7, 1, '2026-05-01', 'published', 2, now64(3) + 60, 1)",
        })
        {
            await _scratch.QueryAsync(change);
            var anew = await reader.GetSlotsAsync(null, PlanningFilter.None, ct);
            Assert.NotSame(slots, anew);
            Assert.Same(anew, await reader.GetSlotsAsync(null, PlanningFilter.None, ct));
            slots = anew;
        }
    }

    [Fact]
    public async Task A_brand_keeps_whoever_takes_another_of_its_models()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        var run = await _scratch.BuildAsync(Options, ct);
        Assert.Null(await _scratch.Store().TryPublishPlanningAsync(run, ct));

        // kind: 1 newer, 2 older, 4 the same model again. The last lines: a TAC the catalogue lacks.
        await _scratch.QueryAsync($"ALTER TABLE {_scratch.Database}.planning_change DELETE WHERE 1 SETTINGS mutations_sync = 1");
        await _scratch.QueryAsync($"""
            INSERT INTO {_scratch.Database}.planning_change (run_id, chunk, month, from_tac, to_tac, kind, changes) VALUES
                ({run.RunId}, 0, 202602, '35200001', '35200002', 1, 40), ({run.RunId}, 0, 202602, '35200001', '35100001', 1, 50),
                ({run.RunId}, 0, 202602, '35200002', '35400001', 2, 10), ({run.RunId}, 0, 202602, '35100001', '35200001', 1, 30),
                ({run.RunId}, 0, 202602, '35200001', '35200001', 4, 7),  ({run.RunId}, 1, 202603, '35200001', '35777799', 1, 20),
                ({run.RunId}, 1, 202603, '35100001', '35777799', 4, 3),  ({run.RunId}, 1, 202604, '35100001', '35400001', 1, 1),
                ({run.RunId}, 1, 202603, '35200001', '35999901', 3, 99), ({run.RunId}, 1, 202603, '35999901', '35200001', 3, 99)
            """);

        static string Row(PlanningBrandRow r) =>
            $"{r.Brand}: {r.Left} left, {r.Stayed} stayed, +{r.Gained} -{r.Lost} = {r.Net}; to {Moves(r.To)}; from {Moves(r.From)}; "
            + string.Join(", ", r.Months.Select(m => $"{m.Month} {m.StayedPercent?.ToString("0.#", System.Globalization.CultureInfo.InvariantCulture) ?? "-"} {m.Net}"));
        static string Moves(IReadOnlyList<PlanningBrandMove> moves) => string.Join(" ", moves.Select(m => $"{m.Brand[..^7]} {m.Changes}"));

        var all = (await _scratch.Reader().GetBrandsAsync(run.RunId, null, ct))!;
        Assert.Equal(["2026-02", "2026-03", "2026-04"], all.Months);
        Assert.Equal((null, 151L, 10L), (all.Month, all.Changes, all.SameModel));
        Assert.Equal(
            [
                "Beta Mobile: 120 left, 40 stayed, +30 -80 = -50; to Alpha 70 Delta 10; from Alpha 30; 2026-02 40 -30, 2026-03 0 -20, 2026-04 - 0",
                "Alpha Mobile: 31 left, 0 stayed, +70 -31 = 39; to Beta 30 Delta 1; from Beta 70; 2026-02 0 20, 2026-03 - 20, 2026-04 0 -1",
            ],
            all.Rows.Select(Row));

        // April is not over for the run: a handset that came on its last day has not stayed its week yet.
        var latest = (await _scratch.Reader().GetBrandsAsync(run.RunId, "latest", ct))!;
        Assert.Equal(("2026-03", 20L, 3L), (latest.Month, latest.Changes, latest.SameModel));
        Assert.Equal(["Beta Mobile 20 0"], latest.Rows.Select(r => $"{r.Brand} {r.Left} {r.Stayed}"));
        Assert.Empty((await _scratch.Reader().GetBrandsAsync(run.RunId, "2025-12", ct))!.Rows);
    }

    [Fact]
    public async Task The_largest_moves_are_counted_by_name_whatever_the_tac()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        var run = await _scratch.BuildAsync(Options, ct);
        Assert.Null(await _scratch.Store().TryPublishPlanningAsync(run, ct));

        // "Twin elsewhere" has two TACs. A TAC the catalogue lacks and a record with no name are both unknown, on
        // either side of a move.
        await _scratch.QueryAsync($"INSERT INTO {_scratch.Database}.tac_all (version_id, tac, manufacturer, marketingName) VALUES (1, '35900001', '', '')");
        await _scratch.QueryAsync($"ALTER TABLE {_scratch.Database}.planning_change DELETE WHERE 1 SETTINGS mutations_sync = 1");
        await _scratch.QueryAsync($"""
            INSERT INTO {_scratch.Database}.planning_change (run_id, chunk, month, from_tac, to_tac, kind, changes) VALUES
                ({run.RunId}, 0, 202602, '35100001', '35200001', 1, 30), ({run.RunId}, 1, 202603, '35777799', '35200001', 2, 12),
                ({run.RunId}, 0, 202602, '35200001', '35777799', 1, 20), ({run.RunId}, 0, 202602, '35200001', '35100001', 1, 5),
                ({run.RunId}, 0, 202602, '35100001', '35777799', 4, 9),  ({run.RunId}, 1, 202603, '35999901', '35200002', 3, 7),
                ({run.RunId}, 0, 202602, '35900001', '35200002', 3, 4),  ({run.RunId}, 1, 202603, '35200002', '', 3, 3),
                ({run.RunId}, 1, 202603, '35400001', '35100001', 1, 2)
            """);

        static IEnumerable<string> Rows(IReadOnlyList<LifecycleMoveRow> rows) => rows.Select(r => $"{r.From} > {r.To}: {r.Changes}, {r.Upgrades} newer");

        var view = (await _scratch.Reader().GetLifecycleAsync(run.RunId, PlanningFilter.None, 5, ct))!;
        Assert.Equal(
            [
                "Twin elsewhere > Lower halves even: 42, 30 newer", "Lower halves even > Twin elsewhere: 25, 25 newer",
                "(unknown TAC) > Lower halves odd: 11, 0 newer", "Twin elsewhere > Twin elsewhere: 9, 0 newer",
                "Lower halves odd > (unknown TAC): 3, 0 newer",
            ],
            Rows(view.ModelMoves));
        Assert.Equal(
            [
                "Alpha Mobile > Beta Mobile: 42, 30 newer", "Beta Mobile > Alpha Mobile: 25, 25 newer",
                "(unknown TAC) > Beta Mobile: 11, 0 newer", "Alpha Mobile > Alpha Mobile: 9, 0 newer",
                "Beta Mobile > (unknown TAC): 3, 0 newer",
            ],
            Rows(view.VendorMoves));
    }

    /// <summary>A number that held these IMEIs for two days. Rules are learned from the numbers near the middle of those in use.</summary>
    private void Ended(int number, params string[] imeis)
    {
        foreach (var imei in imeis)
        {
            _bindings.Add(PlanningScratch.Binding(9120000000 + number, 432110000002000 + number, imei, "2026-02-01", "2026-02-03", active: false));
        }
    }

    private void Held(int number, int sim, string imei, int? simOf = null) =>
        _bindings.Add(PlanningScratch.Binding(9120000000 + number, 432110000000000 + (sim * 1000000) + (simOf ?? number), imei, "2026-02-01", "2026-02-01", active: true));
}
