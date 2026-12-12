# Monitoring

Open **Monitoring** in the sidebar. Audit-only readers land on **Audit log**.
Existing bookmarks to `/settings/audit` redirect to `/monitoring/audit`. Security
settings, backup reporting, the SIEM forwarder and integrity checks keep their
existing policies. The new views use the authenticated application API. The
readiness, liveness and Prometheus endpoints are unchanged.

| Page | Permission | What to look for |
| --- | --- | --- |
| Health monitor | `system.admin` | Pressure on the API instance, its storage and the two application databases |
| Performance analytics | `system.admin` | Five to sixty minutes of API process and memory samples |
| Operational logs | `system.admin` | Matched HTTP requests, slow responses and service warnings or errors |
| Audit log | `audit.view` | Durable, append-only user and import activity with the existing integrity banner |
| System inventory | `system.admin` | Runtime, build, storage and database versions for documentation |

## Reading the numbers

Each API process samples every 15 seconds. Only the most recent 240 samples
remain in memory. An API restart starts a new series. Behind a load balancer
the next refresh may come from a different replica. The monitoring pages make
no claim about total cluster capacity. Manual refresh reads the latest samples
and checks the databases again. A hidden tab does not need to poll.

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

1. Filter **Operational logs** by source, status, severity or method. A slow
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
4. Both log downloads additionally require `data.export`. CSV is UTF-8 with
   a BOM and uses the existing spreadsheet escaping. JSON keeps typed fields.
   File timestamps are UTC. Downloads are audited with source, format and
   row count. The audit download reads all matching records in one statement
   at export time, up to 10,000. Narrow a larger result. An operational
   download uses the selected event IDs and fails if any have expired.
   Handle files as sensitive operational records.

The short-lived diagnostic view keeps 1,000 matched API requests, excluding
its own monitoring group, plus 250 application and ASP.NET diagnostic warnings
or errors per process. No raw URL, query, body, session token, formatted
message or stack trace is copied into that buffer. Restart and eviction remove
only these in-memory observations. The database audit history, service stdout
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
