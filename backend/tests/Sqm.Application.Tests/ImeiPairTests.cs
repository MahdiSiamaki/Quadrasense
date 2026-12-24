using Sqm.Application.Planning;

namespace Sqm.Application.Tests;

/// <summary>
/// Where a phone's other IMEI is looked for, what the rule that found it is called, and which of a
/// number's IMEIs are one phone (ADR-037). Every TAC here is made up.
/// </summary>
public sealed class ImeiPairTests
{
    private static readonly HashSet<string> None = [];

    /// <summary>A rule three phones showed.</summary>
    private static ImeiPairRule Learned(string tac, string otherTac, ulong distance) => new(tac, otherTac, distance, 3);

    private static string[] Candidates(string imei, params ImeiPairRule[] rules) => [.. ImeiPairs.Candidates(imei, rules).Select(c => c.Imei)];

    [Fact]
    public void A_learned_distance_is_looked_for_from_either_side()
    {
        var elsewhere = Learned("35100001", "35777799", 677_798_000_000);
        Assert.Equal(["35777799000101"], Candidates("35100001000101", elsewhere));
        Assert.Equal(["35100001000101"], Candidates("35777799000101", elsewhere));

        var halves = Learned("35200001", "35200001", 250_000);
        Assert.Equal(["35200001350004"], Candidates("35200001100004", halves));
        Assert.Equal(["35200001600004", "35200001100004"], Candidates("35200001350004", halves));
    }

    [Fact]
    public void A_model_with_several_distances_has_a_candidate_at_each()
    {
        Assert.Equal(
            ["35200001100005", "35200001100003", "35200001350004"],
            Candidates("35200001100004", Learned("35200001", "35200001", 1), Learned("35200001", "35200001", 250_000)));
    }

    [Fact]
    public void A_distance_inside_a_tac_never_reaches_the_model_next_to_it()
    {
        var next = Learned("35400001", "35400001", 1);
        Assert.Equal(["35400001999998"], Candidates("35400001999999", next));
        Assert.Equal(["35400001000001"], Candidates("35400001000000", next));

        // 125,000 serials back in the next TAC: not where that would be the TAC after it.
        Assert.Equal(["35300002775121"], Candidates("35300001900121", Learned("35300001", "35300002", 875_000)));
        Assert.Empty(Candidates("35300001000121", Learned("35300001", "35300002", 875_000)));
    }

    [Fact]
    public void A_model_with_nothing_learned_keeps_the_two_general_rules()
    {
        Assert.Equal(
            ["35555101000008", "35555101000006", "35555201000007", "35555001000007"],
            Candidates("35555101000007"));
        Assert.Equal(["01010900000002", "01010900000000", "01011000000001", "01010800000001"], Candidates("01010900000001"));
        Assert.All(ImeiPairs.Candidates("35555101000007", []), c => Assert.Equal(("general", null), c.Rule.Named));
    }

    [Fact]
    public void An_iphone_has_no_place_to_look_and_nor_has_what_is_not_an_imei()
    {
        Assert.Empty(Candidates("35500001123456", new ImeiPairRule("35500001", "35500001", 0, 0)));
        Assert.Empty(Candidates("000000"));
        Assert.Empty(Candidates("3550000112345X"));
    }

    [Theory]
    [InlineData("35400001", "35400001", 1UL, "nextSerial", null)]
    [InlineData("35200001", "35200001", 250_000UL, "step", 250_000)]
    [InlineData("35100001", "35777799", 677_798_000_000UL, "twinTac", null)]
    [InlineData("35555001", "35555101", 100_000_000UL, "twinTac", null)]
    [InlineData("35300001", "35300002", 875_000UL, "twinStep", 125_000)]            // the second serial is 125,000 lower
    [InlineData("35300001", "35300101", 100_900_000UL, "twinStep", 900_000)]
    public void A_rule_is_named_by_what_moves(string tac, string otherTac, ulong distance, string rule, int? step) =>
        Assert.Equal((rule, step), Learned(tac, otherTac, distance).Named);

    [Fact]
    public void What_nothing_was_learned_for_is_named_so()
    {
        Assert.Equal(("iphone", null), new ImeiPairRule("35500001", "35500001", 0, 0).Named);
        Assert.Equal(("general", null), new ImeiPairRule("35555001", "35555101", 100_000_000, 0).Named);
    }

    private static string[] Phones(IReadOnlySet<string> single, ImeiPairRule[] rules, params string[] held)
    {
        var phones = ImeiPairs.PhoneOf(held, rules, single);
        return [.. held.Select(i => phones[i])];
    }

