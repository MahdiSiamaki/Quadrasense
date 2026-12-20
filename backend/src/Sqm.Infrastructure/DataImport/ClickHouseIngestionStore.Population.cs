using System.Globalization;
using Sqm.Infrastructure.ClickHouse;

namespace Sqm.Infrastructure.DataImport;

public sealed partial class ClickHouseIngestionStore
{
    /// <inheritdoc />
    public async Task RefreshPopulationAsync(CancellationToken ct)
    {
        if (await ScalarAsync($"SELECT count() FROM {_database}.agg_change_summary_daily", ct)
                .ConfigureAwait(false) == 0)
        {
            return; // Initial dump only. There is no dated population to draw.
        }

        var published = $"SELECT count() FROM ({DailyPopulation.Published(_database)})";
        if (await ScalarAsync(published, ct).ConfigureAwait(false) == 1)
        {
            return;
        }

        var revision = await ScalarAsync(DailyPopulation.Revision(_database), ct).ConfigureAwait(false);
        if (revision is null or 0
            || await ScalarAsync($"SELECT count() FROM ({DailyPopulation.Head(_database)})", ct)
                .ConfigureAwait(false) != 1)
        {
            throw new InvalidOperationException("The history, daily summaries and latest ready KPI are not at one cutoff.");
        }

        // Stream one key at a time in the history's physical order. The first state is the
        // dump flag. A repeated label has a difference of zero. Only the file counts retain it.
        await ExecuteHttpAsync(DailyPopulation.Rebuild(_database), new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["param_revision"] = revision.Value.ToString(CultureInfo.InvariantCulture),
            ["optimize_aggregation_in_order"] = "1",
            ["aggregation_in_order_max_block_bytes"] = "8388608",
            ["max_block_size"] = "8192",
            ["wait_end_of_query"] = "1",
        }, ct).ConfigureAwait(false);

        if (await ScalarAsync(published, ct).ConfigureAwait(false) != 1)
        {
            throw new InvalidOperationException(
                "Daily population withheld. Check for changed inputs, ambiguous events, incomplete history or a KPI mismatch.");
        }
    }
}
