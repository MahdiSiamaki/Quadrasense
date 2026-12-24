using Sqm.Application.Planning;

namespace Sqm.Integration.Tests;

/// <summary>
/// A phone's two IMEIs (ADR-037): the planning run learns how far apart each model's are, and the
/// lifecycle counts the two as one phone on a number, over both their stays.
/// </summary>
/// <remarks>
/// <para>
/// Every model, TAC, number and serial here is made up, and looks it: a digit four times.
/// </para>
/// <para>
/// Each case stays its own number of days, so a line of the result names the case it came from.
/// </para>
/// </remarks>
[Collection("clickhouse-scratch")]
public sealed class PlanningImeiPairTests : IAsyncLifetime
{
    private readonly PlanningScratch _scratch = new("itest_pairs_");
    private readonly List<(string Current, string History)> _bindings = [];

    public async ValueTask InitializeAsync() => await _scratch.CreateAsync(async () =>
    {
        await _scratch.QueryAsync($"""
            INSERT INTO {_scratch.Database}.tac_all (version_id, tac, brandName, marketingName, imeiQuantity, deviceType, allocationDate, bandDetails) VALUES
                (1, '35100001', 'Alpha', 'Twin elsewhere', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35777799', 'ALPHA', 'Twin elsewhere', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35200001', 'Beta', 'Two halves', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35300001', 'Gamma', 'Shifted twin', '00', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35300002', 'Gamma', 'Shifted twin', '00', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35400001', 'Delta', 'Next serial', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35500001', 'APPLE', 'iPhone one', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35500002', 'Apple', 'iPhone two', '3', 'Smartphone', '01-Jan-2022', '4G: LTE FDD BAND 3'),
                (1, '35555001', 'Zeta', 'Not learned', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35555101', 'Zeta', 'Not learned', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35700001', 'Eta', 'Stick', '00', 'Modem', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35800001', 'Theta', 'One IMEI', '1', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35900001', 'Kappa', 'Two phones only', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35900002', 'Lambda', 'One phone on three numbers', '2', 'Smartphone', '01-Jan-2021', '4G: LTE FDD BAND 3'),
                (1, '35900003', 'Iota', 'The next phone', '1', 'Smartphone', '01-Jan-2023', '4G: LTE FDD BAND 3')
            """);

        Teach();
        Cases();
        await _scratch.WriteAsync(_bindings);
    });

    /// <summary>The numbers a rule is, or is not, learned from. All are held at the delivery.</summary>
    private void Teach()
    {
        for (var i = 1; i <= 3; i++)
        {
            Held(9120000100 + i, "2026-02-01", $"3510000100010{i}", $"3577779900010{i}");      // the twin TAC is nowhere near
            Held(9120000110 + i, "2026-02-02", $"3520000100011{i}", $"3520000125011{i}");      // one TAC in two halves
            Held(9120000120 + i, "2026-02-03", $"3530000190012{i}", $"3530000277512{i}");      // another TAC, 125,000 serials back
            Held(9120000130 + i, "2026-02-04", $"354000010001{i}1", $"354000010001{i}2");      // the next serial
            Held(9120000140 + i, "2026-02-05", $"354000010002{i}0", $"354000010002{i}2");      // ... where two apart are two phones from one carton
            Held(9120000150 + i, "2026-02-06", $"357000010003{i}0", $"357000010003{i}5");      // a modem, and GSMA does not say how many IMEIs it has
            Held(9120000160 + i, "2026-02-07", $"358000010004{i}0", $"358000010004{i}4");      // GSMA says this phone has one
            Held(9120000180 + i, "2026-02-09", "35900002000600", "35900002070600");            // the same two IMEIs each time: one phone
        }

        for (var i = 1; i <= 2; i++)
        {
            Held(9120000170 + i, "2026-02-08", $"3590000100050{i}", $"3590000103050{i}");      // two phones are no rule
        }
    }

