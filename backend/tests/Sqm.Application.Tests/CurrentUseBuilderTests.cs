using Sqm.Application.Lookup;
using Sqm.Application.Planning;
using Sqm.Application.Timeline;
using Sqm.Contracts.Lookup;
using Sqm.Domain.Bindings;
using Sqm.Domain.Timeline;

namespace Sqm.Application.Tests;

/// <summary>
/// Which handset a number is on, and when its SIM and its handset last changed, from histories as untidy as the
/// feed's: removals that never came, days with several handsets, gaps.
/// </summary>
public sealed class CurrentUseBuilderTests
{
    private const ulong Number = 9121234567, OtherNumber = 9121234568;
    private const ulong SimA = 432110000000001, SimB = 432110000000002, SimC = 432110000000003;

    /// <summary>Three phones, and the second IMEI of the first.</summary>
    private const string A54 = "35004012123441", A54Second = "35705938123441", Redmi = "86453906123456", Nokia = "35072802123455";

    private static readonly DateOnly AsOf = new(2026, 11, 30);

    private static readonly ImeiPairRules Learned = new([new ImeiPairRule("35004012", "35705938", 701_926_000_000, 1_407)], new HashSet<string>());

    private static DateOnly D(string monthAndDay) => DateOnly.Parse("2026-" + monthAndDay, System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>
    /// One binding. Its history is written as days: "+05-12" added, "-05-13" removed, "dump" in the first load.
    /// Active when the last of them is not a removal.
    /// </summary>
    private static StoredBinding B(ulong sim, string imei, params string[] history) => On(Number, sim, imei, history);

    private static StoredBinding On(ulong number, ulong sim, string imei, params string[] history) => new(
        number, sim, imei, imei[..8],
        imei[..8] switch { "35004012" or "35705938" => "Samsung", "86453906" => "Xiaomi", _ => "Nokia" },
        imei[..8] switch { "35004012" or "35705938" => "Galaxy A54 5G", "86453906" => "Redmi Note 13", _ => "G21" },
        history.Contains("dump"),
        [.. history.Where(h => h != "dump").Select((h, i) => new BindingEvent(D(h[1..]), i, h[0] == '+' ? ChangeLabel.Add : ChangeLabel.Remove))],
        history[^1][0] != '-', "Smartphone");

    private static CurrentUse Of(params StoredBinding[] bindings) =>
        CurrentUseBuilder.Build(TimelineCentre.Msisdn, bindings, Learned, imei => imei, AsOf)!;

    [Fact]
    public void A_number_on_one_SIM_and_one_handset_since_the_first_load_has_seen_no_change()
    {
        // Added again in February although it was never removed: the first load covers a month, and the feed repeats it.
        var use = Of(B(SimA, Redmi, "dump", "+02-03"));

        Assert.Equal(AsOf, use.AsOf);
        Assert.Equal(("certain", "Redmi Note 13", "Xiaomi", "Smartphone", null, 1),
            (use.Handset.Certainty, use.Handset.MarketingName, use.Handset.Brand, use.Handset.DeviceType, use.Handset.Since, use.Handset.Active));
        Assert.Equal([Redmi], use.Handset.Imeis);
        Assert.Equal(new SwapCheck(null, null, null, null, null, "none", null, false, 7), use.Swap);
    }

    [Fact]
    public void A_new_SIM_in_the_same_handset_changes_the_SIM_alone()
    {
        var use = Of(B(SimA, A54, "dump", "-11-28"), B(SimB, A54, "+11-27"), B(SimA, A54Second, "dump", "-11-28"), B(SimB, A54Second, "+11-27"));

        // Both IMEIs, one phone, and it has been there since before the files began.
        Assert.Equal(("certain", 1, null), (use.Handset.Certainty, use.Handset.Active, use.Handset.Since));
        Assert.Equal([A54, A54Second], use.Handset.Imeis);
        Assert.Equal(new SwapCheck(D("11-27"), D("11-27"), null, null, D("11-27"), "none", null, true, 7), use.Swap);
    }

    [Fact]
    public void Two_IMEIs_are_one_handset_only_where_the_pair_is_known()
    {
        StoredBinding[] both = [B(SimA, A54, "+06-01"), B(SimA, A54Second, "+06-01")];
        Assert.Equal(("certain", 1), (Of(both).Handset.Certainty, Of(both).Handset.Active));

        var unknown = CurrentUseBuilder.Build(TimelineCentre.Msisdn, both, ImeiPairRules.None, imei => imei, AsOf)!;
        Assert.Equal(("unclear", 2, 0, null), (unknown.Handset.Certainty, unknown.Handset.Active, unknown.Handset.Imeis.Count, unknown.Handset.MarketingName));
        Assert.Null(unknown.Swap.TogetherSince);
    }

    [Theory]
    [InlineData("+10-02", "+09-18", "likely")]
    [InlineData("+10-02", "+09-19", "unclear")]
    [InlineData("+02-08", "dump", "likely")]
    [InlineData("+02-07", "dump", "unclear")]
    [InlineData("dump", "dump", "unclear")]
    public void One_of_several_is_named_when_it_came_a_fortnight_after_the_rest(string newest, string next, string certainty)
    {
        var use = Of(B(SimA, Nokia, next), B(SimA, Redmi, newest));

        Assert.Equal((certainty, 2), (use.Handset.Certainty, use.Handset.Active));
        Assert.Equal(certainty == "likely" ? "Redmi Note 13" : null, use.Handset.MarketingName);
    }

    [Fact]
    public void A_change_of_handset_names_the_one_before()
    {
        var use = Of(B(SimA, Nokia, "dump", "-05-13"), B(SimA, Redmi, "+05-12"));

        Assert.Equal(("certain", D("05-12")), (use.Handset.Certainty, use.Handset.Since));
        Assert.Equal(new SwapCheck(null, null, D("05-12"), "G21", D("05-12"), "none", null, false, 7), use.Swap);
    }

    [Fact]
    public void The_previous_handset_is_the_one_in_front_last_and_two_that_cannot_be_told_apart_are_not_named()
    {
        var use = Of(B(SimA, Nokia, "dump", "-05-13"), B(SimA, A54, "dump", "-02-20"), B(SimA, Redmi, "+05-12"));
        Assert.Equal((D("05-12"), "G21"), (use.Swap.HandsetChanged, use.Swap.PreviousHandset));

        use = Of(B(SimA, Nokia, "dump"), B(SimA, A54, "dump"), B(SimA, Redmi, "+05-12"));
        Assert.Equal((D("05-12"), null), (use.Swap.HandsetChanged, use.Swap.PreviousHandset));
    }

    [Theory]
    [InlineData("+11-23", "likely", "Redmi Note 13", false)]
    [InlineData("+11-24", "unclear", null, true)]
    public void One_that_has_just_come_beside_another_is_not_named_before_it_has_stayed_a_week(string came, string certainty, string? model, bool recent)
    {
        var use = Of(B(SimA, Nokia, "dump"), B(SimA, Redmi, came));

        Assert.Equal((certainty, model, 2), (use.Handset.Certainty, use.Handset.MarketingName, use.Handset.Active));
        Assert.Equal((model is null ? null : D("11-23"), recent), (use.Swap.HandsetChanged, use.Swap.Recent));
    }

    [Fact]
    public void One_that_has_just_come_is_marked_even_when_the_other_was_seen_after_it()
    {
        var use = Of(B(SimA, Nokia, "dump", "+11-29"), B(SimA, Redmi, "+11-28"));

        Assert.Equal(("unclear", null, true), (use.Handset.Certainty, use.Swap.HandsetChanged, use.Swap.Recent));
    }

    [Fact]
    public void A_sighting_the_feed_took_back_does_not_put_a_handset_in_front()
    {
        // The Nokia was seen last with another SIM, and that was removed the day after: the Redmi is the one in use.
        var use = Of(B(SimA, Nokia, "dump"), B(SimB, Nokia, "+08-01", "-08-02"), B(SimA, Redmi, "+06-01"));

        Assert.Equal(("likely", "Redmi Note 13"), (use.Handset.Certainty, use.Handset.MarketingName));
        Assert.Equal((D("06-01"), "G21"), (use.Swap.HandsetChanged, use.Swap.PreviousHandset));
    }

    [Fact]
    public void A_number_without_an_active_SIM_still_says_when_its_last_one_came()
    {
        var use = Of(B(SimA, Nokia, "dump", "-06-01"), B(SimB, Nokia, "+05-01", "-05-02"));

        Assert.Equal(("none", D("05-01")), (use.Handset.Certainty, use.Swap.SimChanged));
    }

    [Fact]
    public void An_earlier_try_does_not_say_since_when_it_is_in_use()
    {
        var use = Of(B(SimA, Nokia, "dump", "-05-12"), B(SimA, Redmi, "+03-01", "-03-02", "+05-12"));

        Assert.Equal((D("05-12"), D("05-12"), "G21"), (use.Handset.Since, use.Swap.HandsetChanged, use.Swap.PreviousHandset));
    }

    [Fact]
    public void A_SIM_back_in_a_handset_the_feed_never_removed_is_seen_by_the_add_that_repeats_it()
    {
        // Active alone would say two handsets; the older one by its start would be the wrong one.
        var use = Of(B(SimA, Nokia, "dump", "+07-20"), B(SimA, Redmi, "+05-12"));

        Assert.Equal(("likely", "G21", D("07-20"), 2), (use.Handset.Certainty, use.Handset.MarketingName, use.Handset.Since, use.Handset.Active));
        Assert.Equal((D("07-20"), "Redmi Note 13", D("07-20")), (use.Swap.HandsetChanged, use.Swap.PreviousHandset, use.Swap.TogetherSince));
    }

    [Fact]
    public void A_handset_tried_for_less_than_a_week_is_no_change_and_one_that_stayed_a_week_is()
    {
        var tried = Of(B(SimA, Nokia, "dump"), B(SimA, Redmi, "+11-20", "-11-26"));
        Assert.Equal(("certain", "G21", null), (tried.Handset.Certainty, tried.Handset.MarketingName, tried.Handset.Since));
        Assert.Equal((null, null, null, false), (tried.Swap.HandsetChanged, tried.Swap.PreviousHandset, tried.Swap.TogetherSince, tried.Swap.Recent));

        var used = Of(B(SimA, Nokia, "dump"), B(SimA, Redmi, "+11-20", "-11-27"));
        Assert.Equal((D("11-27"), D("11-27"), "Redmi Note 13", true), (used.Handset.Since, used.Swap.HandsetChanged, used.Swap.PreviousHandset, used.Swap.Recent));

        // Also when the feed took the first handset away meanwhile: it is back, not new.
        var between = Of(B(SimA, Nokia, "dump", "-11-20", "+11-26"), B(SimA, Redmi, "+11-20", "-11-26"));
        Assert.Equal((null, null, false), (between.Handset.Since, between.Swap.HandsetChanged, between.Swap.Recent));
    }

    [Fact]
    public void Another_SIM_in_its_place_is_a_change_even_for_a_day_but_not_one_that_appeared_beside_it()
    {
        var replaced = Of(B(SimA, Nokia, "dump", "-11-26", "+11-27"), B(SimB, Nokia, "+11-26", "-11-27"));
        Assert.Equal((D("11-27"), D("11-27"), "none", true), (replaced.Swap.SimChanged, replaced.Swap.SimSince, replaced.Swap.OwnerChange, replaced.Swap.Recent));

        var beside = Of(B(SimA, Nokia, "dump"), B(SimB, Redmi, "+11-26", "-11-27"));
        Assert.Equal((null, null, "none", false), (beside.Swap.SimChanged, beside.Swap.SimSince, beside.Swap.OwnerChange, beside.Swap.Recent));
    }

    [Fact]
    public void Another_SIM_that_is_there_now_is_a_change_at_once()
    {
        var use = Of(B(SimA, Nokia, "dump"), B(SimB, Redmi, "+11-29"));

        // The first SIM was never removed, so nobody can say whether the number has a new owner.
        Assert.Equal((D("11-29"), "unknown", true), (use.Swap.SimChanged, use.Swap.OwnerChange, use.Swap.Recent));
    }

    [Fact]
    public void A_gap_is_not_a_change()
    {
        var use = Of(B(SimA, Redmi, "+05-12", "-06-01", "+11-28"));

        Assert.Equal((D("05-12"), D("05-12"), null, null, false),
            (use.Handset.Since, use.Swap.TogetherSince, use.Swap.HandsetChanged, use.Swap.SimChanged, use.Swap.Recent));
    }

    [Theory]
    [InlineData("-06-14", "+07-14", "possible", 30)]
    [InlineData("-06-15", "+07-14", "none", null)]
    [InlineData("-07-20", "+07-14", "none", null)]
    public void Thirty_days_without_a_SIM_may_be_another_owner(string gone, string came, string owner, int? days)
    {
        var use = Of(B(SimA, Nokia, "dump", gone), B(SimB, Redmi, came));

        Assert.Equal((D("07-14"), owner, days), (use.Swap.SimChanged, use.Swap.OwnerChange, use.Swap.DaysWithoutSim));
    }

    [Fact]
    public void Where_an_earlier_SIM_was_never_removed_nobody_can_say_who_owns_the_number()
    {
        var use = Of(B(SimA, Nokia, "dump"), B(SimB, Nokia, "dump", "-03-01"), B(SimC, Redmi, "+07-14"));

        Assert.Equal((D("07-14"), "unknown"), (use.Swap.SimChanged, use.Swap.OwnerChange));
    }

    [Fact]
    public void The_SIM_the_number_had_before_is_no_new_owner()
    {
        var use = Of(B(SimA, Nokia, "dump", "-03-01", "+09-01"), B(SimB, Nokia, "+03-01", "-05-01"));

        Assert.Equal((D("09-01"), "none"), (use.Swap.SimChanged, use.Swap.OwnerChange));
    }

    [Fact]
    public void A_number_first_seen_on_a_known_day_has_no_change_and_no_known_owner_before()
    {
        var use = Of(B(SimA, Redmi, "+11-28"));

        // Two days old: it is marked, though nothing was seen to change.
        Assert.Equal(new SwapCheck(null, D("11-28"), null, null, D("11-28"), "unknown", null, true, 7), use.Swap);
    }

    [Theory]
    [InlineData("+11-24", true)]
    [InlineData("+11-23", false)]
    public void Seven_days_count_the_newest_one(string came, bool recent) =>
        Assert.Equal(recent, Of(B(SimA, Nokia, "dump", "-11-23"), B(SimA, Redmi, came)).Swap.Recent);

    [Fact]
    public void Handsets_that_arrived_together_this_week_are_marked_though_none_is_named()
    {
        var use = Of(B(SimA, A54, "dump", "-11-28"), B(SimA, Nokia, "+11-28"), B(SimA, Redmi, "+11-29"));

        Assert.Equal(("unclear", null, true), (use.Handset.Certainty, use.Swap.HandsetChanged, use.Swap.Recent));
    }

    [Fact]
    public void A_number_on_no_handset_still_shows_its_last_SIM()
    {
        var use = Of(B(SimA, Nokia, "dump", "-03-01"), B(SimB, Nokia, "+03-01", "-09-01"));

        Assert.Equal(("none", 0, null), (use.Handset.Certainty, use.Handset.Active, use.Handset.MarketingName));
        Assert.Equal((D("03-01"), null), (use.Swap.SimChanged, use.Swap.TogetherSince));
        Assert.Null(CurrentUseBuilder.Build(TimelineCentre.Msisdn, [], Learned, imei => imei, AsOf));
    }

    [Fact]
    public void A_SIM_says_since_when_it_is_on_its_number()
    {
        var moved = CurrentUseBuilder.Build(
            TimelineCentre.Imsi, [On(OtherNumber, SimA, Nokia, "dump", "-04-19"), On(Number, SimA, Nokia, "+04-19")], Learned, imei => imei, AsOf)!;

        Assert.Equal((D("04-19"), D("04-19"), "unknown", null), (moved.Swap.SimSince, moved.Swap.SimChanged, moved.Swap.OwnerChange, moved.Handset.Since));
        Assert.Throws<ArgumentOutOfRangeException>(() => CurrentUseBuilder.Build(TimelineCentre.Imei, [B(SimA, Nokia, "dump")], Learned, imei => imei, AsOf));
    }

    [Fact]
    public void Two_iPhones_of_one_model_on_a_number_are_read_as_one_phone()
    {
        var iphones = new ImeiPairRules([new ImeiPairRule("35486525", "35486525", 0, 0)], new HashSet<string>());
        StoredBinding[] held = [B(SimA, "35486525412340", "+06-22"), B(SimA, "35486525123412", "+06-22")];

        var use = CurrentUseBuilder.Build(TimelineCentre.Msisdn, held, iphones, imei => $"***{imei[^3..]}", AsOf)!;

        Assert.Equal(("certain", 1), (use.Handset.Certainty, use.Handset.Active));
        Assert.Equal(["***412", "***340"], use.Handset.Imeis);
    }
}
