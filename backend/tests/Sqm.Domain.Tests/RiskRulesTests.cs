using Sqm.Domain.Quality;
using Sqm.Domain.Risk;

namespace Sqm.Domain.Tests;

/// <summary>
/// A level is decided in one place, from measures, flagged feed days and the rule set - and the
/// system never names fraud.
/// </summary>
public sealed class RiskRulesTests
{
    private static readonly DateOnly Through = new(2026, 9, 26);

    private static RiskWindow Window(int days, int withData = -1) =>
        new(Through.AddDays(-(days - 1)), Through, withData < 0 ? days : withData);

    private static RiskSettings Settings(double maxDefectShare = 0.5) => new(
        new Dictionary<RiskRule, RiskThreshold>
        {
            [RiskRule.SharedImeiSims30] = new(50),
            [RiskRule.SharedImeiSimsEver] = new(100),
            [RiskRule.SharedImeiSimsNotRemoved] = new(20),
            [RiskRule.HighDeviceCount30] = new(50),
            [RiskRule.RapidDeviceChange7] = new(10),
            [RiskRule.Randomisation20] = new(200, Tacs: 20),
            [RiskRule.RepeatedSimChange7] = new(2),
        },
        maxDefectShare,
        "3f2a9c01");

    private static RiskEvidence Sim(params RiskMeasure[] measures) => new(RiskFamily.Sim, measures);

    /// <summary>The same rule set with one list held as a whole.</summary>
    private static RiskSettings Holding(RiskRule rule, long listed, long reference) =>
        Settings() with { Held = new Dictionary<RiskRule, RiskHold> { [rule] = new(listed, reference) } };

    private static RiskAssessment Assess(RiskEvidence evidence, params FlaggedDay[] flagged) =>
        RiskRules.Assess(evidence, Settings(), flagged);

    [Fact]
    public void A_count_at_or_below_its_threshold_is_an_observation()
    {
        var at = Assess(Sim(new RiskMeasure(RiskRule.HighDeviceCount30, 50, Window(30))));

        Assert.Equal(RiskLevel.Observation, at.Level);
        Assert.Equal("This SIM (IMSI) was added to 50 different IMEIs in the 30 days to 2026-09-26 "
            + "(30 of 30 days have data) (threshold: more than 50; rules 3f2a9c01).", at.Reasons[0].Text);
    }

