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
/// one SIM in seven it never removed the old ones. Every add is a sighting, also one of a binding already active:
/// that is how a SIM back in a handset it never officially left shows itself.
/// </para>
/// <para>
/// <b>A change is another one coming, never a gap.</b> A SIM removed for a week and added again in the same handset
/// has not changed. So since when it has been this one is the first sighting after the last of any other.
/// </para>
/// <para>
/// Pure. The history and the pairs of IMEIs are read by <see cref="CurrentUseReader"/>.
/// </para>
/// </remarks>
public static class CurrentUseBuilder
{
    /// <summary>One of several handsets is named when it was seen at least so many days after every other.</summary>
    internal const int ClearlyLaterDays = 14;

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
        var phone = Stay.Of(phones.First(p => p.Held.Contains(last)), last, phones);
        var sim = Stay.Of(others.First(s => s.Held.Contains(last)), last, others);

        var (certainty, count) = Certainty(phones);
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
                Recent(phone.Since, asOf) || Recent(sim.Since, asOf),
                RecentDays));
    }

    private static List<Holder> Holders<TKey>(IEnumerable<Held> held, Func<Held, TKey> key) =>
        [.. held.GroupBy(key).Select(g => new Holder([.. g]))];

    /// <summary>Whether the handset seen last can be named, and how many the feed has not removed.</summary>
    private static (string Certainty, int Active) Certainty(IEnumerable<Holder> phones)
    {
        var seen = phones.Where(p => p.Active)
            .Select(p => p.Held.Where(h => h.Binding.Active).Max(h => h.LastAdd))
            .OrderByDescending(day => day).ToList();

        return (seen.Count switch
        {
            0 => CurrentUseWords.None,
            1 => CurrentUseWords.Certain,

            // One from the first load was last seen at the end of its window, as far as anyone can say.
            _ => seen[0] is { } newest && Days(seen[1] ?? InitialDump.WindowEnd, newest) >= ClearlyLaterDays
                ? CurrentUseWords.Likely : CurrentUseWords.Unclear,
        }, seen.Count);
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
    }

    /// <summary>One handset, SIM or number among the bindings, and the days it was seen there.</summary>
    private sealed class Holder(IReadOnlyList<Held> held)
    {
        public IReadOnlyList<Held> Held { get; } = held;

        public IReadOnlyList<DateOnly> Adds { get; } = [.. held.SelectMany(h => h.Adds).Distinct().Order()];

        public bool InFirstLoad { get; } = held.Any(h => h.Binding.InDump);

        public bool Active { get; } = held.Any(h => h.Binding.Active);

        /// <summary>The day the feed removed the last of it; null while it has not.</summary>
        public DateOnly? Gone => Active ? null : Held.Max(h => h.Life.LastChange);
    }

    /// <summary>How long it has been this one, and which one it was before.</summary>
    /// <param name="Now">The one seen last.</param>
    /// <param name="Since">Since when without another in between; null when since the first load.</param>
    /// <param name="Changed">The same day, when another was there before; null when none was.</param>
    /// <param name="Before">The model before, when only one can be meant.</param>
    private sealed record Stay(Holder Now, DateOnly? Since, DateOnly? Changed, string? Before)
    {
        public static Stay Of(Holder now, Held last, IReadOnlyList<Holder> all)
        {
            var others = all.Where(h => h != now).ToList();

            // Seen after it and removed since: it has been this one again from the day the feed removed that.
            var after = others.SelectMany(h => h.Held).Where(h => h.Adds.Count > 0 && (last.LastAdd is null || h.LastAdd > last.LastAdd)).ToList();
            if (after.Count > 0)
            {
                var back = after.Max(h => h.Life.LastChange);
                return new Stay(now, back, back, Name(after.Where(h => h.Life.LastChange == back)));
            }

            // Otherwise from its first sighting after the last of any other.
            var before = others.SelectMany(h => h.Adds).Where(day => day < last.LastAdd).Select(day => (DateOnly?)day).Max();
            if (before is { } other)
            {
                var since = now.Adds.First(day => day > other);
                return new Stay(now, since, since, Name(others.SelectMany(h => h.Held).Where(h => h.Adds.Contains(other))));
            }

            if (now.InFirstLoad || now.Adds.Count == 0)
            {
                return new Stay(now, null, null, null);
            }

            var earlier = others.Where(h => h.InFirstLoad).SelectMany(h => h.Held).ToList();
            return new Stay(now, now.Adds[0], earlier.Count > 0 ? now.Adds[0] : null, Name(earlier));
        }

        private static string? Name(IEnumerable<Held> held) =>
            held.Select(h => h.Binding.Model).Distinct(StringComparer.Ordinal).ToList() is [var only] ? only : null;
    }
}
