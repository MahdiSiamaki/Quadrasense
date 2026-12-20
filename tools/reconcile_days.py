"""On-demand read-only import and dashboard reconciliation. Run between imports."""
import argparse
import subprocess


def read(command):
    return [line.split("\t") for line in subprocess.check_output(command, text=True).splitlines()]


def compare(committed, events, summary, history):
    days = set(committed) | set(events) | set(summary) | set(history)
    return {day: values for day in sorted(days)
            if None in (values := tuple(source.get(day) for source in (committed, events, summary, history)))
            or len(set(values)) != 1}


# Reproduce the retired raw-net chart at today's cutoff. An older delivery does not necessarily
# include all earlier dates and may predate a replacement or a catalogue change.
SERIES = """
WITH
    empty AS (SELECT data_date, sumIf(n,label='add') a, sumIf(n,label='remove') r
              FROM sqm.agg_change_daily WHERE tac='' GROUP BY data_date),
    days AS (SELECT s.seq AS seq, s.data_date AS d,
                    toInt64(added)-toInt64(a) AS adds, toInt64(removed)-toInt64(r) AS removes, adds-removes AS net
             FROM sqm.agg_change_summary_daily s LEFT JOIN empty USING (data_date)),
    history AS (SELECT seq,d,adds,removes,sum(net) OVER(ORDER BY d) AS dn FROM days),
    measured AS (SELECT seq, toInt64(active_bindings)-toInt64(unknown_device_bindings)
                     -toInt64(malformed_imei_bindings)-toInt64(invalid_imei_bindings) AS pop
                 FROM sqm.agg_kpi_daily WHERE seq IN (SELECT seq FROM sqm.mart_ready))
SELECT d, dn + argMaxIf(pop-dn, seq, pop>0) OVER () AS chart, pop, seq, adds, removes
FROM history LEFT JOIN measured USING (seq) ORDER BY d
"""

# The slow diagnostic is deliberately offline. Count real state transitions rather
# than raw labels, once per binding, in the same order as the importer's current fold.
# Match AnalyticsSchema.NoHandset and the active catalogue throughout the entire walk.
TRANSITIONS = """
SELECT change.1 AS day, sum(change.2) AS net,
       countIf(change.3=1) AS adds, countIf(change.3=2) AS removes,
       countIf(change.2=1) AS started, countIf(change.2=-1) AS ended,
       countIf(change.4) AS sameDate
FROM (
    SELECT arrayJoin(arrayZip(arrayMap(e -> e.1, timeline),
               arrayDifference(arrayMap(e -> toInt64(e.3=1), timeline)),
               arrayMap(e -> e.3,timeline),
               arrayMap((i, e) -> i>1 AND timeline[i-1].1=e.1, arrayEnumerate(timeline),timeline))) AS change
    FROM (
        SELECT arrayPushFront(arraySort(groupArrayArray(events)),
                 tuple(toDate(0),toUInt16(0),toUInt8(if(max(in_dump),1,2)))) AS timeline
        FROM sqm.binding_history
        WHERE length(imei)=14 AND (substring(imei,1,8) IN (SELECT tac FROM sqm.tac)
            OR (substring(imei,1,8)!='00000000'
                AND substring(imei,1,2) IN ('00','01','10','30','33','35','44','45','49','50','51','52','53','54','86','91','98','99')
                AND NOT (endsWith(imei,'0') AND substring(imei,1,7) IN (SELECT substring(tac,2,7) FROM sqm.tac))))
        GROUP BY msisdn, imsi, imei
    )
)
GROUP BY day ORDER BY day
"""


def reconstruct(calendar, transitions):
    """Use the opening state directly so the closing KPI check is independent."""
    values = {row[0]: row for row in transitions}
    if len(values) != len(transitions) or set(values) - set(calendar) - {"1970-01-01"}:
        raise ValueError("Unexpected transition dates")
    opening = values.pop("1970-01-01", None)
    active = int(opening[2]) if opening else 0
    levels = {}
    for day in sorted(calendar):
        if day in values:
            active += int(values[day][1])
        levels[day] = active
    return levels


def walk(series, transitions):
    exact = {}
    anchor = max((int(seq), day) for day, _, measured, seq in series if int(measured))
    current = 0
    # The initial dump's 30-day window is not a population. Anchor the two
    # walks to the very same measured point, then compare their increments.
    for day, chart, measured, seq in series:
        current += transitions.get(day, 0)
        exact[day] = current
    offset = next(int(p) for d, _, p, _ in series if d == anchor[1]) - exact[anchor[1]]
    return {day: int(chart) - (exact[day] + offset) for day, chart, _, _ in series}