    [Fact]
    public void A_clean_windowed_crossing_is_a_risk_signal_and_says_so_with_its_evidence()
    {
        var result = Assess(Sim(new RiskMeasure(RiskRule.HighDeviceCount30, 61, Window(30, withData: 29))));

        Assert.Equal(RiskLevel.RiskSignal, result.Level);
        Assert.True(result.Assessable);
        Assert.Equal("Potential risk signal: this SIM (IMSI) was added to 61 different IMEIs in the 30 days to "
            + "2026-09-26 (29 of 30 days have data) (threshold: more than 50; rules 3f2a9c01).", result.Reasons[0].Text);
        Assert.DoesNotContain("fraud", result.Reasons[0].Text, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Every window since 28 July overlaps days flagged for SIMs with several numbers. An entity none of whose
    /// evidence was set aside is judged by it all the same (ADR-014, "The cap").
    /// </summary>
    [Fact]
    public void Flagged_days_do_not_hold_back_an_entity_whose_own_evidence_is_clean()
    {
        var result = Assess(
            new RiskEvidence(RiskFamily.Sim, [new RiskMeasure(RiskRule.HighDeviceCount30, 61, Window(30))], AddsInWindow: 70),
            new FlaggedDay(new DateOnly(2026, 9, 20), FeedQualityCheck.MultiNumberSim),
            new FlaggedDay(new DateOnly(2026, 9, 22), FeedQualityCheck.ShiftedImei));

        Assert.Equal(RiskLevel.RiskSignal, result.Level);
        Assert.Equal((false, null, null), (result.Reasons[0].Capped, result.Reasons[0].SetAside, result.Reasons[0].Additions));
    }

    [Theory]
    [InlineData(RiskFamily.Sim, RiskRule.HighDeviceCount30, 1, "1 of its 70 additions was set aside as a feed defect.")]
    [InlineData(RiskFamily.Sim, RiskRule.HighDeviceCount30, 9, "9 of its 70 additions were set aside as feed defects.")]
    [InlineData(RiskFamily.Number, RiskRule.RepeatedSimChange7, 2, "2 of its 70 SIM changes were set aside as feed defects.")]
    public void Any_evidence_set_aside_keeps_an_entity_at_anomaly_and_the_reason_says_how_much(
        RiskFamily family, RiskRule rule, long setAside, string says)
    {
        var result = RiskRules.Assess(
            new RiskEvidence(family, [new RiskMeasure(rule, 61, Window(30))], AddsInWindow: 70, AddsSetAside: setAside), Settings(), []);

        var reason = result.Reasons[0];
        Assert.Equal((RiskLevel.Anomaly, true), (result.Level, result.Assessable));
        Assert.Equal((true, setAside, 70L), (reason.Capped, reason.SetAside, reason.Additions));
        Assert.EndsWith("rules 3f2a9c01). " + says, reason.Text, StringComparison.Ordinal);
    }

    /// <summary>More than a fifth longer than in the clean month, which only a windowed rule was measured in.</summary>
    [Theory]
    [InlineData(RiskRule.RepeatedSimChange7, 103, 49L, true)]    // 31 October 2026
    [InlineData(RiskRule.RepeatedSimChange7, 58, 49L, false)]
    [InlineData(RiskRule.RepeatedSimChange7, 59, 49L, true)]
    [InlineData(RiskRule.SharedImeiSims30, 600, 500L, false)]    // exactly a fifth
    [InlineData(RiskRule.SharedImeiSims30, 601, 500L, true)]
    [InlineData(RiskRule.HighDeviceCount30, 5_000, null, false)]
    [InlineData(RiskRule.SharedImeiSimsEver, 5_000, 500L, false)]
    public void A_list_much_longer_than_in_the_reference_month_is_held(RiskRule rule, long listed, long? reference, bool held) =>
        Assert.Equal(held ? new RiskHold(listed, reference!.Value) : null, RiskRules.Held(rule, listed, reference));

    [Fact]
    public void A_held_list_keeps_clean_entries_at_anomaly_and_names_the_flagged_days_that_can_explain_it()
    {
        var evidence = Sim(new RiskMeasure(RiskRule.HighDeviceCount30, 61, Window(30)), new RiskMeasure(RiskRule.RapidDeviceChange7, 12, Window(7)));
        var result = RiskRules.Assess(evidence, Holding(RiskRule.HighDeviceCount30, 700, 493),
        [
            new FlaggedDay(new DateOnly(2026, 9, 20), FeedQualityCheck.MultiNumberSim),
            new FlaggedDay(new DateOnly(2026, 9, 22), FeedQualityCheck.ShiftedImei),
            new FlaggedDay(new DateOnly(2026, 8, 1), FeedQualityCheck.MultiNumberSim),   // before the 30 days
            new FlaggedDay(new DateOnly(2026, 9, 25), FeedQualityCheck.UnknownDevice),   // cannot inflate this count
        ]);

        // Only the held rule: the other one still speaks for the entity.
        Assert.Equal((RiskLevel.RiskSignal, RiskRule.RapidDeviceChange7), (result.Level, result.Reasons[0].Rule));
        var held = result.Reasons.Single(r => r.Rule == RiskRule.HighDeviceCount30);
        Assert.Equal((RiskLevel.Anomaly, true), (held.Level, held.Capped));
        Assert.EndsWith("Shown as an anomaly: 2 of the window's days are flagged by the feed-quality monitor (shifted IMEIs, "
            + "SIMs with several numbers; 2026-09-20 to 2026-09-22), so the count may carry feed defects.", held.Text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_held_list_with_no_flagged_day_says_its_two_lengths()
    {
        var result = RiskRules.Assess(
            new RiskEvidence(RiskFamily.Number, [new RiskMeasure(RiskRule.RepeatedSimChange7, 3, Window(7))]),
            Holding(RiskRule.RepeatedSimChange7, 1_103, 49),
            [new FlaggedDay(new DateOnly(2026, 9, 24), FeedQualityCheck.ShiftedImei)]);   // cannot inflate SIM changes

        Assert.Equal(RiskLevel.Anomaly, result.Level);
        Assert.EndsWith("Shown as an anomaly: this list holds 1,103 entries against 49 in the clean reference month, so it is "
            + "held as a whole.", result.Reasons[0].Text, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(RiskRule.SharedImeiSimsEver, 33_101)]
    [InlineData(RiskRule.SharedImeiSimsNotRemoved, 655)]
    public void An_all_time_count_never_goes_above_anomaly_however_large(RiskRule rule, long value)
    {
        var result = RiskRules.Assess(
            new RiskEvidence(RiskFamily.Imei, [new RiskMeasure(rule, value, Window: null)]), Settings(), []);

        Assert.Equal(RiskLevel.Anomaly, result.Level);
        Assert.Contains("this is an anomaly, not a risk signal", result.Reasons[0].Text, StringComparison.Ordinal);
    }

    [Fact]
    public void Randomisation_needs_both_the_imeis_and_the_tacs()
    {
        var manyImeisFewTacs = Assess(Sim(new RiskMeasure(RiskRule.Randomisation20, 1_204, Window(20), Tacs: 3)));
        var both = Assess(Sim(new RiskMeasure(RiskRule.Randomisation20, 1_204, Window(20), Tacs: 318)));

        Assert.Equal(RiskLevel.Observation, manyImeisFewTacs.Level);
        Assert.Equal(RiskLevel.RiskSignal, both.Level);
        Assert.Contains("added to 1,204 different IMEIs across 318 TACs", both.Reasons[0].Text, StringComparison.Ordinal);
        Assert.Contains("thresholds: more than 200 IMEIs and more than 20 TACs", both.Reasons[0].Text, StringComparison.Ordinal);
    }

    [Fact]
    public void An_entity_whose_evidence_is_mostly_feed_defects_is_not_assessable()
    {
        var evidence = new RiskEvidence(RiskFamily.Sim,
            [new RiskMeasure(RiskRule.HighDeviceCount30, 61, Window(30))], AddsInWindow: 1_000, AddsSetAside: 501);

        var result = RiskRules.Assess(evidence, Settings(maxDefectShare: 0.5), []);

        Assert.False(result.Assessable);
        Assert.Equal(RiskLevel.Anomaly, result.Level);
    }

    [Fact]
    public void Exactly_at_the_defect_share_limit_is_still_assessable()
    {
        var evidence = new RiskEvidence(RiskFamily.Sim,
            [new RiskMeasure(RiskRule.HighDeviceCount30, 61, Window(30))], AddsInWindow: 1_000, AddsSetAside: 500);

        Assert.True(RiskRules.Assess(evidence, Settings(maxDefectShare: 0.5), []).Assessable);
    }

    [Fact]
    public void A_rule_with_no_threshold_is_not_judged()
    {
        var result = Assess(new RiskEvidence(RiskFamily.Imei,
            [new RiskMeasure(RiskRule.SharedImeiNumbers30, 9_999, Window(30))]));

        Assert.Equal(RiskLevel.Observation, result.Level);
        Assert.Null(result.Reasons[0].Threshold);
        Assert.Contains("Not judged: this rule has no calibrated threshold", result.Reasons[0].Text, StringComparison.Ordinal);
    }

    [Fact]
    public void The_highest_reason_comes_first_and_sets_the_level()
    {
        var result = Assess(Sim(
            new RiskMeasure(RiskRule.HighDeviceCount30, 3, Window(30)),
            new RiskMeasure(RiskRule.RapidDeviceChange7, 12, Window(7))));

        Assert.Equal(RiskLevel.RiskSignal, result.Level);
        Assert.Equal(RiskRule.RapidDeviceChange7, result.Reasons[0].Rule);
        Assert.Equal(RiskRule.HighDeviceCount30, result.Reasons[1].Rule);
    }

    [Fact]
    public void A_measure_from_another_family_is_refused()
    {
        Assert.Throws<ArgumentException>(() => Assess(Sim(new RiskMeasure(RiskRule.SharedImeiSims30, 1, Window(30)))));
    }

    [Fact]
    public void Two_families_signalling_on_linked_entities_make_a_suspicious_pattern_and_one_family_twice_does_not()
    {
        Assert.Equal(RiskLevel.SuspiciousPattern, RiskRules.Pattern(
            [(RiskFamily.Sim, RiskLevel.RiskSignal), (RiskFamily.Number, RiskLevel.RiskSignal)]));
        Assert.Equal(RiskLevel.RiskSignal, RiskRules.Pattern(
            [(RiskFamily.Sim, RiskLevel.RiskSignal), (RiskFamily.Sim, RiskLevel.RiskSignal), (RiskFamily.Number, RiskLevel.Anomaly)]));
        Assert.Equal(RiskLevel.Anomaly, RiskRules.Pattern(
            [(RiskFamily.Imei, RiskLevel.Anomaly), (RiskFamily.Number, RiskLevel.Anomaly)]));
    }

    /// <summary>
    /// Words a reason never uses: a finding of guilt, a mechanism the data cannot see, or a unit the
    /// data does not count ("users", "phones" - it counts numbers, SIMs and IMEIs).
    /// </summary>
    private static readonly string[] Forbidden = ["fraud", "cloned", "sim box", "simbox", "criminal", "user", "phone ", "device"];

    /// <summary>
    /// Every combination of rule, value, window coverage, defect share, flagged day and hold: the system's
    /// highest word is Risk Signal for one entity, Suspicious Pattern for linked ones - never fraud.
    /// </summary>
    [Fact]
    public void No_input_ever_produces_confirmed_fraud()
    {
        var values = new long[] { 0, 1, 2, 10, 11, 50, 51, 200, 201, 5_000, long.MaxValue / 2 };
        var flags = new[]
        {
            Array.Empty<FlaggedDay>(),
            [new FlaggedDay(Through, FeedQualityCheck.MultiNumberSim)],
            [new FlaggedDay(Through, FeedQualityCheck.ShiftedImei)],
            [new FlaggedDay(Through, FeedQualityCheck.UnknownDevice)],
        };
        var seen = new HashSet<RiskLevel>();

        foreach (var spec in RiskRules.Catalogue)
        foreach (var value in values)
        foreach (var flag in flags)
        foreach (var setAside in new long[] { 0, 400, 900 })
        foreach (var settings in new[] { Settings(), Holding(spec.Rule, 700, 493) })
        {
            var measure = new RiskMeasure(spec.Rule, value, spec.WindowDays is { } w ? Window(w) : null, Tacs: value);
            var result = RiskRules.Assess(new RiskEvidence(spec.Family, [measure], 1_000, setAside), settings, flag);

            Assert.True(result.Level <= RiskLevel.RiskSignal, $"{spec.Rule} {value}: {result.Level}");
            Assert.All(result.Reasons, r => Assert.All(Forbidden, word => Assert.DoesNotContain(word, r.Text, StringComparison.OrdinalIgnoreCase)));
            seen.Add(RiskRules.Pattern([(spec.Family, result.Level), (RiskFamily.Number, result.Level)]));
            seen.Add(result.Level);
        }

        Assert.DoesNotContain(RiskLevel.ConfirmedFraud, seen);
        Assert.Contains(RiskLevel.RiskSignal, seen);   // the grid does reach the top a system may say
    }
}
