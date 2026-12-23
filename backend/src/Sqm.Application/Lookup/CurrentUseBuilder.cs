using Sqm.Application.Planning;
using Sqm.Application.Timeline;
using Sqm.Contracts.Lookup;
using Sqm.Domain.Bindings;
using Sqm.Domain.Timeline;

namespace Sqm.Application.Lookup;

/// <summary>What a planning run learned about the models of some handsets: which two IMEIs are one phone.</summary>
/// <param name="Rules">The rules of their TACs.</param>
/// <param name="OneImei">Those of their TACs that GSMA gives one IMEI.</param>
public sealed record ImeiPairRules(IReadOnlyList<ImeiPairRule> Rules, IReadOnlySet<string> OneImei)
{
    /// <summary>Nothing learned: only the two general rules hold.</summary>
    public static ImeiPairRules None { get; } = new([], new HashSet<string>());
}

/// <summary>
/// Works out what a number or a SIM is on now, and when that last changed, from its bindings' history.
/// </summary>
/// <remarks>
/// <para>
/// <b>The newest sighting decides, not "active".</b> Active means that the feed has not removed a binding, and for
/// one number in five it never removed the old ones. Every add is a sighting, also one of a binding already active:
/// that is how a SIM back in a handset it never officially left shows itself.
/// </para>
/// <para>
/// <b>A handset tried is not a change.</b> Of 46,659 handsets that turned up beside another one on a number, 73% were
/// gone after a day and 88% within six (laptop, February to September 2026). So one that was in front of the present
/// one for less than a week counts for nothing, as in Planning (docs/architecture/19-network-planning.md), and one
/// that has just come beside another is not named before it has stayed a week: until then it is the wrong one twice
/// out of three times.
/// </para>
/// <para>
/// <b>A SIM is stricter.</b> A number is on one SIM at a time, so another SIM that took this one's place is a change
/// even for a day. Only one that appeared beside it, for less than a week, is none.
/// </para>
/// <para>
/// <b>A gap is not a change either.</b> A SIM removed for a week and added again in the same handset has not changed.
/// </para>
/// <para>
/// Pure. The history and the pairs of IMEIs are read by <see cref="CurrentUseReader"/>.
/// </para>
/// </remarks>
public static class CurrentUseBuilder
{
    /// <summary>One of several handsets is named when it was seen at least so many days after every other.</summary>
    internal const int ClearlyLaterDays = 14;

    /// <summary>A stay shorter than this was a try: Planning's own rule for a change of handset.</summary>
    internal const int SettledDays = 7;

    /// <summary>A change is marked for so many days, the newest day of the data being the first of them.</summary>
    internal const int RecentDays = 7;

    /// <summary>So many days without any SIM are what a number given to a new customer looks like.</summary>
    internal const int OwnerGapDays = 30;

