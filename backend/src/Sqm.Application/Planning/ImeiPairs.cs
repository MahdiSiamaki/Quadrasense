using System.Globalization;

namespace Sqm.Application.Planning;

/// <summary>
/// A model's rule for the two IMEIs of its phones, learned from the network at every planning run
/// (ADR-037): the higher IMEI is this far above the lower.
/// </summary>
/// <param name="Tac">The lower IMEI's TAC.</param>
/// <param name="OtherTac">The higher IMEI's; the same when both are in one TAC.</param>
/// <param name="Distance">Higher IMEI less lower, as numbers; 0 for an iPhone, whose two are at no fixed distance.</param>
/// <param name="Phones">The different phones it was learned from; 0 for an iPhone, and for the two general rules.</param>
public sealed record ImeiPairRule(string Tac, string OtherTac, ulong Distance, long Phones)
{
    /// <summary>
    /// The rule's name, and the number its sentence needs: how far apart the two serial numbers are.
    /// </summary>
    public (string Rule, int? Step) Named
    {
        get
        {
            if (Distance == 0)
            {
                return ("iphone", null);
            }

            if (Phones == 0)
            {
                return ("general", null);
            }

            // The serial numbers' own distance: what is left once the TACs' is taken off.
            var serials = (long)Distance - ((TacNumber(OtherTac) - TacNumber(Tac)) * ImeiPairs.SerialsPerTac);
            return Tac == OtherTac
                ? serials == 1 ? ("nextSerial", null) : ("step", (int)serials)
                : serials == 0 ? ("twinTac", null) : ("twinStep", (int)Math.Abs(serials));
        }
    }

    private static long TacNumber(string tac) => long.Parse(tac, NumberStyles.None, CultureInfo.InvariantCulture);
}

/// <summary>What the numbers of a planning run showed of one distance between two IMEIs of a model.</summary>
/// <param name="Tac">The lower IMEI's TAC.</param>
/// <param name="OtherTac">The higher IMEI's.</param>
/// <param name="Distance">Higher IMEI less lower.</param>
/// <param name="Phones">The different phones that showed it.</param>
/// <param name="Odd">
/// Of those, the phones whose lower IMEI sits in an odd stretch, when the TAC's serials are cut into
/// stretches of <paramref name="Distance"/>. 0 between two TACs.
/// </param>
public sealed record LearnedImeiPair(string Tac, string OtherTac, ulong Distance, long Phones, long Odd);

/// <summary>Whether an IMEI alone says where its phone's other one is: <c>planning_imei_pair.side</c>.</summary>
public enum ImeiPairSide
{
    /// <summary>It does not: several distances, or lower IMEIs on either side.</summary>
    Unknown = 0,

    /// <summary>It does: by the TAC, or the lower IMEIs are in the even stretches.</summary>
    Even = 1,

    /// <summary>It does: the lower IMEIs are in the odd stretches.</summary>
    Odd = 2,
}

/// <summary>Which IMEIs are one phone, by the rules of a planning run (ADR-037).</summary>
public static class ImeiPairs
{
    internal const long SerialsPerTac = 1_000_000;

    /// <summary>
    /// A rule stands for a model when it has this share of the phones seen of both its TACs, and of the
    /// phones on it this share have their lower IMEI on the same side. Learned on half of the evidence and
    /// tried on the other, the IMEI it names was the phone's in 99.95% of cases (migration 040).
    /// </summary>
    private const double Main = 0.98;

    /// <summary>TAC + 100 with the six-digit serial untouched, as an IMEI offset.</summary>
    private const ulong TwinTacOffset = 100_000_000;

    /// <summary>
    /// Where a handset's other radio would be: at each distance learned for its model, above it or below.
    /// </summary>
    /// <remarks>
    /// A TAC with no rule keeps the two general ones - the next serial, and a TAC a hundred higher with the
    /// same serial. An iPhone's TAC has a rule and no distance, so no place to look: which of a number's
    /// IMEIs is its other one is read from the number.
    /// </remarks>
    public static IEnumerable<(string Imei, ImeiPairRule Rule)> Candidates(string imei, IReadOnlyList<ImeiPairRule> rules)
    {
        ArgumentNullException.ThrowIfNull(imei);
        ArgumentNullException.ThrowIfNull(rules);
        return Look(imei, rules);
    }

