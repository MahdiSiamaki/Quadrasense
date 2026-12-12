# ADR-035: Monitoring history in PostgreSQL

**Status:** Accepted, 2026-12-13.
**Decided by:** the owner, on 2026-12-12 and 13: operational logs are kept in the database for good and survive a
restart, and the resource history is not limited to one hour. Where and how was chosen here, from measurements.
What each page shows and how to read it: [monitoring.md](../operations/monitoring.md).

## What is kept

| Table | One row | How often |
|---|---|---|
| `ops.monitor_event` | an API request - route template, method, status, time taken - or a warning or error of the service | as they happen |
| `ops.monitor_sample` | the API's processor, memory and threads, and the space on each disk it uses | every 15 s, 5,760 a day for each running API |

No route value, query string, message or stack trace is stored, and no user: a template cannot carry a subscriber's
number. Who did what stays in the audit trail, which the request's identifier leads to.

## PostgreSQL, not ClickHouse

Both were already there. ClickHouse would scan faster and store less, but monitoring matters most when ClickHouse is
the part in trouble: on the laptop and the department VM it carries every import, merge and dashboard. PostgreSQL also
brings what these rows need without more work: the append-only grant of the audit trail (the application may insert and
read, never change or delete), the nightly backup, and one transaction for each batch, which makes a repeated write
harmless.

**What it costs**, measured on 2026-12-13 in a 768 MB `postgres:17.11` container with a year of data - 2.1 million
readings and 3 million events, about 8,200 requests a day:

| | Rows | Size with indexes | For each row |
|---|---|---|---|
| Events | 3.0 million | 1.23 GB | 440 bytes |
| Readings | 2.1 million | 0.96 GB | 488 bytes |

Nothing expires, by the owner's decision. The health page shows the size, so growth is seen rather than discovered.

## Disk figures are columns, not only JSON

A server has a varying number of disks, so a reading keeps them as a JSON array. The first version also answered the
charts from that array, unpacking it for every row. On the same year of data:

| Chart | From the JSON | From a column |
|---|---|---|
| Fullest disk, 1 day | 0.15 s | 8 - 17 ms |
| Fullest disk, 30 days | 4.5 - 4.6 s | 0.2 - 0.3 s |
| Fullest disk, 90 days | 12.6 - 15.1 s | 0.7 - 1.0 s |
| Free space for the originals, 90 days | 9.2 - 13.6 s | 0.8 - 0.9 s |

At that rate a custom range of a year needs 34 to 41 s, and a database call is given 30. The three figures the charts read
are now worked out once, when the row is written. The array stays, because a reading not kept cannot be had later.

## How long the pages take

The application's own code against the same data, each asked twice, in two or three rounds:

| Asked for | Time |
|---|---|
| Processor time, 1 hour / 1 day | 4 - 7 ms / 9 - 41 ms |
| Processor time, 30 days / 90 days | 0.3 - 1.5 s / 0.8 - 3.3 s |
| Events, 1 day / 30 days | 10 - 61 ms / 0.3 - 0.5 s |
| Events, 90 days (740,000) | 0.7 - 3.7 s |
| Events, the whole archive (3 million) | 1.5 - 2.8 s |
| The same, searching for a word | 4.9 - 6.2 s |
| The health page's archive figures | 1 - 19 ms |

Every chart also reads the period before the chosen one, to compare with it, so 90 days reads 180. Left out of the
table: 2 to 3 s for the first call of each round, which also opened the connection, and one first read of 30 days that
took 11.6 s while a build and a browser were using the same disk.

**A window wider than a day does not refresh by itself.** A 90-day chart has one point for every 4.5 hours, so reading
it again every 15 seconds would show nothing new and keep PostgreSQL busy for as long as the tab stayed open.

## What was not built

- **Summaries by the hour**, which would make years as quick as days. A second set of tables and a job to fill them, for
  ranges that take a few seconds today. Worth it when an installation passes several years or runs several APIs.
- **Expiry.** The owner chose to keep everything.
