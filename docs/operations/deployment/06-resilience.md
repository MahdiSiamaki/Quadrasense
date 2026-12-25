# Resilience runbook

## Daily population

Apply analytics migration `038_daily_population.sql` through `Sqm.Migrator`.
It creates an empty summary and leaves historical data untouched. Once the history,
day summaries and dashboard KPI are current, run the following in a quiet window.

```sh
dotnet run --project backend/src/Sqm.Ingestion -- --refresh-population
```

This initial build reads the full ordered binding history once. A repeat with the
same verified inputs skips the scan. Normal daily imports, late files, replacements
and catalogue changes use the dashboard rebuild automatically. A manual repair of
the history or the day summaries needs the command above after the repair. If the
KPI itself is stale, use `--refresh-dashboard` instead, which also builds the series.

The API reads the small summary. While deployment is in progress, an installation
without migration 038 can show only the latest matching KPI point. Once the table
exists, a missing or stale generation leaves the estimates and no-change counts
unavailable. Daily file totals remain readable. Check unfinished history days,
the latest delivery by date, catalogue activation and the KPI before retrying.
Never offset a mismatch to force the last point to agree.

## Reconciliation after imports

Run `python -B tools/reconcile_days.py` from the checkout between imports.
Set `--postgres` and `--clickhouse` to the respective container names if
different from development. It compares effective completed SQM jobs,
including partial successes, with actual event counts, summary rows and
finished history days. Any unexplained date, incomplete day or count mismatch
returns a nonzero exit. The original bulk-load ledger was derived from the
events themselves. A clean comparison cannot certify the original file
in that case. Check the original manifest independently.

Use `--deep` in a quiet window. The full history scan groups ordered binding
keys under a single-thread budget. It starts from the opening flags, checks the closing
state against the KPI and compares every stored population point if migration 038
is installed. A mismatch fails the check. The separate diagnostic reproduces the
old file-net estimate anchored at that same KPI. A historical delivery may predate
backfills or corrections. Reconciliation never rewrites a mart or an import.

Read `peak` as the day of the largest absolute difference and `projection` as a
reconstruction, not a measured total. Between the earlier date (exclusive) and
the later one (inclusive), compare these increments in chronological order.

- `file_net` counts daily file labels with a nonempty TAC.
- `eligible_net` counts event labels with the same handset and catalogue rules
  as the state reconstruction.
- `state_net` follows a number, SIM and handset as a single binding. An add
  while active or a removal while inactive contributes zero. The difference
  from `eligible_net` is redundant removals minus redundant additions.

The initial extract covers a window of time. A reclassification, a missing day
or multiple events on one date can affect the reconstruction. Inspect
`same_day_pairs` and the input coverage before treating it as historical fact.

### Interpreting a discrepancy

With the 31 October 2026 KPI as the common anchor, the largest difference was
12,214,109 bindings on 7 May. The 166 delivered dates after that day illustrate
why a complete import can still give two answers.

| Rule | Net over the interval |
|---|---:|
| Daily chart events | −5,013,513 |
| Events with a common handset rule | −4,975,499 |
| Changes of binding state | +7,200,596 |

The common rule accounts for 38,014 of the difference. Under that rule,
29,537,833 removals found an inactive binding and 17,361,738 additions found
an active one. Their net effect explains the remaining 12,176,095. No binding
in that interval had two qualifying events on the same day. These figures
describe a reconstruction at one cutoff, not a headcount or a loss of records.
The retired chart gave 115,473,375 on 7 May. The rebuilt state was 103,259,266.
Both ended at 110,459,862 on 31 October. Comparing the old estimate with snapshots
made at earlier cutoffs answers a different question.

### Validation on the 268 delivered days

The independent opening count was 116,999,932 eligible bindings. The replay reached
the closing KPI without an offset. All 268 published levels and both daily counts
of ineffective events matched the independent queries. The raw-net estimate differed
on 267 days. Across all dates, activity included 31,683,388 additions while active
and 32,780,952 removals while inactive. Their combined 64,464,340 events are already
included in additions and removals.

For example, on 31 October the file held 4,390,765 adds and 3,307,585 removes with
a TAC. Of those, 10,593 adds and 102,062 removes were ineffective. The catalogue
rule retained 4,382,538 adds and 3,300,288 removes, including 10,569 ineffective
adds and 101,506 ineffective removes. Hence 4,371,969 starts and 3,198,782 ends
raised the estimated population by 1,173,187, from 109,286,675 to 110,459,862.
The file net for that day was 1,083,180.

The rebuild SQL took 936 seconds with a peak of 481 MiB on the development engine.
On the department VM it ran after the first two imports that had it (2026-12-21): 1,374
and 1,473 seconds, at 617 and 638 MiB. It published 298 days there.
It read the physical history table and wrote one aggregate row to an isolated
database. Running the worker against the already verified result took 1.4 seconds.
Budget the full pass after a change. Keep the table in binding-key order and check
the query plan before substituting a view for it.

## Maintenance measurements

- `python -B tools/measure_marts.py` reports completed lifecycle inserts visible
  in this engine's local query log by month. A missing month is unknown.
  Use `--changes YYYY-MM-DD YYYY-MM-DD` for an inclusive range of published
  daily files. Each day is checked against the existing SIM and handset marts.
  Totals count number-days. Removing just the placeholder can both suppress
  and reveal changes, so both directions are reported.