    /// <summary>What the lifecycle must make of the rules. All ended, so that only the lengths tell them apart.</summary>
    private void Cases()
    {
        Stay(9120000201, "35100001500001", "2026-02-01", "2026-03-01");
        Stay(9120000201, "35777799500001", "2026-03-01", "2026-04-11");
        Stay(9120000201, "35900003000001", "2026-04-10", "2026-04-30");

        Stay(9120000202, "35777799500002", "2026-02-03", "2026-02-20");
        Stay(9120000202, "35100001500002", "2026-02-15", "2026-03-20");

        Stay(9120000203, "35400001600001", "2026-02-05", "2026-02-09");
        Stay(9120000203, "35400001600002", "2026-02-09", "2026-02-14");

        Stay(9120000204, "35200001100004", "2026-02-06", "2026-03-06");
        Stay(9120000204, "35200001350004", "2026-03-06", "2026-04-06");

        Stay(9120000205, "35200001100005", "2026-02-07", "2026-02-27");
        Stay(9120000205, "35200001100006", "2026-02-07", "2026-02-27");

        Stay(9120000206, "35300001910006", "2026-02-08", "2026-03-08");
        Stay(9120000206, "35300002785006", "2026-03-08", "2026-03-30");

        Stay(9120000207, "35500001123456", "2026-02-09", "2026-02-19");
        Stay(9120000207, "35500001654321", "2026-02-19", "2026-04-10");

        Stay(9120000208, "35500001111111", "2026-02-10", "2026-03-10");
        Stay(9120000208, "35500002111111", "2026-03-10", "2026-04-20");

        Stay(9120000209, "35500001900000", "2026-02-11", "2026-02-25");
        Stay(9120000209, "35500001100000", "2026-02-25", "2026-03-15");
        Stay(9120000209, "35500001500000", "2026-03-15", "2026-04-26");

        Stay(9120000210, "35555001000001", "2026-02-12", "2026-03-02");
        Stay(9120000210, "35555001000002", "2026-03-02", "2026-04-15");
        Stay(9120000211, "35555001000007", "2026-02-13", "2026-03-03");
        Stay(9120000211, "35555101000007", "2026-03-03", "2026-04-17");

        Stay(9120000212, "35100001700001", "2026-02-14", "2026-03-08");
        Stay(9120000212, "35100001700002", "2026-02-14", "2026-03-08");

        foreach (var serial in new[] { 800001, 800002, 800003 })
        {
            Stay(9120000213, $"35400001{serial}", "2026-02-15", "2026-03-10");
        }

        for (var phone = 0; phone < 21; phone++)
        {
            foreach (var radio in new[] { 0, 1 })
            {
                if (phone < 20) Stay(9120000214, $"35400001{810000 + (10 * phone) + radio}", "2026-02-16", "2026-03-12");
                Stay(9120000215, $"35400001{820000 + (10 * phone) + radio}", "2026-02-16", "2026-03-13");
            }
        }

        Stay(9120000216, "35900003000016", "2026-02-17", "2026-03-01");
        Stay(9120000216, "35900003000016", "2026-03-01", "2026-03-29", sim: 2);

        Stay(9120000217, "35100001500017", "2025-12-27", "2026-02-10", dump: true);
        Stay(9120000217, "35777799500017", "2026-02-10", "2026-03-10");

        Stay(9120000218, "35800001900001", "2026-02-18", "2026-03-05");
        Stay(9120000218, "35800001900002", "2026-03-05", "2026-04-10");

        Stay(9120000219, "35555001999999", "2026-02-19", "2026-03-27");
        Stay(9120000219, "35555002000000", "2026-02-19", "2026-03-27");
    }

    public ValueTask DisposeAsync() => _scratch.DisposeAsync();

    [Theory]
    [InlineData(1)]     // one chunk reads every number
    [InlineData(2)]     // two read a stretch either side of the cut between them
    public async Task A_distance_that_three_phones_of_a_model_show_is_its_rule(int chunks)
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        var run = await _scratch.PlanAsync(new PlanningOptions { Chunks = chunks }, ct);

        // lower TAC | higher TAC | how far apart | phones | whether an IMEI alone says which of the two it is.
        // The cases below are phones too, and add theirs.
        Assert.Equal(
            [
                "35100001|35777799|677798000000|6|1",
                "35200001|35200001|250000|4|1",      // the lower halves are 0 to 249,999 and 500,000 to 749,999
                "35300001|35300002|875000|4|1",
                "35400001|35400001|1|4|2",           // the lower serials are odd
                "35500001|35500001|0|0|0",           // an iPhone: one TAC, and no distance to learn
                "35500002|35500002|0|0|0",
            ],
            await _scratch.LinesAsync(
                "tac, other_tac, toString(distance), toString(phones), toString(side)",
                $"FROM {_scratch.Database}.planning_imei_pair WHERE run_id = {run.RunId} ORDER BY tac, other_tac, distance"));

