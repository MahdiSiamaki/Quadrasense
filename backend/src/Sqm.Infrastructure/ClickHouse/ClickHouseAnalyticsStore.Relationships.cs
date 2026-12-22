using System.Globalization;
using Microsoft.Extensions.Logging;
using Sqm.Application.Abstractions;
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
            if (imei.Length != 14) continue;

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
        var rules = await ReadPairRulesAsync(probes, ct).ConfigureAwait(false);
        var candidates = new Dictionary<string, List<string>>(StringComparer.Ordinal);
        foreach (var imei in probes)
        {
            foreach (var partner in PartnerCandidates(imei, rules))
            {
                if (!candidates.TryGetValue(partner, out var origins))
                {
                    candidates[partner] = origins = [];
                }

                origins.Add(imei);
            }
        }

        if (candidates.Count == 0)
        {
            return [];
        }

        var list = string.Join(", ", candidates.Keys.Select((_, i) => $"{{p{i}:String}}"));
        var parameters = new Dictionary<string, string>(StringComparer.Ordinal);
        var index = 0;
        foreach (var candidate in candidates.Keys)
        {
            parameters[$"p{index++}"] = candidate;
        }

        var sql = $$"""
            SELECT b.imei, b.msisdn, t.marketingName
            FROM sqm.binding_by_imei AS b FINAL
            LEFT JOIN sqm.tac AS t ON t.tac = b.tac
            WHERE b.imei IN ({{list}})
            LIMIT 5000
            """;

        var result = await JsonQuery.ExecuteAsync(sql, parameters, ct).ConfigureAwait(false);

        var shared = new Dictionary<string, (HashSet<string> Numbers, string? Model)>(
            StringComparer.Ordinal);

        foreach (var row in result.Rows)
        {
            var candidate = ClickHouseJsonResult.Text(row, 0) ?? string.Empty;
            var msisdn = ClickHouseJsonResult.UInt64(row, 1).ToString(CultureInfo.InvariantCulture);
            var model = ClickHouseJsonResult.NullIfEmpty(row, 2);

            // A position without a shared number is not evidence. And both radios of one handset are the
            // same product, which the GSMA database says even when the two IMEIs sit in different TACs.
            if (!candidates.TryGetValue(candidate, out var origins)) continue;
            if (!origins.Exists(origin => numbersByHandset[origin].Contains(msisdn)
                && (modelByHandset.GetValueOrDefault(origin) is not { } originModel || model is null
                    || string.Equals(originModel, model, StringComparison.OrdinalIgnoreCase))))
            {
                continue;
            }

            if (!shared.TryGetValue(candidate, out var entry))
            {
                shared[candidate] = entry = (new HashSet<string>(StringComparer.Ordinal), model);
            }
            entry.Numbers.Add(msisdn);
        }

        return [.. shared
            .Select(kv => new PairedHandset(kv.Key, kv.Value.Model, kv.Value.Numbers.Count))
            .OrderByDescending(p => p.SharedSubscribers)
            .ThenBy(p => p.Imei, StringComparer.Ordinal)];
    }

    /// <summary>TAC + 100 with the six-digit serial untouched, as an IMEI offset.</summary>
    private const ulong TwinTacOffset = 100_000_000;

    /// <summary>A model's rule: its phones' higher IMEI is this far above the lower (ADR-037).</summary>
    internal sealed record PairRule(string Tac, string OtherTac, ulong Distance);

    /// <summary>
    /// The latest published planning run's rules for these handsets' TACs, whichever side of a pair they are.
    /// </summary>
    private async Task<IReadOnlyList<PairRule>> ReadPairRulesAsync(IReadOnlyCollection<string> imeis, CancellationToken ct)
    {
        var tacs = imeis.Where(i => i.Length == 14).Select(i => i[..8]).Distinct(StringComparer.Ordinal).ToList();
        if (tacs.Count == 0)
        {
            return [];
        }

        var list = string.Join(", ", tacs.Select((_, i) => $"{{t{i}:String}}"));
        var parameters = tacs.Select((tac, i) => (Key: $"t{i}", Tac: tac)).ToDictionary(x => x.Key, x => x.Tac, StringComparer.Ordinal);

        var result = await JsonQuery.ExecuteAsync($$"""
            SELECT tac, other_tac, distance
            FROM sqm.planning_imei_pair
            WHERE run_id = (SELECT max(run_id) FROM sqm.planning_run FINAL WHERE state = 'published')
              AND (tac IN ({{list}}) OR other_tac IN ({{list}}))
            """, parameters, ct).ConfigureAwait(false);

        return [.. result.Rows.Select(row => new PairRule(
            ClickHouseJsonResult.Text(row, 0) ?? "", ClickHouseJsonResult.Text(row, 1) ?? "", ClickHouseJsonResult.UInt64(row, 2)))];
    }

    /// <summary>
    /// Where a handset's other radio would be: at each distance learned for its model, above it or below.
    /// </summary>
    /// <remarks>
    /// A TAC with no rule keeps the two general ones - the next serial, and a TAC a hundred higher with the
    /// same serial. An iPhone's TAC has a rule and no distance, so an iPhone has no candidate: what can be
    /// said of its second IMEI is likely, not shown.
    /// </remarks>
    internal static IEnumerable<string> PartnerCandidates(string imei, IReadOnlyList<PairRule> rules)
    {
        if (imei.Length != 14 || !ulong.TryParse(imei, NumberStyles.None, CultureInfo.InvariantCulture, out var value))
        {
            yield break;
        }

        var tac = imei[..8];
        var own = rules.Where(r => r.Tac == tac || r.OtherTac == tac).ToList();
        if (own.Count == 0)
        {
            own = [new(tac, tac, 1), new(tac, TacAt(value + TwinTacOffset), TwinTacOffset)];
            if (value >= TwinTacOffset)
            {
                own.Add(new(TacAt(value - TwinTacOffset), tac, TwinTacOffset));
            }
        }

        foreach (var rule in own.Where(r => r.Distance > 0))
        {
            // Each side only into the rule's own TAC: serial 999999 is next to a different model.
            if (rule.Tac == tac && Format(value + rule.Distance) is { } higher
                && higher.StartsWith(rule.OtherTac, StringComparison.Ordinal))
            {
                yield return higher;
            }

            if (rule.OtherTac == tac && value >= rule.Distance && Format(value - rule.Distance) is { } lower
                && lower.StartsWith(rule.Tac, StringComparison.Ordinal))
            {
                yield return lower;
            }
        }
    }

    private static string TacAt(ulong imei) => (imei / 1_000_000).ToString("D8", CultureInfo.InvariantCulture);

    /// <summary>A 14-digit IMEI, or null when the arithmetic left that range.</summary>
    private static string? Format(ulong value)
    {
        var text = value.ToString(CultureInfo.InvariantCulture);
        return text.Length <= 14 ? text.PadLeft(14, '0') : null;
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