- Run `--current` separately in a quiet window. This scans the full current
  table with FINAL and rejects a changed set of parts. Replaced versions are
  a count of rows. A merge's space or time cost cannot be inferred from that
  count alone.
- `python -B tools/check_originals.py` counts legacy absolute paths marked
  present. Add `--folder` and a trusted local directory of unpacked originals
  on Python 3.11 or newer for a size and SHA-256 comparison of its direct files.
  Duplicates, missing matches, invalid hashes and read errors need review.
  The tool neither moves data nor changes the ledger.

## Mounted secrets and rotation

Set `SQM_SECRET_DIR` to a trusted read-only directory specific to the process.
Each API or worker filename is a configuration key with double underscores
between sections. Examples include `Postgres__ConnectionString`,
`ClickHouse__ConnectionString`, `Auth__TwoStep__SecretKey` and
`Auth__TwoStep__PreviousSecretKeys__0`. Use successive indexes for older
keys. File values override ordinary configuration at startup. Never publish
the directory, its contents or a Compose rendering containing secrets.
Remove corresponding environment values when adopting files. The existing
Compose defaults still use environment values. Database images and grant
scripts have their own credential settings.

The migrator reads files named for its environment variables, including
`SQM_POSTGRES_CONNECTION`, `SQM_CLICKHOUSE_CONNECTION`, `SQM_TWO_STEP_KEY`
and `SQM_PREVIOUS_TWO_STEP_KEYS` (comma-separated). A command-line connection
takes precedence. One-time restore codes still come from the operator.

Deploy support for reading multiple keys everywhere first. Distribute the
new key as an alternate reader on every replica before switching writers.
Then make it current everywhere and keep the old key in the previous list.
Restart the processes on each change. Retain the protected old keys for
historical audit verification, inactive authenticators and old backups.
Only successful authenticator verification moves a secret to the current
key. Recovery codes do not migrate it. Audit verification selects a key
by the recorded ID. Never edit historical seals. Test a new enrolment,
an old authenticator, rejection of a repeated code and a complete chain
verification before closing the rotation window.

**The backup key** (`SQM_BACKUP_KEY`, ADR-042) is simpler: only the backup and
restore scripts read it, and a new one counts for the backups made from then on.
Every older backup still needs the key it was made with, so keep that until the
last of them is gone - a week with seven kept, and for ever in the archive below,
which deletes nothing. To restore an older one, put its key back into `.env` for
that one command. Without its key nobody can open a backup, not even its owner:
keep the key where the backups are not, and where somebody will find it.

## Daily offsite copy and quarterly rehearsal

Disabled by default. Obtain an approved, encrypted, access-controlled remote
filesystem with same-filesystem atomic renames and hard links. Reserve space
for daily full analytics copies and a local scratch restore. Snapshots have
no automatic deletion. Agree on capacity, retention and monitoring of the
timer with infrastructure before enabling. Keep secrets in a separate vault.

1. Prepare a dedicated mount and an empty `incoming` directory writable by
   the ClickHouse service UID. Place a `.approved` marker on the mounted
   filesystem. Set `SQM_ARCHIVE_ROOT` to that mount and `SQM_COMPOSE_DIR`
   to the current release's Compose directory in the root-owned
   `/etc/quadrasense/archive.conf`. Use absolute paths.
2. Include `archive.yaml` **alongside** `compose.yaml` on every deployment
   of this stack, including automated upgrades. Set the Compose file list
   in deployment configuration. Supply the same archive root to Compose.
   Only the ClickHouse inbox is mounted in a running service. Check the
   mounted configuration and privileges before enabling the timer.
3. In a separate rehearsal environment run `bash backup/archive.sh daily`
   from the Compose directory with the mount configured. The job requires
   Docker Compose, Bash, GNU utilities, util-linux and rsync on the host.
   It verifies a dump less than 25 hours old, takes a native analytics
   backup, copies originals and verifies checksums before publishing
   `latest`. Schedule after the operational dump in a quiet import window.
   An encrypted dump is copied as it is, and its key never is.
   The stores have separate cutoffs. Reconcile imports after restoration.
4. After verification install the optional service and timer under
   `deploy/compose/backup` with systemd. The default is 02:00 UTC daily.
   Change the timer with a systemd override. Monitor job failures and the
   age of the latest verified directory independently of the database.
5. The first successful copy each UTC quarter runs a restore. A failed
   rehearsal retries on the next daily run. To repeat on demand, use
   `bash backup/archive.sh drill`. Both restores use disposable containers
   with networking disabled. Originals are verified against their manifest.
   Check the quarterly receipt and record elapsed time and space. This
   rehearsal excludes integration credentials, grants and external delivery.
   Production restore still requires the separate authorised procedure.

## Compatible migrations

Leave `SQM_COMPATIBLE_MIGRATION` unset for ordinary upgrades. For a reviewed
release whose migrations remain safe with the previous API and worker, set
it to that exact release SHA in the deployment process. The release script
runs the migrator to completion before service replacement, then retains
the regular startup gate. Never use this for a destructive change or one
that requires exclusive access. Rehearse on an isolated copy first.