        Assert.Equal("0", await _scratch.QueryAsync($"SELECT count() FROM {_scratch.Database}.planning_imei_pair_stage"));
    }

    [Fact]
    public async Task A_phones_two_imeis_are_one_phone_over_both_their_stays()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        var ct = TestContext.Current.CancellationToken;

        var options = new PlanningOptions { Chunks = 2 };
        var run = await _scratch.PlanAsync(options, ct);
        foreach (var chunk in new[] { 0, 1 })
        {
            run = await _scratch.Store().BuildPlanningChunkAsync(run, PlanningTable.Lifecycle, chunk, options, ct);
        }

        // cohort | days | outcome (1 replaced, 2 ended, 3 still held, 4 not assessed) | kind | phones
        Assert.Equal(
            [
                "0|0|4|0|1",         // 15: 21 phones on one number
                "0|73|2|0|1",        // 17: one of its IMEIs was in the initial dump, and so was the phone
                "202602|9|2|0|1",    // 03: four days in one slot and five in the other are nine
                "202602|15|1|4|1",   // 18: next to each other, in a model GSMA gives one IMEI: two phones, one after the other
                "202602|20|2|0|2",   // 05: next to each other, in a model whose IMEIs are 250,000 apart: two phones
                "202602|22|2|0|2",   // 12: the same, in a model whose second TAC is elsewhere
                "202602|23|2|0|2",   // 13: three in a row are a phone and one more, never three in a chain
                "202602|24|2|0|20",  // 14: 40 IMEIs are 20 phones, and are assessed
                "202602|28|1|1|1",   // 08: two iPhone TACs are two phones
                "202602|32|1|4|1",   // 09: three IMEIs of one iPhone TAC: the two the number held first, then the next phone
                "202602|36|2|0|2",   // 19: next to each other, the last serial of one TAC and the first of the next: two phones
                "202602|40|2|0|1",   // 16: two SIMs in one phone, one stay
                "202602|45|2|0|1",   // 02: the higher IMEI came first and the lower left last
                "202602|50|2|0|1",   // 06: the twin TAC with the serial moved
                "202602|59|2|0|1",   // 04: the two halves of one TAC
                "202602|60|2|0|1",   // 07: one iPhone TAC, two IMEIs at no particular distance
                "202602|62|2|0|1",   // 10: nothing learned: the next serial
                "202602|63|2|0|1",   // 11: nothing learned: a TAC a hundred higher
                "202602|68|1|1|1",   // 01: the SIM moved to the phone's other slot, then to a new phone
                "202602|81|3|0|6",   // taught by one phone on three numbers: not a rule, so two phones on each
                "202602|82|3|0|4",   // taught by two phones: not a rule
                "202602|83|3|0|6",   // a phone GSMA gives one IMEI
                "202602|84|3|0|6",   // a modem
                "202602|85|3|0|6",   // two serials apart in one carton
                "202602|86|3|0|3",
                "202602|87|3|0|3",
                "202602|88|3|0|3",
                "202602|89|3|0|3",
                "202603|36|2|0|1",   // 18's second
                "202603|41|2|0|1",   // 08's second iPhone
                "202603|42|2|0|1",   // 09's second
                "202604|20|2|0|1",   // 01's new phone
            ],
            await _scratch.LinesAsync(
                "toString(cohort), toString(days), toString(outcome), toString(kind), toString(sum(spells))",
                $"FROM {_scratch.Database}.planning_tenure WHERE run_id = {run.RunId} GROUP BY cohort, days, outcome, kind ORDER BY cohort, days, outcome"));

        Assert.Equal(
            [
                "202603|35500001|35500001|4|1", "202603|35500001|35500002|1|1", "202603|35800001|35800001|4|1",
                "202604|35100001|35900003|1|1",
            ],
            await _scratch.LinesAsync(
                "toString(month), from_tac, to_tac, toString(kind), toString(sum(changes))",
                $"FROM {_scratch.Database}.planning_change WHERE run_id = {run.RunId} GROUP BY month, from_tac, to_tac, kind ORDER BY month, from_tac, to_tac"));
    }

    /// <summary>A number's stay on an IMEI: its first day, and the day it left.</summary>
    private void Stay(long msisdn, string imei, string from, string to, bool dump = false, int sim = 1) =>
        Bind(msisdn, imei, from, to, active: false, dump, sim);

    private void Held(long msisdn, string from, params string[] imeis)
    {
        foreach (var imei in imeis)
        {
            Bind(msisdn, imei, from, from, active: true, dump: false, sim: 1);
        }
    }

    private void Bind(long msisdn, string imei, string from, string to, bool active, bool dump, int sim)
    {
        var imsi = 432110000000000L + (msisdn % 100000) + (sim * 1000000L);
        _bindings.Add(PlanningScratch.Binding(msisdn, imsi, imei, from, to, active, dump));
    }
}
