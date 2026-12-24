using Sqm.Application.Abstractions;
using Sqm.Application.Timeline;
using Sqm.Contracts.Lookup;
using Sqm.Domain.Identifiers;

namespace Sqm.Application.Lookup;

/// <summary>Reads what a number or a SIM is on now. For a lookup the caller has been allowed and that is audited.</summary>
public sealed class CurrentUseReader(ITimelineStore timelines, IDeviceAnalyticsStore store, TimelineOptions options)
{
    /// <summary>
    /// With more IMEIs than this, each stands for itself, as in the planning run: something that changes its
    /// IMEI, not a drawer of phones.
    /// </summary>
    private const int MaxImeisToPair = 200;

    /// <summary>The answer, or null when nothing is held or the binding history is not complete.</summary>
    /// <param name="centre">A number or a SIM.</param>
    /// <param name="digits">Which, complete.</param>
    /// <param name="reveal">Whether the caller may see whole identifiers.</param>
    /// <param name="ct">Cancellation token.</param>
    public async Task<CurrentUse?> GetAsync(TimelineCentre centre, string digits, bool reveal, CancellationToken ct)
    {
        // A history still being built misses days, and a day missed is a change missed.
        if (await timelines.GetReadinessAsync(ct).ConfigureAwait(false) != HistoryReadiness.Ready)
        {
            return null;
        }

        var stored = await timelines.GetAsync(centre, digits, options.MaxBindings, ct).ConfigureAwait(false);
        if (stored.Bindings.Count == 0 || await timelines.DataThroughAsync(ct).ConfigureAwait(false) is not { } asOf)
        {
            return null;
        }

        var imeis = stored.Bindings.Select(b => b.Imei).Distinct(StringComparer.Ordinal).ToList();
        var pairs = imeis.Count is > 1 and <= MaxImeisToPair
            ? await store.GetImeiPairRulesAsync(imeis, ct).ConfigureAwait(false)
            : ImeiPairRules.None;

        return CurrentUseBuilder.Build(centre, stored.Bindings, pairs, reveal ? imei => imei : IdentifierMask.Imei, asOf);
    }
}
