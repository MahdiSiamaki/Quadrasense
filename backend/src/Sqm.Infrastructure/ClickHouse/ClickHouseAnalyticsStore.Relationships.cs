using System.Globalization;
using Microsoft.Extensions.Logging;
using Sqm.Application.Abstractions;
using Sqm.Application.Planning;
using Sqm.Contracts.Lookup;

namespace Sqm.Infrastructure.ClickHouse;

/// <summary>
/// The relationships between a number, a SIM and a handset.
/// </summary>
/// <remarks>
/// <para>
/// The binding grain is <c>(msisdn, imsi, imei)</c>, so every one of these relationships is
/// already a fact in the data rather than something to be inferred - the work here is reaching it
/// from whichever of the three the caller happens to hold. Each direction reads the copy of
/// current state that is sorted for it: <c>binding_current</c> by MSISDN, <c>binding_by_imsi</c>
/// by IMSI, <c>binding_by_imei</c> by IMEI. All three are the same rows; picking the right one
/// turns a 315-million-row scan into a primary-key read.
/// </para>
/// <para>
/// <b>Handset pairing is the one thing here that is derived, and it is derived narrowly.</b> A
/// dual-SIM phone carries two IMEIs, one per radio, and nothing in the feed says which two belong
/// together. A pair is shown where the two IMEIs are at their model's own distance, the same phone
/// number has been on both, and the catalogue gives both one name. The distances are learned from the
/// network at every planning run (ADR-037; the evidence is docs/discovery/08-two-imeis-one-phone.md).
/// Each pair says which rule joined it, so a reader can tell what was measured from what is likely.
/// </para>
/// </remarks>
public sealed partial class ClickHouseAnalyticsStore
{
    [LoggerMessage(EventId = 1400, Level = LogLevel.Information,
        Message = "Relationship lookup on {Kind}: {Nodes} related identifiers in {ElapsedMs} ms")]
    private partial void LogRelationship(RelatedKind kind, int nodes, long elapsedMs);

    /// <summary>
    /// Largest number of bindings one identifier may pull back.
    /// </summary>
    /// <remarks>
    /// One SIM in this dataset carries 1,216 handsets. That is a real row and worth seeing, but
    /// an explorer is not the place to render it whole, and an unbounded read here is how one
    /// outlier becomes a slow page for everybody. The caller is told when the cap bit.
    /// </remarks>
    private const int MaxBindings = 500;

    /// <summary>
    /// How many handsets are checked for a physical pair.
    /// </summary>
    /// <remarks>
    /// Each handset contributes a candidate either side of it for every distance of its model - one for
    /// half the models, 27 for the one with most - so this bounds the width of one IN list against a
    /// table sorted by IMEI. Forty handsets is far past what a real subscriber has.
    /// </remarks>
    private const int MaxPairProbes = 40;

    /// <inheritdoc />
    public async Task<RelationshipGraph> GetRelationshipsAsync(
        RelatedKind kind, string identifier, RelationshipSections allowed, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(identifier);

        var (table, column, type) = kind switch
        {
            RelatedKind.Msisdn => ("sqm.binding_current", "msisdn", "UInt64"),
            RelatedKind.Imsi => ("sqm.binding_by_imsi", "imsi", "UInt64"),
            RelatedKind.Imei => ("sqm.binding_by_imei", "imei", "String"),
            _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown identifier."),
        };

        var sql = $$"""
            SELECT
                b.msisdn, b.imsi, b.imei, b.tac,
                coalesce(nullIf(t.brandName, ''), t.manufacturer) AS brand,
                t.marketingName, t.deviceType,
                b.active,
                b.last_change_date,
                {{AnalyticsSchema.RowHasNoHandset}} AS no_handset
            FROM {{table}} AS b FINAL
            LEFT JOIN sqm.tac AS t ON t.tac = b.tac
            WHERE b.{{column}} = {value:{{type}}}
            ORDER BY b.active DESC, b.msisdn, b.imsi, b.imei
            LIMIT {{MaxBindings + 1}}
            """;

        var parameters = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["value"] = identifier,
        };

