using Sqm.Application.Planning;
using Sqm.Contracts.Dashboards;
using Sqm.Contracts.Planning;

namespace Sqm.Application.Dashboards;

/// <summary>The network-planning widgets: the newest run, read as the Planning page reads it.</summary>
/// <remarks>
/// Every answer names its run, and the export's date is that run's: a planning run is built after a delivery
/// and may be a few days behind the cards beside it.
/// </remarks>
public sealed partial class DashboardWidgetDataLoader
{
    private const string PhonesOfARun = "Physical phones are of the newest planning run, which may be a few days behind the other figures.";
    private const string OfTheNewestRun = "Of the newest planning run, which may be a few days behind the rest of the dashboard.";
    private const string NoPlanningRun = "No planning run is published yet: the figures are built after a delivery, while nothing is being imported.";
    private const string NotCounted = "The newest planning run was built before this was counted. The next one counts it.";
    private const string ChangesOnly = "Changes, not people: a number that changed twice is counted twice.";

    /// <summary>The moves the Planning page asks for, of which a card shows the largest.</summary>
    private const int Moves = 50;

    private async Task<WidgetDataResult> PlanningClassesAsync(Config c, CancellationToken ct)
    {
        var view = c.Str("view") switch
        {
            "esim" => await RunViewAsync("esim", () => _planning.GetEsimAsync(null, PlanningFilter.None, ct)).ConfigureAwait(false) is { } esim
                ? new ClassView(esim, esim.Run, true, esim.Classes, esim.Trend)
                : null,
            "slots" => await RunViewAsync("slots", () => _planning.GetSlotsAsync(null, PlanningFilter.None, ct)).ConfigureAwait(false) is { } slots
                ? new ClassView(slots, slots.Run, slots.Built, slots.Classes, slots.Trend)
                : null,
            _ => await RunViewAsync("sunset", () => _planning.GetSunsetAsync(null, PlanningFilter.None, ct)).ConfigureAwait(false) is { } sunset
                ? new ClassView(sunset, sunset.Run, true, sunset.Classes, sunset.Trend)
                : null,
        };
        if (view is null)
        {
            return NotReady(NoPlanningRun, null);
        }

        if (!view.Built)
        {
            return NotReady(NotCounted, Data(("view", view.Answer)));
        }

        // The line over the deliveries when that is what the card draws, and the classes otherwise.
        var table = c.Str("display") == "chart"
            ? Table(
                ["Delivery", "Class", "Numbers", "Counting method"],
                [.. view.Trend.OrderBy(p => p.AsOfSequence).Select(p => Row(
                    p.AsOfDate, view.Classes.FirstOrDefault(k => k.Class == p.Class)?.Label ?? p.Class, p.Numbers, p.Method))],
                Full, "Every planning run that counted it. Two counting methods are not one series.")
            : Table(
                ["Class", "Numbers", "Percent of every number"],
                [.. view.Classes.Select(k => Row(k.Label, k.Numbers, k.SharePercent))],
                Full, "Every class. A number is in one of them.");
        return Done(Data(("view", view.Answer)), view.Run.AsOfDate, [NamesNobody, OfTheNewestRun], table);
    }

    /// <summary>What the three class views have in common, beside the answer the card is drawn from.</summary>
    private sealed record ClassView(
        object Answer, PlanningRunInfo Run, bool Built, IReadOnlyList<PlanningClassRow> Classes, IReadOnlyList<PlanningTrendPoint> Trend);

    private async Task<WidgetDataResult> PlanningIotAsync(Config c, CancellationToken ct)
    {
        if (await RunViewAsync("iot", () => _planning.GetIotAsync(null, PlanningFilter.None, ct)).ConfigureAwait(false) is not { } view)
        {
            return NotReady(NoPlanningRun, null);
        }

        // By the SIMs a device carried, the reader counts devices in the rows' first figure; the other two
        // splits are of the handsets that are such a device.
        var (heading, rows, bySims) = c.Str("split") switch
        {
            "exposure" => ("After a 2G and 3G switch-off", view.Exposure, false),
            "simRotation" => ("SIMs carried", view.SimRotation, true),
            _ => ("Device type", view.ByDeviceType, false),
        };
        long Count(PlanningBreakdownRow r) => bySims ? r.Numbers : r.Handsets;
        var total = rows.Sum(Count);

        return Done(
            Data(("view", view)), view.Run.AsOfDate, [NamesNobody, Estimated, OfTheNewestRun],
            Table(
                [heading, "Devices (estimated)", "Percent"],
                [.. rows.Select(r => Row(r.Label, Count(r), total == 0 ? 0 : Math.Round(100.0 * Count(r) / total, 2)))],
                Full, $"{view.Devices.Handsets} IoT / M2M devices, on {view.Devices.Numbers} numbers."));
    }

    private async Task<WidgetDataResult> PlanningLifecycleAsync(Config c, CancellationToken ct)
    {
        if (await RunViewAsync("lifecycle", () => _planning.GetLifecycleAsync(null, PlanningFilter.None, Moves, ct)).ConfigureAwait(false) is not { } view)
        {
            return NotReady(NoPlanningRun, null);
        }

        if (!view.Built)
        {
            return NotReady(NotCounted, Data(("view", view)));
        }

        var limit = c.Int("limit", 5);
        var moves = (c.Str("by") == "model" ? view.ModelMoves : view.VendorMoves).Take(limit).ToList();
        return Done(
            Data(("view", view)), view.Run.AsOfDate, [NamesNobody, ChangesOnly, OfTheNewestRun],
            Table(
                ["Kind of change", "From", "To", "Changes", "Percent of all changes"],
                [
                    .. view.Kinds.Select(k => Row(k.Label, null, null, k.Changes, k.SharePercent)),
                    .. moves.Select(m => Row("Every kind", m.From, m.To, m.Changes, null)),
                ],
                TopN, $"Every kind of change, and the {moves.Count} largest moves."));
    }

    private async Task<WidgetDataResult> PlanningBrandsAsync(Config c, CancellationToken ct)
    {
        var month = c.Str("period") == "month" ? "latest" : null;
        if (await RunViewAsync($"brands:{month}", () => _planning.GetBrandsAsync(null, month, ct)).ConfigureAwait(false) is not { } view)
        {
            return NotReady(NoPlanningRun, null);
        }

        if (!view.Built)
        {
            return NotReady(NotCounted, Data(("view", view)));
        }

        var limit = c.Int("limit", 8);
        var rows = view.Rows.Take(limit)
            .Select(b => Row(b.Brand, b.Left, b.Stayed, b.Left == 0 ? null : Math.Round(100.0 * b.Stayed / b.Left, 1), b.Gained, b.Lost, b.Net))
            .ToList();
        return Done(
            Data(("view", view)), view.Run.AsOfDate, [NamesNobody, ChangesOnly, OfTheNewestRun],
            Table(
                ["Brand", "Changed handset", "Stayed with the brand", "Stayed, percent", "Gained", "Lost", "Net"],
                rows, view.Rows.Count > limit ? TopN : Full,
                $"{(view.Month is { } m ? $"In {m}" : "In all months")}: {view.Changes} changes of handset with both brands known."));
    }

    /// <summary>
    /// A view of the newest run, read once for every card drawn from it. Null, no run, is an answer too, so
    /// what is remembered is a list of one.
    /// </summary>
    private async Task<T?> RunViewAsync<T>(string view, Func<Task<T?>> read)
        where T : class =>
        (await MemoAsync<IReadOnlyList<T?>>($"planning:{view}", async () => [await read().ConfigureAwait(false)]).ConfigureAwait(false))[0];
}