    [Fact]
    public void Two_imeis_at_their_models_distance_are_one_phone_whichever_came_first()
    {
        var elsewhere = Learned("35100001", "35777799", 677_798_000_000);
        Assert.Equal(["35100001000101", "35100001000101", "35100001000999"],
            Phones(None, [elsewhere], "35777799000101", "35100001000101", "35100001000999"));
    }

    [Fact]
    public void Three_in_a_row_are_a_phone_and_one_more_never_a_chain()
    {
        var next = Learned("35400001", "35400001", 1);
        Assert.Equal(["35400001800001", "35400001800001", "35400001800003"],
            Phones(None, [next], "35400001800001", "35400001800002", "35400001800003"));
    }

    [Fact]
    public void Iphones_are_taken_two_by_two_in_the_order_the_number_held_them()
    {
        var iphone = new ImeiPairRule("35500001", "35500001", 0, 0);
        Assert.Equal(["35500001900000", "35500001900000", "35500001500000", "35500002500000"],
            Phones(None, [iphone, new("35500002", "35500002", 0, 0)], "35500001900000", "35500001100000", "35500001500000", "35500002500000"));
    }

    [Fact]
    public void A_model_gsma_gives_one_imei_is_never_a_pair()
    {
        Assert.Equal(["35800001000001", "35800001000002"],
            Phones(new HashSet<string> { "35800001" }, [], "35800001000001", "35800001000002"));
        Assert.Equal(["35800001000001", "35800001000001"], Phones(None, [], "35800001000001", "35800001000002"));

        // Whichever of the two models it is: here the higher TAC's, then the lower one's.
        Assert.Equal(["35555001000007", "35555101000007"],
            Phones(new HashSet<string> { "35555101" }, [], "35555001000007", "35555101000007"));
        Assert.Equal(["35555001000007", "35555101000007"],
            Phones(new HashSet<string> { "35555001" }, [], "35555001000007", "35555101000007"));
        Assert.Equal(["35555001000007", "35555001000007"], Phones(None, [], "35555001000007", "35555101000007"));
    }

    [Fact]
    public void What_is_not_an_imei_is_a_handset_of_its_own()
    {
        Assert.Equal(["1234567", "35555001000001"], Phones(None, [], "1234567", "35555001000001"));
    }

    private static string[] Plan(int chunks, params LearnedImeiPair[] rules) =>
        [.. ImeiPairs.Plan(rules, chunks).Select(r => $"{r.Rule.Tac}-{r.Rule.OtherTac} {r.Side} {r.Chunk}")];

    [Fact]
    public void A_rule_says_where_the_other_imei_is_only_when_nearly_every_phone_of_the_model_agrees()
    {
        Assert.Equal(
            [
                "35100001-35777799 Even 0",         // another TAC: the TAC says which of the two it is
                "35200001-35200001 Odd 0",          // 98 in 100 have the lower one in an odd stretch
                "35200002-35200002 Unknown 0",      // 97 in 100
                "35200003-35200003 Even 0",
                "35400001-35400001 Unknown 0",      // two distances in one TAC: neither has 98 in 100 of its phones
                "35400001-35400001 Unknown 0",
                "35600001-35600002 Even 0",         // nor is one phone in a hundred of another distance a second rule
                "35600001-35600001 Unknown 0",
            ],
            Plan(1,
                new("35100001", "35777799", 677_798_000_000, 100, 0),
                new("35200001", "35200001", 250_000, 100, 98),
                new("35200002", "35200002", 250_000, 100, 97),
                new("35200003", "35200003", 1, 100, 2),
                new("35400001", "35400001", 1, 90, 0),
                new("35400001", "35400001", 500_000, 10, 0),
                new("35600001", "35600002", 1_000_000, 990, 0),
                new("35600001", "35600001", 1, 10, 0)));
    }

    [Fact]
    public void Models_that_rules_join_are_looked_up_together()
    {
        // The chain 1-2-3 is one group, the largest, and so alone in its chunk.
        Assert.Equal(
            ["35300001-35300002 0", "35300003-35300002 0", "35500001-35500001 1", "35500002-35500002 1"],
            ImeiPairs.Plan(
                [
                    new("35300001", "35300002", 1_000_000, 40, 0),
                    new("35300003", "35300002", 1_000_000, 40, 0),
                    new("35500001", "35500001", 1, 30, 0),
                    new("35500002", "35500002", 1, 20, 0),
                ],
                2).Select(r => $"{r.Rule.Tac}-{r.Rule.OtherTac} {r.Chunk}"));
    }
}