    /// <summary>
    /// The phone each of a number's IMEIs is, named by one IMEI of it. The same reading as the planning
    /// run's: an IMEI is another's second where a rule puts the two at their model's distance and that
    /// other is not itself a second; an iPhone's two are taken two by two in the order the number held them.
    /// </summary>
    /// <param name="held">The number's IMEIs, in the order it held them.</param>
    /// <param name="rules">The rules of their TACs.</param>
    /// <param name="oneImei">
    /// The TACs GSMA gives one IMEI: never a pair. The run asks this of the higher IMEI alone, which can matter to
    /// at most 17 of 74.6 million numbers (2026-10-31).
    /// </param>
    public static IReadOnlyDictionary<string, string> PhoneOf(
        IReadOnlyList<string> held, IReadOnlyList<ImeiPairRule> rules, IReadOnlySet<string> oneImei)
    {
        ArgumentNullException.ThrowIfNull(held);
        ArgumentNullException.ThrowIfNull(rules);
        ArgumentNullException.ThrowIfNull(oneImei);

        var all = held.Distinct(StringComparer.Ordinal).ToList();
        var known = all.ToHashSet(StringComparer.Ordinal);
        var below = all.ToDictionary(
            i => i,
            i => i.Length < 8 || oneImei.Contains(i[..8])
                ? []
                : Look(i, rules).Select(c => c.Imei)
                    .Where(c => string.CompareOrdinal(c, i) < 0 && known.Contains(c) && !oneImei.Contains(c[..8])).ToList(),
            StringComparer.Ordinal);

        // A first is another's lower partner and has none of its own.
        var firsts = below.Values.SelectMany(b => b).Where(i => below[i].Count == 0).ToHashSet(StringComparer.Ordinal);
        var phones = all.ToDictionary(i => i, i => below[i].Find(firsts.Contains) ?? i, StringComparer.Ordinal);

        var iphones = rules.Where(r => r.Distance == 0).Select(r => r.Tac).ToHashSet(StringComparer.Ordinal);
        foreach (var model in all.Where(i => i.Length == 14 && iphones.Contains(i[..8])).GroupBy(i => i[..8], StringComparer.Ordinal))
        {
            foreach (var pair in model.Chunk(2))
            {
                phones[pair[^1]] = pair[0];
            }
        }

        return phones;
    }

    /// <summary>
    /// What a run keeps of each rule beside the rule: whether it says which side the other IMEI is on, and
    /// the chunk its models are looked up in. Models that rules join are in one chunk, and the chunks are
    /// made even by the phones seen of them.
    /// </summary>
    public static IReadOnlyList<(LearnedImeiPair Rule, ImeiPairSide Side, int Chunk)> Plan(IReadOnlyList<LearnedImeiPair> rules, int chunks)
    {
        ArgumentNullException.ThrowIfNull(rules);
        ArgumentOutOfRangeException.ThrowIfLessThan(chunks, 1);

        var phones = new Dictionary<string, long>(StringComparer.Ordinal);
        var group = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var rule in rules)
        {
            foreach (var tac in new HashSet<string>(StringComparer.Ordinal) { rule.Tac, rule.OtherTac })
            {
                phones[tac] = phones.GetValueOrDefault(tac) + rule.Phones;
                group.TryAdd(tac, tac);
            }

            group[GroupOf(rule.OtherTac)] = GroupOf(rule.Tac);
        }

        string GroupOf(string tac)
        {
            while (group[tac] != tac)
            {
                tac = group[tac];
            }

            return tac;
        }

        var held = new long[chunks];
        var chunkOf = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var joined in rules.GroupBy(r => GroupOf(r.Tac), StringComparer.Ordinal)
                     .OrderByDescending(g => g.Sum(r => r.Phones)).ThenBy(g => g.Key, StringComparer.Ordinal))
        {
            var chunk = Array.IndexOf(held, held.Min());
            held[chunk] += joined.Sum(r => r.Phones);
            chunkOf[joined.Key] = chunk;
        }

        return [.. rules.Select(r => (r, SideOf(r, phones), chunkOf[GroupOf(r.Tac)]))];
    }

    private static ImeiPairSide SideOf(LearnedImeiPair rule, Dictionary<string, long> phones)
    {
        if (rule.Phones < Main * phones[rule.Tac] || rule.Phones < Main * phones[rule.OtherTac])
        {
            return ImeiPairSide.Unknown;
        }

        if (rule.Tac != rule.OtherTac || rule.Phones - rule.Odd >= Main * rule.Phones)
        {
            return ImeiPairSide.Even;
        }

        return rule.Odd >= Main * rule.Phones ? ImeiPairSide.Odd : ImeiPairSide.Unknown;
    }

    private static IEnumerable<(string Imei, ImeiPairRule Rule)> Look(string imei, IReadOnlyList<ImeiPairRule> rules)
    {
        if (imei.Length != 14 || !ulong.TryParse(imei, NumberStyles.None, CultureInfo.InvariantCulture, out var value))
        {
            yield break;
        }

        var tac = imei[..8];
        var own = rules.Where(r => r.Tac == tac || r.OtherTac == tac).ToList();
        if (own.Count == 0)
        {
            own = [new(tac, tac, 1, 0), new(tac, TacAt(value + TwinTacOffset), TwinTacOffset, 0)];
            if (value >= TwinTacOffset)
            {
                own.Add(new(TacAt(value - TwinTacOffset), tac, TwinTacOffset, 0));
            }
        }

        foreach (var rule in own.Where(r => r.Distance > 0))
        {
            // Each side only into the rule's own TAC: serial 999999 is next to a different model.
            if (rule.Tac == tac && Format(value + rule.Distance) is { } higher
                && higher.StartsWith(rule.OtherTac, StringComparison.Ordinal))
            {
                yield return (higher, rule);
            }

            if (rule.OtherTac == tac && value >= rule.Distance && Format(value - rule.Distance) is { } lower
                && lower.StartsWith(rule.Tac, StringComparison.Ordinal))
            {
                yield return (lower, rule);
            }
        }
    }

    private static string TacAt(ulong imei) => (imei / (ulong)SerialsPerTac).ToString("D8", CultureInfo.InvariantCulture);

    /// <summary>A 14-digit IMEI, or null when the arithmetic left that range.</summary>
    private static string? Format(ulong value)
    {
        var text = value.ToString(CultureInfo.InvariantCulture);
        return text.Length <= 14 ? text.PadLeft(14, '0') : null;
    }
}
