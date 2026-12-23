using Sqm.Contracts.Dashboard;

namespace Sqm.Infrastructure.ClickHouse;

/// <summary>
/// How many phones the handsets are, from the newest planning run (analytics migrations 039 and 040).
/// </summary>
/// <remarks>
/// Which two IMEIs are one phone is learned when the planning figures are built, an hour's work after a
/// delivery, so this figure is the run's and not the delivery's beside it. The Planning page reads the same
/// rows (<see cref="ClickHousePlanningReader"/>), so the two never tell a reader different things.
/// </remarks>
public sealed partial class ClickHouseAnalyticsStore
{
    private const string NewestPlanningRun =
        "(SELECT max(run_id) FROM sqm.planning_run FINAL WHERE state = 'published')";

    /// <summary>
    /// Adds the physical phones to a KPI row: the run's own figure for the whole network, or the chosen
    /// models' handsets less the pairs of which both sides are among them.
    /// </summary>
    private async Task<KpiSummary> WithPhysicalPhonesAsync(KpiSummary counted, DashboardFilter filter, CancellationToken ct)
    {
        // A number's prefix is not a property of a phone. A row with no handset is on no phone either,
        // counted or not, so that switch makes no difference here.
        if (!MartRouting.CanUseMart(filter))
        {
            return counted;
        }

        var f = FilterBuilder.ForTacMart(filter with { IncludeUnknownDevice = true });

        // Written for every run since migration 040, so a run without them has not counted phones.
        const string Kept = $"""
            FROM sqm.planning_summary FINAL WHERE run_id = {NewestPlanningRun} AND measure = 'phones'
            """;
        var sql = f.WhereClause == "1"
            ? $"SELECT count() = 2, sumIf(handsets, class = 1), sumIf(handsets, class = 2) {Kept}"
            : $"""
                WITH chosen AS (
                    SELECT b.tac AS tac
                    FROM (SELECT DISTINCT tac FROM sqm.planning_device_age WHERE run_id = {NewestPlanningRun}) AS b
                    LEFT JOIN sqm.tac AS t ON t.tac = b.tac
                    LEFT JOIN (SELECT * FROM sqm.tac_vendor_map FINAL) AS v ON v.raw_manufacturer = t.manufacturer
                    WHERE {f.WhereClause})
                SELECT
                    (SELECT count() = 2 {Kept}) AS counted,
                    (SELECT sum(handsets) FROM sqm.planning_device_age
                      WHERE run_id = {NewestPlanningRun} AND tac IN (SELECT tac FROM chosen)) AS imeis,
                    imeis - (SELECT sum(phones) FROM sqm.planning_phone_pair
                              WHERE run_id = {NewestPlanningRun}
                                AND tac IN (SELECT tac FROM chosen) AND other_tac IN (SELECT tac FROM chosen)) AS phones
                """;

        await using var connection = CreateConnection();
        await connection.OpenAsync(ct).ConfigureAwait(false);
        await using var command = CreateCommand(connection, sql);
        f.Bind(command);

        await using var reader = await command.ExecuteReaderAsync(ct).ConfigureAwait(false);
        if (!await reader.ReadAsync(ct).ConfigureAwait(false) || GetInt64(reader, 0) == 0)
        {
            return counted;
        }

        var (imeis, phones) = (GetInt64(reader, 1), GetInt64(reader, 2));
        return counted with
        {
            PhysicalPhones = phones,
            ImeisPerPhone = phones == 0 ? null : Math.Round((double)imeis / phones, 3),
        };
    }
}
