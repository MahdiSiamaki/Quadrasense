namespace Sqm.Infrastructure.ClickHouse;

/// <summary>One consistent cut of the network, shared by the worker and the small daily read.</summary>
internal static class DailyPopulation
{
    // A replacement may keep the same date, sequence and counts. Its ledger write still changes.
    // Zero means the two calendars disagree, a write is unfinished, or there are no days yet.
    public static string Revision(string db) => $"""
        SELECT if(count() > 0 AND count() = uniqExact(s.data_date)
                  AND count() = (SELECT count() FROM {db}.binding_history_day FINAL)
                  AND countIf(h.state = 'done' AND h.events = s.rows_total AND s.rows_total > 0) = count(),
            toInt64(cityHash64(arraySort(groupArray((s.data_date, s.seq, s.added, s.removed, h.updated_at))),
                               (SELECT max(version_id) FROM {db}.tac_active FINAL))), 0)
        FROM {db}.agg_change_summary_daily AS s
        LEFT JOIN (SELECT * FROM {db}.binding_history_day FINAL) AS h ON h.data_date = s.data_date
        """;

    // An older delivery may have a larger sequence than the most recent date.
    public static string Head(string db) => $"""
        SELECT (SELECT max(data_date) FROM {db}.agg_change_summary_daily) AS day,
               toInt64(active_bindings) - toInt64(unknown_device_bindings)
               - toInt64(malformed_imei_bindings) - toInt64(invalid_imei_bindings) AS population
        FROM {db}.agg_kpi_daily
        WHERE seq = (SELECT max(seq) FROM {db}.mart_ready)
          AND seq = (SELECT argMax(seq, data_date) FROM {db}.agg_change_summary_daily)
        """;

    public static string Published(string db) => $"""
        SELECT points
        FROM {db}.agg_binding_population FINAL
        WHERE revision != 0 AND revision = ({Revision(db)})
          AND (points[-1].1, points[-1].2) IN ({Head(db)})
        """;

    public static string Rebuild(string db)
    {
        var excluded = AnalyticsSchema.NoHandset("imei", "substring(imei, 1, 8)", db + ".tac");
        return $$"""
            INSERT INTO {{db}}.agg_binding_population (singleton, built_at, revision, points)
            WITH changes AS (
                SELECT step.1 AS day, count() AS events,
                       sumIf(if(day = toDate(0), toInt64(step.2 = 1), step.3), eligible) AS delta,
                       countIf(has_tac AND step.2 = 1 AND step.3 = 0) AS repeated,
                       countIf(has_tac AND step.2 = 2 AND step.3 = 0) AS orphaned,
                       countIf(step.4) AS ambiguous
                FROM (
                    SELECT length(imei) = 14 AS has_tac, NOT {{excluded}} AS eligible,
                           arrayJoin(arrayZip(
                               arrayMap(e -> e.1, timeline),
                               arrayMap(e -> e.3, timeline),
                               arrayDifference(arrayMap(e -> toInt64(e.3 = 1), timeline)),
                               arrayMap((i, e) -> i > 1 AND timeline[i-1].1 = e.1 AND timeline[i-1].2 = e.2
                                        AND timeline[i-1].3 != e.3, arrayEnumerate(timeline), timeline)
                           )) AS step
                    FROM (
                        SELECT imei, arrayPushFront(arraySort(groupArrayArray(events)),
                               tuple(toDate(0), toUInt16(0), toUInt8(if(max(in_dump), 1, 2)))) AS timeline
                        FROM {{db}}.binding_history
                        GROUP BY msisdn, imsi, imei
                    )
                )
                GROUP BY day
            ), levels AS (
                SELECT day, events, ambiguous, repeated, orphaned, sum(delta) OVER (ORDER BY day) AS active
                FROM changes
            )
            SELECT 1, now64(6), {revision:Int64},
                   arraySort(groupArray((day, active, toInt64(repeated), toInt64(orphaned)))) AS series
            FROM levels
            LEFT JOIN {{db}}.agg_change_summary_daily AS s ON s.data_date = day
            WHERE day != toDate(0)
            HAVING count() = (SELECT count() FROM {{db}}.agg_change_summary_daily)
               AND countIf(events != s.rows_total OR ambiguous != 0 OR active < 0) = 0
               AND (series[-1].1, series[-1].2) IN ({{Head(db)}})
               AND {revision:Int64} = ({{Revision(db)}})
            """;
    }
}
