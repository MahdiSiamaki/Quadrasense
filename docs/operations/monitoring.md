# Monitoring

Open **Monitoring** in the sidebar. Audit-only readers land on **Audit log**.
Existing bookmarks to `/settings/audit` redirect to `/monitoring/audit`. Security
settings, backup reporting, the SIEM forwarder and integrity checks keep their
existing policies. The new views use the authenticated application API. The
readiness, liveness and Prometheus endpoints are unchanged.

| Page | Permission | What to look for |
| --- | --- | --- |
| Health monitor | `system.admin` | Pressure on the API instance, its storage and the two application databases |
| Performance analytics | `system.admin` | Historical CPU, memory, process and disk measurements with previous-period comparison |
| Operational logs | `system.admin` | Matched HTTP requests, slow responses and service warnings or errors |
| Audit log | `audit.view` | Durable, append-only user and import activity with the existing integrity banner |
| System inventory | `system.admin` | Runtime, build, storage and database versions for documentation |

## Recording and upgrades

Before starting the upgraded API, apply operational migration
`032_monitoring_history.sql` and its matching grants file. See
[Running the system](running-the-system.md#4-grants-and-the-first-administrator).
The application role can insert and read observations. Keep both
`ops.monitor_event` and `ops.monitor_sample` in the PostgreSQL backup.
There is no automatic expiry. Capacity planning should include 5,760
samples per continuously running API per day and the actual request and
warning volumes: about 1 GB a year for one API's samples and 440 bytes for
each event, indexes included ([ADR-035](../adr/ADR-035-monitoring-history.md)). **Monitoring archive** on the health page shows each table's
size including indexes and the earliest and latest observation times across
all API runs. A database owner can also check approximate row counts.

```sql
SELECT relname, n_live_tup AS estimated_rows,
       pg_size_pretty(pg_total_relation_size(relid)) AS including_indexes
FROM pg_stat_user_tables
WHERE schemaname = 'ops' AND relname IN ('monitor_event', 'monitor_sample');
```

`Monitoring:RecordingEnabled=false` stops the recording and keeps the live
figures. The tests' hosts set it, because they run against the development
database and nothing here is ever deleted.

Committed rows survive API and database restarts. Earlier in-memory data
cannot be reconstructed. Each API process gets a new ID at startup and
samples every 15 seconds even with the browser closed. The health snapshot
keeps a separate live tail of 240 samples from the process serving the request.

The health page shows the most recent database write, pending queue, retry
state and dropped count for this process. A background writer batches up to
256 observations. During a database outage it retries the same IDs with a
delay increasing from one to thirty seconds. Replaying a committed batch
does not duplicate it. The queue holds 16,384 waiting observations. Once
full it rejects new observations so logging cannot block API requests.
Orderly shutdown drains accepted work while PostgreSQL is reachable. A
forced stop, a shutdown deadline or a database outage at shutdown can lose
uncommitted observations. Allow the API to stop before stopping PostgreSQL.

## Choosing a time range

Analytics opens on the last hour and operational logs on the last day.
Choose a rolling window from five minutes to 90 days or apply custom local
dates and times, including older intervals. Persian dates use the Jalali
calendar. The final minute is included. The API uses an inclusive UTC start
and an exclusive end. **Entire archive** searches the operational log across
all recorded dates. Narrow the period first on a busy installation.

By default both pages combine samples or events from all API runs sharing
the database. **Current API run only** follows the process handling the
request, which may change behind a load balancer. Overlapping replicas
contribute individual readings, so their average describes the observations
and does not measure total cluster capacity. A hidden tab does not need to poll.
A window of a day or less can refresh by itself. Anything wider is read again
on **Refresh** only.

## Reading the numbers

The chart uses at most 480 equal time buckets, starting at the selected
boundary. Each shows the mean and peak, and for free space the mean and the
lowest. Empty intervals remain gaps.
Summary figures use individual readings, including zeroes. The previous
average covers the equally long interval immediately before the selection.
The first and last observation times help identify incomplete coverage.
**Export trend** saves each populated bucket with the metric, UTC start,
interval length, minimum, average, maximum and count.

- CPU measures the change in API process CPU time per elapsed second, divided
  by the logical processors the runtime sees. The first interval has no rate.
  The working set includes resident memory outside the managed heap. Managed
  bytes are an estimate without forcing a collection.
- Windows supplies available physical memory. Linux uses the visible memory
  controller limit and current usage when constrained, otherwise MemTotal and
  MemAvailable. File cache the kernel can take back (`inactive_file`) is not
  counted as used, as in `docker stats`: an upload fills it, and counting it
  read 99% on a container using 3%. The GC budget is a separate runtime figure.
- The API directory and original-file root may share one volume. Windows also
  lists local fixed drives. Linux reports the relevant visible mounts. A
  configured but missing originals directory gives no reading. Used capacity
  includes space unavailable to the process. The display warns at 85 percent
  usage and marks 95 percent critical. These are visual thresholds only.
- Each database check reads the selected database and visible catalogue under
  a five-second cancellation budget. Time includes the query. PostgreSQL
  reports database size and visible base tables outside system schemas.
  ClickHouse reports bytes of active parts and non-temporary catalogue entries.
  Parts exclude inactive files and logs, so this figure cannot tell how much
  disk space remains on a remote database server.
- Percentiles use the nearest rank among observed values. Missing values are
  excluded. The process history is sampled independently of browser refresh.

## Investigating an event

1. Filter **Operational logs** by time, kind, source, status, severity or method.
   Search for an event ID, a trace or correlation ID, a route template, an
   exception type or an event code. Select a top source to isolate it.
   Summary counts and top sources include all matching pages. Paging freezes
   the time window. Refresh to return to the newest results. A slow
   request took at least one second. The latency percentile covers filtered
   HTTP requests only. Expand a row to distinguish its server request ID
   from the correlation header. A client disconnect is shown as 499.
2. Follow the request to **Audit log** if entitled. The audit context uses
   the server trace identifier. Some requests produce no audit entry. The
   imported record and identity events still come from `audit.event_log`.
3. Narrow by account ID, exact recorded username, source IP, action,
   category or result. Search also matches target and entry IDs. Dates follow
   the reader's local calendar from midnight through the entire last day.
   Choose **Apply filters** before exporting. A click on a known actor filters
   by account ID, even if a username changed. Account details need `user.view`.
4. Both log downloads and the chart export also require `data.export`. CSV is UTF-8 with
   a BOM and uses the existing spreadsheet escaping. JSON keeps typed fields.
   File timestamps are UTC. Downloads are audited with source, format and
   row count. Each log download reads the full matching selection at export
   time, up to 10,000 records. Narrow a larger result. Late arrivals within
   the selected window can appear in the export after the page was loaded.
   Handle files as sensitive operational records.

The archive records matched API requests outside the monitoring group and
warnings, errors and critical events from the application and ASP.NET
diagnostics. It stores route templates and selected metadata. Raw URLs,
query strings, request bodies, session tokens, formatted messages and stack
traces stay out of these tables. The database audit history, service stdout
and existing SIEM delivery continue independently.

## Documenting the installation

**System inventory** searches by property or value and downloads the entire
inventory in Markdown or JSON, including capture time. Database versions
come from live connections. SDK, framework target and C# language setting
come from the API build. The target framework's C# version is shown separately
when the build uses `latest`. Node.js and the UI packages describe the toolchain
that built the deployed bundle. Java is not a dependency of this application.
No installed-program scan runs on the host. Inventory files contain internal
versions and catalogue names. Keep them within the deployment's approved
documentation environment.
