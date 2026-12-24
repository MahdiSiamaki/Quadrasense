using System.Globalization;
using Microsoft.Extensions.Options;
using Sqm.Application.Quality;
using Sqm.Domain.Quality;

namespace Sqm.Infrastructure.ClickHouse;

/// <summary>Reads the per-day feed-quality counts.</summary>
/// <remarks>
/// Through <see cref="ClickHouseJsonQuery"/>, so the read is read-only on the server. Table names
/// are unqualified and resolve against the connection string's database, which is what lets the
/// tests point it at a scratch database.
/// </remarks>
public sealed class ClickHouseFeedQualityStore : IFeedQualityReader
{
    private readonly ClickHouseJsonQuery _query;

    /// <summary>Creates the store over the analytics connection.</summary>
    public ClickHouseFeedQualityStore(IOptions<ClickHouseOptions> options, IHttpClientFactory httpClientFactory)
    {
        ArgumentNullException.ThrowIfNull(options);
        _query = new ClickHouseJsonQuery(options.Value.ConnectionString, httpClientFactory);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<FeedQualityDay>> GetDaysAsync(
        DateOnly? fromDate, DateOnly? toDate, CancellationToken ct)
    {
        // One row per day, about 240 a year: nothing here needs a budget.
        const string Sql = """
            SELECT data_date, rows_total, sims_total, unknown_device_rows, malformed_imei_rows,
                   unknown_tac_rows, shifted_imei_rows, multi_number_sims, multi_number_sim_rows,
                   tac_version_id
            FROM dq_daily FINAL
            WHERE data_date >= {from:Date} AND data_date <= {to:Date}
            ORDER BY data_date
            """;

        var result = await _query.ExecuteAsync(Sql, new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["from"] = (fromDate ?? new DateOnly(1970, 1, 1)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            ["to"] = (toDate ?? new DateOnly(2100, 1, 1)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        }, ct).ConfigureAwait(false);

        return [.. result.Rows.Select(row => new FeedQualityDay(
            Date: ClickHouseJsonResult.Date(row, 0) ?? default,
            Rows: ClickHouseJsonResult.Int64(row, 1),
            Sims: ClickHouseJsonResult.Int64(row, 2),
            UnknownDeviceRows: ClickHouseJsonResult.Int64(row, 3),
            MalformedImeiRows: ClickHouseJsonResult.Int64(row, 4),
            UnknownTacRows: ClickHouseJsonResult.Int64(row, 5),
            ShiftedImeiRows: ClickHouseJsonResult.Int64(row, 6),
            MultiNumberSims: ClickHouseJsonResult.Int64(row, 7),
            MultiNumberSimRows: ClickHouseJsonResult.Int64(row, 8),
            TacVersionId: ClickHouseJsonResult.Int32(row, 9)))];
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<FileFigures>> GetFilesAsync(DateOnly? toDate, CancellationToken ct)
    {
        // The day tables the dashboards chart, so a day cannot measure one thing here and another there. A day
        // whose checks were not run yet has no share of malformed IMEIs, and is left out.
        const string Sql = """
            SELECT f.data_date, f.rows_total, f.added, q.unknown_device_rows, q.malformed_imei_rows,
                   s.msisdn_changed, h.msisdn_changed
            FROM (SELECT data_date, rows_total, added FROM agg_change_summary_daily FINAL WHERE data_date <= {to:Date}) AS f
            INNER JOIN (SELECT data_date, unknown_device_rows, malformed_imei_rows FROM dq_daily FINAL) AS q ON q.data_date = f.data_date
            LEFT JOIN (SELECT data_date, msisdn_changed FROM agg_sim_change_daily FINAL) AS s ON s.data_date = f.data_date
            LEFT JOIN (SELECT data_date, msisdn_changed FROM agg_device_change_daily FINAL) AS h ON h.data_date = f.data_date
            ORDER BY f.data_date
            """;

        var result = await _query.ExecuteAsync(Sql, new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["to"] = (toDate ?? new DateOnly(2100, 1, 1)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        }, ct).ConfigureAwait(false);

        return [.. result.Rows.Select(row => new FileFigures(
            Date: ClickHouseJsonResult.Date(row, 0) ?? default,
            Rows: ClickHouseJsonResult.Int64(row, 1),
            Added: ClickHouseJsonResult.Int64(row, 2),
            NoHandsetRows: ClickHouseJsonResult.Int64(row, 3),
            MalformedRows: ClickHouseJsonResult.Int64(row, 4),
            SimChanges: ClickHouseJsonResult.Int64(row, 5),
            HandsetChanges: ClickHouseJsonResult.Int64(row, 6)))];
    }
}