    /// <summary>Builds the answer, or null when nothing is held.</summary>
    /// <param name="centre">A number or a SIM.</param>
    /// <param name="bindings">Its bindings, with their events.</param>
    /// <param name="pairs">What is known of their handsets' two IMEIs.</param>
    /// <param name="write">Writes an IMEI for this caller: as it is, or masked.</param>
    /// <param name="asOf">The newest day in the data.</param>
    public static CurrentUse? Build(
        TimelineCentre centre, IReadOnlyList<StoredBinding> bindings, ImeiPairRules pairs, Func<string, string> write, DateOnly asOf)
    {
        ArgumentNullException.ThrowIfNull(bindings);
        ArgumentNullException.ThrowIfNull(pairs);
        ArgumentNullException.ThrowIfNull(write);

        if (centre == TimelineCentre.Imei)
        {
            throw new ArgumentOutOfRangeException(nameof(centre), centre, "A handset is not on a handset.");
        }

        if (bindings.Count == 0)
        {
            return null;
        }

        var held = bindings.Select(b => new Held(b)).ToList();
        var phoneOf = ImeiPairs.PhoneOf(
            [.. held.OrderBy(h => h.FirstSeen).ThenBy(h => h.Binding.Imei, StringComparer.Ordinal).Select(h => h.Binding.Imei)],
            pairs.Rules, pairs.OneImei);

        var phones = Holders(held, h => phoneOf[h.Binding.Imei]);
        var others = centre == TimelineCentre.Msisdn ? Holders(held, h => h.Binding.Imsi) : Holders(held, h => h.Binding.Msisdn);

        // The binding seen last says both which handset and which SIM.
        var active = held.Where(h => h.Binding.Active).ToList();
        var last = (active.Count > 0 ? active : held).OrderByDescending(h => h.LastAdd).ThenByDescending(h => h.FirstSeen).First();
        var phone = Stay.Of(phones.First(p => p.Held.Contains(last)), phones, tried: true);
        var sim = Stay.Of(others.First(s => s.Held.Contains(last)), others, tried: false);

        var (certainty, count) = Certainty(phone, phones, asOf);
        var named = certainty is CurrentUseWords.Certain or CurrentUseWords.Likely;
        var (ownerChange, daysWithout) = centre == TimelineCentre.Msisdn
            ? Owner(sim, others, held.Any(h => h.Binding.InDump))
            : (CurrentUseWords.OwnerUnknown, null);

        return new CurrentUse(
            asOf,
            named
                ? new CurrentHandset(
                    certainty,
                    [.. phone.Now.Held.Where(h => h.Binding.Active).Select(h => h.Binding.Imei).Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal).Select(write)],
                    last.Binding.Model, last.Binding.Brand, last.Binding.DeviceType, phone.Since, count)
                : new CurrentHandset(certainty, [], null, null, null, null, count),
            new SwapCheck(
                sim.Changed, sim.Since,
                named ? phone.Changed : null,
                named ? phone.Before : null,
                named ? Later(phone.Since, sim.Since) : null,
                ownerChange, daysWithout,
                Recent(phone.Since, asOf) || Recent(sim.Since, asOf) || Newcomer(phones, asOf) || Newcomer(others, asOf),
                RecentDays));
    }

    private static List<Holder> Holders<TKey>(IEnumerable<Held> held, Func<Held, TKey> key) =>
        [.. held.GroupBy(key).Select(g => new Holder([.. g]))];

    /// <summary>Whether the handset seen last can be named, and how many the feed has not removed.</summary>
    private static (string Certainty, int Active) Certainty(Stay phone, IReadOnlyList<Holder> phones, DateOnly asOf)
    {
        var active = phones.Where(p => p.Active).ToList();
        if (active.Count < 2)
        {
            return (active.Count == 0 ? CurrentUseWords.None : CurrentUseWords.Certain, active.Count);
        }

        static DateOnly? Seen(Holder p) => p.Held.Where(h => h.Binding.Active).Max(h => h.LastAdd);

        // One from the first load was last seen at the end of its window, as far as anyone can say.
        var next = active.Where(p => p != phone.Now).Max(Seen) ?? InitialDump.WindowEnd;
        var clear = Seen(phone.Now) is { } newest && Days(next, newest) >= ClearlyLaterDays;
        var settled = phone.Since is not { } since || Days(since, asOf) >= SettledDays;

        return (clear && settled ? CurrentUseWords.Likely : CurrentUseWords.Unclear, active.Count);
    }

    /// <summary>Whether the number may have been given to somebody else before the present SIM came.</summary>
    private static (string OwnerChange, int? DaysWithoutSim) Owner(Stay sim, IReadOnlyList<Holder> sims, bool inFirstLoad)
    {
        if (sim.Changed is not { } changed)
        {
            // Nobody else has been seen on it. A number that came into the data later may have had an owner before.
            return (inFirstLoad ? CurrentUseWords.OwnerNone : CurrentUseWords.OwnerUnknown, null);
        }

        // The SIM it had before is back: not a new owner's.
        if (sim.Now.InFirstLoad || sim.Now.Adds is not [var first, ..] || first < changed)
        {
            return (CurrentUseWords.OwnerNone, null);
        }

        // An earlier SIM the feed never removed: nobody can say when that one really stopped.
        var ends = sims.Where(s => s != sim.Now).Select(s => s.Gone).ToList();
        if (ends.Contains(null))
        {
            return (CurrentUseWords.OwnerUnknown, null);
        }

        var without = Days(ends.Max()!.Value, changed);
        return without >= OwnerGapDays ? (CurrentUseWords.OwnerPossible, without) : (CurrentUseWords.OwnerNone, null);
    }

    /// <summary>One has just come beside another and is still there: too early to say what it is, and worth a look.</summary>
    private static bool Newcomer(IReadOnlyList<Holder> all, DateOnly asOf) =>
        all.Any(h => h.Active && h.Stays is [.., { End: null, StartsInDump: false } stay] && Recent(stay.Start, asOf)
            && all.Any(o => o != h && o.On(stay.Start)));

    private static int Days(DateOnly from, DateOnly to) => to.DayNumber - from.DayNumber;

    private static bool Recent(DateOnly? day, DateOnly asOf) => day is { } d && Days(d, asOf) < RecentDays;

    private static DateOnly? Later(DateOnly? a, DateOnly? b) => a is null || b > a ? b : a;

    /// <summary>One binding, its lifetime, and the last day a file named it as added.</summary>
    private sealed class Held
    {
        public Held(StoredBinding binding)
        {
            Binding = binding;
            Life = BindingLifetime.Derive(binding.InDump, binding.Events);
            Adds = [.. Life.Events.Where(e => e.Label == ChangeLabel.Add).Select(e => e.Date)];
        }

        public StoredBinding Binding { get; }

        public BindingLifetime Life { get; }

        public IReadOnlyList<DateOnly> Adds { get; }

        public DateOnly? LastAdd => Adds.Count > 0 ? Adds[^1] : null;

        public DateOnly FirstSeen => Life.FirstSeen ?? DateOnly.MaxValue;

        public bool On(DateOnly day) => Life.Periods.Any(p => p.Start <= day && (p.End is null || p.End > day));

        public DateOnly? SeenBy(DateOnly day) => Adds.Select(a => (DateOnly?)a).LastOrDefault(a => a <= day);
    }

    /// <summary>How things stood at the end of a day: whether it was there, and when what was there had last been seen.</summary>
    private readonly record struct Standing(DateOnly Day, bool On, DateOnly? Seen);

    /// <summary>One handset, SIM or number among the bindings: its stays there, and the days it was seen.</summary>
    private sealed class Holder
    {
        public Holder(IReadOnlyList<Held> held)
        {
            Held = held;
            Adds = [.. held.SelectMany(h => h.Adds).Distinct().Order()];
            Stays = LifetimePeriods.Union(held.SelectMany(h => h.Life.Periods));
            InFirstLoad = held.Any(h => h.Binding.InDump);
            Active = held.Any(h => h.Binding.Active);
            Standings =
            [
                .. Adds.Concat(held.SelectMany(h => h.Life.Periods).SelectMany(p => p.End is { } end ? [p.Start, end] : new[] { p.Start })).Distinct().Order()
                    .Select(day =>
                    {
                        var on = held.Where(h => h.On(day)).ToList();
                        return new Standing(day, on.Count > 0, on.Max(h => h.SeenBy(day)));
                    }),
            ];
        }

        public IReadOnlyList<Held> Held { get; }

        public IReadOnlyList<DateOnly> Adds { get; }

        public IReadOnlyList<LifetimePeriod> Stays { get; }

        public bool InFirstLoad { get; }

        public bool Active { get; }

        /// <summary>Its standing at the end of every day something was said of it.</summary>
        public List<Standing> Standings { get; }

        /// <summary>The day the feed removed the last of it; null while it has not.</summary>
        public DateOnly? Gone => Active ? null : Held.Max(h => h.Life.LastChange);

        public bool On(DateOnly day) => Held.Any(h => h.On(day));
    }

    /// <summary>How long it has been this one, and which one it was before.</summary>
    /// <param name="Now">The one seen last.</param>
    /// <param name="Since">Since when without another in between; null when since the first load.</param>
    /// <param name="Changed">The same day, when another was there before; null when none was.</param>
    /// <param name="Before">The model before, when only one can be meant.</param>
    private sealed record Stay(Holder Now, DateOnly? Since, DateOnly? Changed, string? Before)
    {
        /// <param name="now">The one seen last.</param>
        /// <param name="all">It and the others.</param>
        /// <param name="tried">Whether a short turn of another counts for nothing even while this one was gone.</param>
        public static Stay Of(Holder now, IReadOnlyList<Holder> all, bool tried)
        {
            var before = all.Where(other => other != now)
                .Select(other => (Other: other, Turn: LastTurn(other, now, tried)))
                .Where(b => b.Turn is not null)
                .Select(b => (b.Other, b.Turn!.Value.Ended, b.Turn!.Value.Since))
                .ToList();

            if (before.Count == 0)
            {
                return new Stay(now, now.InFirstLoad || now.Adds.Count == 0 ? null : now.Adds[0], null, null);
            }

            var changed = before.Max(b => b.Since);
            var latest = before.Where(b => b.Since == changed).Max(b => b.Ended);
            var names = before.Where(b => b.Since == changed && b.Ended == latest)
                .SelectMany(b => b.Other.Held).Select(h => h.Binding.Model).Distinct(StringComparer.Ordinal).ToList();
            return new Stay(now, changed, changed, names is [var only] ? only : null);
        }

        /// <summary>
        /// The last time another one was in front of this one - there, and seen after it or without it: the day that
        /// ended, and the day from which it has been this one because of it. A short turn is left out: always when
        /// <paramref name="tried"/>, otherwise only where this one stood beside it.
        /// </summary>
        private static (DateOnly Ended, DateOnly Since)? LastTurn(Holder other, Holder now, bool tried)
        {
            (DateOnly, DateOnly)? turn = null;
            DateOnly? from = null;
            bool front = false, beside = true, opening = true;
            Standing o = default, n = default;

            for (int i = 0, j = 0; i < other.Standings.Count || j < now.Standings.Count; opening = false)
            {
                var day = i >= other.Standings.Count || (j < now.Standings.Count && now.Standings[j].Day < other.Standings[i].Day)
                    ? now.Standings[j].Day : other.Standings[i].Day;
                if (i < other.Standings.Count && other.Standings[i].Day == day)
                {
                    o = other.Standings[i++];
                }

                if (j < now.Standings.Count && now.Standings[j].Day == day)
                {
                    n = now.Standings[j++];
                }

                var ahead = o.On && (!n.On || Nullable.Compare(o.Seen, n.Seen) > 0);
                if (ahead)
                {
                    if (!front)
                    {
                        // Where the first load begins, nobody knows for how long it had been there.
                        (front, beside, from) = (true, true, opening && other.InFirstLoad ? null : day);
                    }

                    beside &= n.On;
                }
                else if (front)
                {
                    front = false;
                    var since = n.On ? day : now.Adds.Select(a => (DateOnly?)a).FirstOrDefault(a => a > day);
                    if (since is { } taken && (from is not { } start || Days(start, day) >= SettledDays || (!tried && !beside)))
                    {
                        turn = (day, taken);
                    }
                }
            }

            return turn;
        }
    }
}
