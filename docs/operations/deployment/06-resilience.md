# Resilience runbook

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
keys under a single-thread budget. It compares raw label increments with
effective state transitions at one catalogue cutoff. Both series end at
the same measured population. A historical delivery may predate backfills
or corrections. The earlier raw net is an estimate. Investigate discrepancies
before deciding on a rebuild. No command here rewrites a mart or an import.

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
