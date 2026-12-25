# ADR-029: The system watching itself - metrics, security notices, verified backups

**Status:** Accepted, 2026-11-27.
**Decided by:** MCI's red lines FR-NSM-204/00 §2-1 row 10 (monitoring) and §2-4 row 2 (backups, coordinated
with the infrastructure team), and the owner on 2026-11-26: every security mechanism of Ganjineh, the red
lines first; a backup job in the stack - scheduled, verified, kept N, alerts - whose restore needs an
authenticator code. Phase 3 of that work.
**Added to by ADR-042 (2026-12-25):** a notice and an alert before the web address's certificate ends; the
metrics' port answers the metrics and the probes and nothing else; backups are encrypted once there is a key.

## Context

Nothing told anyone when something went wrong. Ganjineh has security notices by SMS (failed sign-ins
piling up, an account locked, a client's token expiring, syslog down, a backup failed) that wait in an
outbox until the gateway is connected; Prometheus metrics with alert rules; and verified, scheduled backups
whose restore needs a current authenticator code. Quadrasense had SMS and e-mail delivery for recovery
codes (off on the VM), no alerts, no metrics, and no backup of the operational database beyond the
originals kept forever - which rebuild the analytics, not the accounts, roles, dashboards and audit trail.

## Decision 1: security notices, raised once per event, waiting until they can be sent

`auth.security_notice` holds every notice. A background service in the API, one replica at a time by an
advisory lock, looks every minute (`Security:Notices:Interval`) for:

| Notice | Condition | One per |
|---|---|---|
| Many failed sign-ins | `FailedSignIns` (20) failures across all accounts in `FailedSignInWindow` (10 min) | window |
| An account was locked | `locked_until` in the future | account and lock |
| The audit trail has been altered | the last chain check broken (ADR-028) | break |
| The audit trail is not reaching the SIEM | sending failing longer than `Audit:Syslog:AlertAfter` (15 min) | outage |
| A backup failed | a failed run in the last week | run |
| No recent backup | no good backup for `BackupOverdueAfter` (26 h) | day |

- **One event, one notice:** each condition is one `INSERT ... SELECT ... ON CONFLICT (dedupe_key) DO NOTHING`
  whose key names the event, so a condition seen every minute, by every replica, raises one notice.
- **To whom:** every active account holding `system.admin`, by the same effective-permission rule the
  session uses, **only through a contact its owner proved** - a notice to an address anybody could type into
  a profile would be a leak, not an alert. E-mail where there is one, otherwise SMS (the brief fits one part).
- **Waiting, not lost:** with no mail server or gateway configured, or no administrator with a proved
  contact, the notice waits and says why; it is sent once something can carry it - the VM today has neither,
  so its notices wait. A refused send counts an attempt and is tried again next round.
- **A job that never ran is overdue too:** migration 030 writes an `expected` row into `ops.backup_run`;
  "no good backup since" counts from it when there has never been one.
- Shown on the new **Security** page, with what each notice reached or why it is waiting.

## Decision 2: metrics on their own port, never through nginx

`/metrics` in the Prometheus text format: the audit chain (intact, last check, sealed, unsealed), the SIEM
export (configured, failing since, backlog), the backups (last good one, last failure, size), failed
sign-ins in 15 minutes, locked accounts, waiting notices and the administrator count.

- **Answers only on port 9464** (`Metrics:Port`), checked against the connection's local port - the socket,
  not the Host header a client writes. nginx forwards only to 8080, so the numbers are readable inside the
  deployment's network (an OpenShift ServiceMonitor, a Prometheus beside the stack) and never from a browser.
  The images listen on both (`ASPNETCORE_HTTP_PORTS=8080;9464`).
- **By hand**, a dozen gauges read in one query and cached 15 seconds, rather than a package whose ASP.NET
  Prometheus exporter is still a pre-release.
- **Before the first good backup**, the last-backup time is when backups began to be expected, so the
  overdue rule fires for a job that never started instead of seeing no data.
- **Alert rules** in `deploy/monitoring/prometheus-rules.yml` for whoever runs Prometheus; a test fails if a
  rule names a metric the API does not serve. The notices reach the administrators without any Prometheus.

## Decision 3: backups - scheduled, verified, kept N, recorded

A `backup` service in the stack, on the postgres image already pulled (it carries `pg_dump` of the server's
own version), running `deploy/compose/backup/backup.sh`:

- **Daily at `SQM_BACKUP_AT`** (23:00 UTC, 02:30 in Tehran), and at start when the last good one is a day old,
  so a new deployment has one within minutes. `backup.sh once` is the same for an OpenShift CronJob.
- **Verified:** `pg_dump --format=custom`, then `pg_restore --list` and `pg_restore --file=/dev/null`, which
  reads every block of the archive back; only then is the file renamed from `.partial`. A SHA-256 file beside
  it. **Kept:** the newest `SQM_BACKUP_KEEP` (7).
- **Recorded** in `ops.backup_run` by the job itself - running, then ok with file, size and SHA-256, or failed
  with the error; a run killed mid-dump is marked interrupted after six hours, never left running for ever.
- **As `sqm_backup`**, a role with `pg_read_all_data` and write access to its own record only: a backup is a
  copy of every row anyway, and the owner's credentials would add the power to destroy the database.
- **Not in the backup: the authenticator key.** It lives in the server's `.env`, apart from the database; a
  stolen backup must not carry the key that opens authenticator secrets or forges audit seals. The `.env`
  needs its own copy elsewhere.
- **Where:** a named volume on the same disk as the database. A copy kept elsewhere is the infrastructure
  team's, as the red line says.

## Decision 4: a restore needs an administrator's current authenticator code

1. `docker compose stop api worker backup`
2. `docker compose run --rm migrate dotnet Sqm.Migrator.dll --authorise-restore --username <admin> --file <dump>`
   (until 2026-12-25 the service's entrypoint swallowed these words and `dotnet` printed its help: the drill below ran
   the program directly, and nobody had yet run the command as it is written here)
   - asks for that administrator's code; the account must be active, hold `system.admin` and have an
   authenticator. **Authenticator only:** a recovery code is for getting back in, not for authorising this.
   A wrong code counts towards the lockout and is audited, as a wrong second step is. It prints a token that
   works **once, for that file, for ten minutes**, stored as its hash.
3. `docker compose --profile restore run --rm restore <dump>` - checks the file against its SHA-256, takes the
   token, refuses while anything is connected, and **restores into a database of its own first**; only a
   complete restore takes the database's name, and the one it replaces is kept beside it under another name.
   The restored database's audit trail records the restore and who authorised it.
4. `docker compose up -d` - newer migrations run, then the application.

Restoring over the live database was rejected: tables a later migration added would stay behind, and the next
migration run would fail creating them again. The control is procedural - whoever holds the owner's password
on the server could restore without asking - but the sanctioned way needs a named administrator's second
factor and leaves a record.

## Rejected

- **Host cron for backups:** not in the stack, and nothing on OpenShift.
- **Backups by the API in .NET** (COPY of every table): re-inventing `pg_dump`, with sequences, constraints
  and ownership to get right; the standard tool is right there in the image.
- **Notices only through Prometheus:** the VM has none, and the red lines want the administrators told.
- **Every condition re-notified each minute:** sixty messages an hour about one locked account teach people
  to ignore the next.

## How it was proved

- **Tests:** `OperationsTests` (18: a lock raising one notice however often seen; failed sign-ins above and
  below the threshold; overdue with no good backup ever; a failed backup with its reason; a broken chain; the
  SIEM down raising a notice only when configured; a notice reaching an administrator's proved address and not
  an unproved one; waiting with no channel; a refused send left waiting; one replica leading; one SMS part;
  the metrics and the Security page over HTTP; a restore authorised once by a current code, refused for a
  wrong code - audited and counted - for a recovery code, for a non-administrator, for no authenticator, for
  a name that is not a backup), `MetricsTests` (6: the text format, a broken chain as 0, no backup yet, no
  export claimed without a collector, the route only on its port, every rule naming a served metric); in the
  frontend, `SecurityPage.spec` (5).
- **A drill on the laptop, in a throwaway database:** three backups (verified, recorded, the oldest pruned at
  `KEEP=2`), a change made after the last, a restore with a token - the change gone, the restore in the
  restored trail, the old database kept, the restored copy up to date for the migrator and readable by the
  application's role - a damaged file refused by its checksum. The drill found two faults first: psql does
  not substitute variables in a `-c` string, and a restored database holds its own backup's record as
  "running", which would have been reported as a failed backup six hours later. Both fixed.
- **Faults put back, each caught:** a lock raising twice, failures raised below the threshold, a job that
  never ran never overdue, a SIEM outage raised with no collector, notices to unproved addresses, two replicas
  leading, a refused send marked sent, a notice dropped when no channel exists, an SMS over one part, a
  recovery code authorising a restore, a wrong code costing nothing, a non-administrator authorising, any file
  name accepted, metrics on any port, no last-backup time before the first, export health claimed without a
  collector.
