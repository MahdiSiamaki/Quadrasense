"""Read-only, aggregate-only checks before considering mart rebuilds or merge settings."""
import argparse
from datetime import date

from reconcile_days import read


def change_query(day, key):
    """Group in sorting-key order. An addition must be absent from the entire removal set."""
    table = {"imei": "agg_device_change_daily", "imsi": "agg_sim_change_daily"}[key]
    return f"""
    WITH toDate('{day.isoformat()}') AS d
    SELECT (SELECT msisdn_changed FROM sqm.{table} WHERE data_date=d),
           countIf(before), countIf(after), countIf(before AND NOT after), countIf(after AND NOT before)
    FROM (
        SELECT notEmpty(r) AND NOT hasAll(r, a) AS before,
               notEmpty(r1) AND NOT hasAll(r1, a1) AS after
        FROM (
            SELECT msisdn,
                   groupArrayIf({key}, label='add') AS a,
                   groupArrayIf({key}, label='remove') AS r,
                   groupArrayIf({key}, label='add' AND imei!='000000') AS a1,
                   groupArrayIf({key}, label='remove' AND imei!='000000') AS r1
            FROM sqm.binding_event WHERE data_date=d GROUP BY msisdn
        )
    )"""


def impact(query, start, end):
    if start > end:
        raise ValueError("Reversed date range")
    days = query(f"""SELECT data_date FROM sqm.agg_change_summary_daily
                     WHERE data_date BETWEEN '{start}' AND '{end}' ORDER BY data_date""")
    if not days or len({d for d, in days}) != len(days):
        raise ValueError("Expected distinct published days")
    totals = {}
    for value, in days:
        day = date.fromisoformat(value)
        for key in ("imsi", "imei"):
            result, = query(change_query(day, key))
            stored, before, after, lost, gained = map(int, result)
            if stored != before or before - lost + gained != after:
                raise ValueError(f"{day} {key} baseline or decomposition mismatch")
            group = (value[:7], key)
            counts = totals.setdefault(group, [0] * 5)
            totals[group] = [a + b for a, b in zip(counts, (1, before, after, lost, gained))]
    return totals


def current(query):
    # Both reads use the same physical table. Discard the result if its parts changed.
    parts = """SELECT count(), sum(rows), sum(bytes_on_disk), groupBitXor(cityHash64(name))
               FROM system.parts WHERE active AND database='sqm' AND table='binding_current'"""
    first, = query(parts)
    (keys,), = query("SELECT count() FROM sqm.binding_current FINAL")
    last, = query(parts)
    if first != last or not int(first[0]) or int(first[1]) < int(keys):
        raise ValueError("No stable parts. Repeat in a quiet window.")
    return int(first[0]), int(first[1]), int(keys), int(first[1]) - int(keys), int(first[2])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--clickhouse", default="sqm-clickhouse")
    parser.add_argument("--changes", type=date.fromisoformat, nargs=2, metavar=("FROM", "TO"))
    parser.add_argument("--current", action="store_true", help="full FINAL scan, run between imports")
    args = parser.parse_args()
    client = ["docker", "exec", args.clickhouse, "clickhouse-client", "--readonly=1", "--max_threads=1",
              "--max_memory_usage=800000000", "--max_bytes_before_external_group_by=300000000",
              "--optimize_aggregation_in_order=1", "--aggregation_in_order_max_block_bytes=8388608",
              "--max_block_size=8192", "--query"]

    def query(sql):
        return read(client + [sql])

    print("lifecycle inserts in local query log: month, samples, peak bytes, max rows read", flush=True)
    for row in query("""SELECT toYYYYMM(event_date), count(), max(memory_usage), max(read_rows)
                        FROM system.query_log WHERE type='QueryFinish' AND query_kind='Insert'
                        AND has(tables, 'sqm.planning_tenure') AND positionCaseInsensitive(query,'planning_tenure') > 0
                        GROUP BY 1 ORDER BY 1"""):
        print(*row, flush=True)
    if args.changes:
        print("month key days number-days before/without-000000/lost/gained", flush=True)
        for group, values in sorted(impact(query, *args.changes).items()):
            print(*group, *values, flush=True)
    if args.current:
        print("parts versions keys superseded bytes", *current(query), flush=True)


if __name__ == "__main__":
    main()