def explain(daily, events):
    """Compare increments after the peak up to the shared anchor. No identifier leaves the engine."""
    series = [row[:4] for row in daily]
    totals = {day: tuple(map(int, values)) for day, *values in events}
    if len(totals) != len(events) or set(totals) - {row[0] for row in daily}:
        raise ValueError("Unexpected transition dates")
    # Days without any qualifying handset still belong on the calendar.
    gaps = walk(series, {day: values[0] for day, values in totals.items()})
    peak = max(gaps, key=lambda day: abs(gaps[day]))
    anchor = max((int(seq), day) for day, _, measured, seq in series if int(measured))[1]
    lo, hi = sorted((peak, anchor))
    chart = next(int(row[1]) for row in daily if row[0] == peak)
    rows = [row for row in daily if lo < row[0] <= hi]
    raw = sum(int(row[4]) - int(row[5]) for row in rows)
    eligible = effective = repeated_add = repeated_remove = same_day = 0
    for day, *_ in rows:
        net, adds, removes, starts, ends, ties = totals.get(day, (0,) * 6)
        if net != starts - ends or adds < starts or removes < ends:
            raise ValueError("Inconsistent transition counts")
        eligible += adds - removes
        effective += net
        repeated_add += adds - starts
        repeated_remove += removes - ends
        same_day += ties
    if (effective - raw) * (1 if anchor >= peak else -1) != gaps[peak]:
        raise ValueError("Daily increments do not explain the gap")
    return gaps, dict(peak=peak, chart=chart, projection=chart - gaps[peak], anchor=anchor,
                      days=len(rows), file_net=raw, eligible_net=eligible, state_net=effective,
                      redundant_adds=repeated_add, redundant_removes=repeated_remove, same_day_pairs=same_day)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--postgres", default="sqm-postgres")
    parser.add_argument("--clickhouse", default="sqm-clickhouse")
    parser.add_argument("--deep", action="store_true", help="read the entire binding history in key order")
    args = parser.parse_args()
    pg = ["docker", "exec", "-e", "PGOPTIONS=-cdefault_transaction_read_only=on", args.postgres,
          "psql", "-XAt", "-F", "\t", "-v", "ON_ERROR_STOP=1", "-U", "sqm", "-d", "sqm", "-c"]
    ch = ["docker", "exec", args.clickhouse, "clickhouse-client", "--readonly=1", "--max_threads=1",
          "--max_memory_usage=800000000", "--optimize_aggregation_in_order=1",
          "--aggregation_in_order_max_block_bytes=8388608", "--max_block_size=8192", "--query"]

    def counts(query):
        rows = read(ch + [query])
        result = {d: int(n) for d, n in rows}
        if len(result) != len(rows):
            raise ValueError("More than one summary per day")
        return result

    jobs = read(pg + ["""
        SELECT business_date,rows_committed FROM imports.import_job
        WHERE source_code='SQM' AND is_effective AND business_date IS NOT NULL
              AND status IN ('COMPLETED','PARTIALLY_COMPLETED') ORDER BY business_date
    """])
    committed = {d: int(n) for d, n in jobs}
    if not committed or len(committed) != len(jobs):
        raise ValueError("Expected one effective completed import per day")
    events = counts("SELECT data_date,count() FROM sqm.binding_event GROUP BY data_date")
    summary = counts("SELECT data_date,rows_total FROM sqm.agg_change_summary_daily")
    history = counts("SELECT data_date,events FROM sqm.binding_history_day FINAL WHERE state='done'")
    issues = compare(committed, events, summary, history)
    print(f"days={len(jobs)} committed={sum(committed.values())} events={sum(events.values())} mismatches={len(issues)}")
    for day, values in issues.items():
        print(day, "committed/events/summary/history", *values)
    if issues:
        return 1
    series = read(ch + [SERIES])
    gaps = {d: int(chart)-int(measured) for d, chart, measured, *_ in series if int(measured)}
    anchor = max((int(seq), day) for day, _, measured, seq, *_ in series if int(measured))
    print(f"legacy raw-net comparison: dated measurements={len(gaps)} anchor gap={gaps[anchor[1]]} "
          f"largest historical gap={max(map(abs, gaps.values()))}")
    if args.deep:
        transitions = read(ch + [TRANSITIONS])
        levels = reconstruct(committed, transitions)
        last = max(levels)
        kpi = next(int(row[2]) for row in series if row[0] == last)
        print(f"closing state={levels[last]} closing KPI={kpi}")
        if last != anchor[1] or levels[last] != kpi:
            return 1
        if read(ch + ["EXISTS TABLE sqm.agg_binding_population"]) == [["1"]]:
            published = counts("""
                SELECT point.1, point.2 FROM
                (SELECT arrayJoin(points) AS point FROM sqm.agg_binding_population FINAL)
            """)
            differences = {day for day in levels.keys() | published.keys() if levels.get(day) != published.get(day)}
            print(f"stored population days={len(published)} mismatches={len(differences)}")
            if differences:
                return 1
        else:
            print("migration 038 absent, stored population not checked")
        dated = [row for row in transitions if row[0] != "1970-01-01"]
        differences, detail = explain(series, dated)
        print(" ".join(f"{key}={value}" for key, value in detail.items()))
        print(f"current-cutoff days={len(differences)} "
              f"largest raw vs state gap={max(map(abs, differences.values()))} "
              f"days differing={sum(bool(n) for n in differences.values())}")
    return int(gaps[anchor[1]] != 0)


if __name__ == "__main__":
    raise SystemExit(main())