        var result = await JsonQuery.ExecuteAsync(sql, parameters, ct).ConfigureAwait(false);

        var truncated = result.Rows.Count > MaxBindings;
        var rows = truncated ? result.Rows.Take(MaxBindings).ToList() : result.Rows;

        // A row with no handset is no binding (ADR-020), unless the handset is what was asked about.
        IReadOnlyList<System.Text.Json.JsonElement> bound = kind == RelatedKind.Imei
            ? rows
            : [.. rows.Where(r => ClickHouseJsonResult.Int32(r, 9) == 0)];

        // Accumulate each neighbour once, counting how many bindings reach it and how many of
        // those are still in force. A handset a subscriber used and replaced is still connected -
        // hiding it would answer a different question from the one being asked.
        var subscribers = new Dictionary<string, Accumulator>(StringComparer.Ordinal);
        var sims = new Dictionary<string, Accumulator>(StringComparer.Ordinal);
        var handsets = new Dictionary<string, Accumulator>(StringComparer.Ordinal);

        foreach (var row in bound)
        {
            var msisdn = ClickHouseJsonResult.UInt64(row, 0).ToString(CultureInfo.InvariantCulture);
            var imsi = ClickHouseJsonResult.UInt64(row, 1).ToString(CultureInfo.InvariantCulture);
            var imei = ClickHouseJsonResult.Text(row, 2) ?? string.Empty;
            var active = ClickHouseJsonResult.Int32(row, 7) == 1;
            var confirmed = ClickHouseJsonResult.Date(row, 8);

            Add(subscribers, msisdn, active, confirmed, null, null, null, null);
            Add(sims, imsi, active, confirmed, null, null, null, null);
            Add(handsets, imei, active, confirmed,
                ClickHouseJsonResult.NullIfEmpty(row, 3),
                ClickHouseJsonResult.NullIfEmpty(row, 4),
                ClickHouseJsonResult.NullIfEmpty(row, 5),
                ClickHouseJsonResult.NullIfEmpty(row, 6));
        }

        // The centre is not its own neighbour.
        _ = kind switch
        {
            RelatedKind.Msisdn => subscribers.Remove(identifier),
            RelatedKind.Imsi => sims.Remove(identifier),
            _ => handsets.Remove(identifier),
        };

        // A handset centre has no other handsets - every row is its own IMEI, just removed above -
        // and it is the one centre whose pair is asked about most. Gating on neighbours alone meant
        // a search by IMEI never looked: a Galaxy A51 in TAC 35446411 showed no pair until 2026-10-19,
        // while a search by its own number found its twin, the same serial in TAC 35446511.
        var paired = allowed.Handsets && (handsets.Count > 0 || kind == RelatedKind.Imei)
            ? await FindPairedHandsetsAsync(kind, identifier, handsets.Keys, bound, ct)
                .ConfigureAwait(false)
            : [];

        LogRelationship(kind, subscribers.Count + sims.Count + handsets.Count, result.ElapsedMs);

        var withheld = new List<string>(3);
        if (!allowed.Subscribers) withheld.Add("subscribers");
        if (!allowed.Sims) withheld.Add("sims");
        if (!allowed.Handsets) withheld.Add("handsets");

        return new RelationshipGraph(
            Centre: identifier,
            Kind: kind,
            Found: rows.Count > 0,
            Subscribers: allowed.Subscribers ? Materialise(subscribers, RelatedKind.Msisdn) : [],
            Sims: allowed.Sims ? Materialise(sims, RelatedKind.Imsi) : [],
            Handsets: allowed.Handsets ? Materialise(handsets, RelatedKind.Imei) : [],
            Paired: paired,
            Withheld: withheld,
            Truncated: truncated,
            ElapsedMs: result.ElapsedMs,
            RowsExamined: result.RowsRead);
    }

    /// <summary>
    /// Finds handsets that share a physical device with one of the handsets already found.
    /// </summary>
    /// <remarks>
    /// The rule is deliberately strict: the candidate must be where the model puts its second radio
    /// <em>and</em> must share a phone number with its partner. The position alone is not evidence -
    /// within one TAC roughly a quarter of serials are next to another live handset simply because the
    /// model sold well. It is the shared number that makes it a pair.
    /// </remarks>
    private async Task<IReadOnlyList<PairedHandset>> FindPairedHandsetsAsync(
        RelatedKind kind,
        string identifier,
        IEnumerable<string> handsets,
        IReadOnlyList<System.Text.Json.JsonElement> rows,
        CancellationToken ct)
    {
        // Which numbers reach each handset, and what model it is, from the rows already in hand -
        // no second read. The model matters because the twin-TAC candidate crosses a TAC boundary
        // on purpose, so "same marketing name" is what keeps that from reaching a different phone.
        var numbersByHandset = new Dictionary<string, HashSet<string>>(StringComparer.Ordinal);
        var modelByHandset = new Dictionary<string, string?>(StringComparer.Ordinal);

        foreach (var row in rows)
        {
            var imei = ClickHouseJsonResult.Text(row, 2) ?? string.Empty;
            var msisdn = ClickHouseJsonResult.UInt64(row, 0).ToString(CultureInfo.InvariantCulture);
            if (imei.Length != 14 || !imei.All(char.IsAsciiDigit)) continue;

            if (!numbersByHandset.TryGetValue(imei, out var set))
            {
                numbersByHandset[imei] = set = new HashSet<string>(StringComparer.Ordinal);
            }
            set.Add(msisdn);
            modelByHandset[imei] = ClickHouseJsonResult.NullIfEmpty(row, 5);
        }

        if (kind == RelatedKind.Imei && identifier.Length == 14)
        {
            numbersByHandset.TryAdd(identifier, [.. numbersByHandset.Values.SelectMany(v => v)]);
        }

        // A candidate may stand at a rule's distance from two of the handsets: it is tested against each.
        var probes = numbersByHandset.Keys.Take(MaxPairProbes).ToList();
        var (rules, oneImei) = await ReadPairRulesAsync(probes, ct).ConfigureAwait(false);
        probes.RemoveAll(imei => oneImei.Contains(imei[..8]));

        var found = new Dictionary<string, FoundPair>(StringComparer.Ordinal);
        await FindAtADistanceAsync(probes, rules, numbersByHandset, modelByHandset, found, ct).ConfigureAwait(false);
        await FindIphonesAsync(probes, rules, numbersByHandset, modelByHandset, found, ct).ConfigureAwait(false);

        return [.. found
            .Select(kv =>
            {
                var (rule, step) = kv.Value.Rule.Named;
                return new PairedHandset(
                    kv.Key, kv.Value.Model, kv.Value.Numbers, rule, kv.Value.Rule.Phones > 0 ? kv.Value.Rule.Phones : null, step);
            })
            .OrderByDescending(p => p.SharedSubscribers)
            .ThenBy(p => p.Imei, StringComparer.Ordinal)];
    }

    /// <summary>A handset's other IMEI: its model, the numbers seen on both, and the rule that joins them.</summary>
    private sealed record FoundPair(string? Model, int Numbers, ImeiPairRule Rule);

    /// <summary>The handsets at a rule's distance from one of the probes, on a number they share.</summary>
    private async Task FindAtADistanceAsync(
        IReadOnlyList<string> probes, IReadOnlyList<ImeiPairRule> rules, Dictionary<string, HashSet<string>> numbersByHandset,
        Dictionary<string, string?> modelByHandset, Dictionary<string, FoundPair> found, CancellationToken ct)
    {
        var candidates = new Dictionary<string, List<(string Imei, ImeiPairRule Rule)>>(StringComparer.Ordinal);
        foreach (var imei in probes)
        {
            foreach (var (partner, rule) in ImeiPairs.Candidates(imei, rules))
            {
                if (!candidates.TryGetValue(partner, out var origins))
                {
                    candidates[partner] = origins = [];
                }

                origins.Add((imei, rule));
            }
        }

        if (candidates.Count == 0)
        {
            return;
        }

        var list = string.Join(", ", candidates.Keys.Select((_, i) => $"{{p{i}:String}}"));
        var parameters = candidates.Keys.Select((candidate, i) => (Key: $"p{i}", Value: candidate))
            .ToDictionary(x => x.Key, x => x.Value, StringComparer.Ordinal);

        // A model GSMA gives one IMEI is never the other half either.
        var result = await JsonQuery.ExecuteAsync($$"""
            SELECT b.imei, b.msisdn, t.marketingName
            FROM sqm.binding_by_imei AS b FINAL
            LEFT JOIN sqm.tac AS t ON t.tac = b.tac
            WHERE b.imei IN ({{list}}) AND t.imeiQuantity != '1'
            LIMIT 5000
            """, parameters, ct).ConfigureAwait(false);

        foreach (var shared in result.Rows.GroupBy(row => ClickHouseJsonResult.Text(row, 0) ?? string.Empty, StringComparer.Ordinal))
        {
            if (!candidates.TryGetValue(shared.Key, out var origins)) continue;

            // A position without a shared number is not evidence. And both radios of one handset are the
            // same product, which the GSMA database says even when the two IMEIs sit in different TACs.
            var model = ClickHouseJsonResult.NullIfEmpty(shared.First(), 2);
            var numbers = shared.Select(row => ClickHouseJsonResult.UInt64(row, 1).ToString(CultureInfo.InvariantCulture)).ToHashSet(StringComparer.Ordinal);
            var partners = origins
                .Where(o => modelByHandset.GetValueOrDefault(o.Imei) is not { } origin || model is null
                    || string.Equals(origin, model, StringComparison.OrdinalIgnoreCase))
                .Select(o => (o.Rule, Shared: numbersByHandset[o.Imei].Where(numbers.Contains).ToList()))
                .Where(o => o.Shared.Count > 0)
                .ToList();
            if (partners.Count > 0)
            {
                found[shared.Key] = new FoundPair(
                    model, partners.SelectMany(o => o.Shared).Distinct(StringComparer.Ordinal).Count(), partners.MaxBy(o => o.Rule.Phones).Rule);
            }
        }
    }

    /// <summary>
    /// The other IMEI of each iPhone among the probes: two of one TAC on one number are one phone in about
    /// 95 of 100 cases, where the number has never held a third of it (ADR-037, Decision 3).
    /// </summary>
    private async Task FindIphonesAsync(
        IReadOnlyList<string> probes, IReadOnlyList<ImeiPairRule> rules, Dictionary<string, HashSet<string>> numbersByHandset,
        Dictionary<string, string?> modelByHandset, Dictionary<string, FoundPair> found, CancellationToken ct)
    {
        var byTac = rules.Where(r => r.Distance == 0).ToDictionary(r => r.Tac, StringComparer.Ordinal);
        var iphones = probes.Where(imei => byTac.ContainsKey(imei[..8])).ToHashSet(StringComparer.Ordinal);
        if (iphones.Count == 0)
        {
            return;
        }

        var result = await JsonQuery.ExecuteAsync("""
            SELECT pair[1], pair[2], count()
            FROM (
                SELECT b.msisdn, b.tac, arraySort(groupUniqArray(3)(b.imei)) AS pair
                FROM sqm.binding_current AS b FINAL
                WHERE b.msisdn IN {numbers:Array(UInt64)} AND b.tac IN {tacs:Array(String)} AND length(b.imei) = 14
                GROUP BY b.msisdn, b.tac
                HAVING length(pair) = 2
            )
            GROUP BY pair
            """,
            new Dictionary<string, string>(StringComparer.Ordinal)
            {
                ["numbers"] = "[" + string.Join(",", iphones.SelectMany(i => numbersByHandset[i]).Distinct(StringComparer.Ordinal).Take(MaxPairProbes)) + "]",
                ["tacs"] = "[" + string.Join(",", iphones.Select(i => i[..8]).Distinct(StringComparer.Ordinal).Select(tac => $"'{tac}'")) + "]",
            }, ct).ConfigureAwait(false);

        foreach (var row in result.Rows)
        {
            var (one, two) = (ClickHouseJsonResult.Text(row, 0) ?? string.Empty, ClickHouseJsonResult.Text(row, 1) ?? string.Empty);
            foreach (var (of, other) in new[] { (one, two), (two, one) })
            {
                if (iphones.Contains(of) && !found.ContainsKey(other))
                {
                    found[other] = new FoundPair(modelByHandset.GetValueOrDefault(of), ClickHouseJsonResult.Int32(row, 2), byTac[of[..8]]);
                }
            }
        }
    }

    /// <summary>
    /// The latest published planning run's rules for these handsets' TACs, whichever side of a pair they
    /// are, and those of the TACs that GSMA gives one IMEI.
    /// </summary>
    private async Task<(IReadOnlyList<ImeiPairRule> Rules, IReadOnlySet<string> OneImei)> ReadPairRulesAsync(
        IEnumerable<string> imeis, CancellationToken ct)
    {
        var tacs = imeis.Where(i => i.Length == 14 && i.All(char.IsAsciiDigit)).Select(i => i[..8]).Distinct(StringComparer.Ordinal).ToList();
        if (tacs.Count == 0)
        {
            return ([], new HashSet<string>());
        }

        var result = await JsonQuery.ExecuteAsync("""
            SELECT tac, other_tac, distance, phones
            FROM sqm.planning_imei_pair
            WHERE run_id = (SELECT max(run_id) FROM sqm.planning_run FINAL WHERE state = 'published')
              AND (tac IN {tacs:Array(String)} OR other_tac IN {tacs:Array(String)})
            UNION ALL
            SELECT tac, '', toUInt64(0), toUInt32(0) FROM sqm.tac WHERE tac IN {tacs:Array(String)} AND imeiQuantity = '1'
            """,
            new Dictionary<string, string>(StringComparer.Ordinal) { ["tacs"] = "[" + string.Join(",", tacs.Select(tac => $"'{tac}'")) + "]" },
            ct).ConfigureAwait(false);

        var rows = result.Rows.ToLookup(row => ClickHouseJsonResult.NullIfEmpty(row, 1) is null);
        return (
            [.. rows[false].Select(row => new ImeiPairRule(
                ClickHouseJsonResult.Text(row, 0) ?? "", ClickHouseJsonResult.Text(row, 1) ?? "",
                ClickHouseJsonResult.UInt64(row, 2), ClickHouseJsonResult.Int64(row, 3)))],
            rows[true].Select(row => ClickHouseJsonResult.Text(row, 0) ?? "").ToHashSet(StringComparer.Ordinal));
    }

    private static void Add(
        Dictionary<string, Accumulator> into, string value, bool active, DateOnly? confirmed,
        string? tac, string? brand, string? model, string? deviceType)
    {
        if (string.IsNullOrEmpty(value)) return;

        if (!into.TryGetValue(value, out var acc))
        {
            into[value] = acc = new Accumulator
            {
                Tac = tac, Brand = brand, MarketingName = model, DeviceType = deviceType,
            };
        }

        acc.Bindings++;
        if (active) acc.ActiveBindings++;
        if (confirmed is { } d && (acc.LastConfirmed is null || d > acc.LastConfirmed))
        {
            acc.LastConfirmed = d;
        }
    }

    private static IReadOnlyList<RelatedNode> Materialise(
        Dictionary<string, Accumulator> from, RelatedKind kind) =>
        [.. from
            .Select(kv => new RelatedNode(
                kv.Key, kind, kv.Value.Bindings, kv.Value.ActiveBindings, kv.Value.LastConfirmed,
                kv.Value.Tac, kv.Value.Brand, kv.Value.MarketingName, kv.Value.DeviceType))
            .OrderByDescending(n => n.ActiveBindings > 0)
            .ThenByDescending(n => n.LastConfirmed ?? DateOnly.MinValue)
            .ThenBy(n => n.Value, StringComparer.Ordinal)];

    private sealed class Accumulator
    {
        public int Bindings { get; set; }

        public int ActiveBindings { get; set; }

        public DateOnly? LastConfirmed { get; set; }

        public string? Tac { get; init; }

        public string? Brand { get; init; }

        public string? MarketingName { get; init; }

        public string? DeviceType { get; init; }
    }
}
