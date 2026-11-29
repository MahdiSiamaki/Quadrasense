# ADR-031: The red lines with no counterpart in Ganjineh - ClickHouse grants, scanned images, synthetic data, the admin panel

**Status:** Accepted, 2026-11-27.
**Decided by:** MCI's red lines (FR-NSM-204/00 §1-4 row 11, §1-1 row 5, §1-3 row 2, §1-2 row 1) and the owner: on
2026-11-26, that after Ganjineh's list come the red-line gaps it has no counterpart for; on 2026-11-27, that images are
scanned by Trivy in the department pipeline, and that the administration panel's separation is left to the security
office. Phase 5 of that work.

## 1. ClickHouse: a grant list per user (§1-4 row 11)

**Before:** three users with three secrets and one privilege set - everything. The deployed `users.xml` said so, and
said the fix had to come "with a test that exercises every endpoint as this user, not by guessing the list".

**How the lists were made, not guessed:**

- **Measured.** The department VM's `system.query_log` keeps 30 days (2026-10-29 to 2026-11-27, 2.5 million
  statements); its `used_privileges` column names every privilege each statement used. The API used `SELECT` on `sqm`,
  `INSERT` on `sqm.tac_active` once (a TAC activation), and read `system.parts`, `system.processes` and `system.tables`.
  The worker used `SELECT`, `INSERT`, `ALTER DELETE`, `CREATE TABLE`, `DROP TABLE`, `CREATE TEMPORARY TABLE`,
  `OPTIMIZE`, `TRUNCATE` and `SHOW TABLES` in `sqm`, and read five system tables.
- **Completed from the code**, for paths 30 days did not take: the worker drops and replaces partitions (a TAC version
  removed, a radio parse), swaps tables (`EXCHANGE TABLES` in a mart refresh), stops and starts merges during a dump load
  and reads `system.merges` to do so, and kills queries; the API kills its own abandoned queries.

| User | Holds | And nothing else |
|---|---|---|
| `sqm_app` (API) | `SELECT, SHOW TABLES ON sqm.*`; `INSERT ON sqm.tac_active`; `KILL QUERY`; `SELECT` on `system.parts`, `system.tables`, `system.processes` | no write but the active TAC version; no DDL |
| `sqm_ingest` (worker) | `SELECT, INSERT, ALTER DELETE, ALTER UPDATE, TRUNCATE, OPTIMIZE, CREATE TABLE, DROP TABLE, SHOW TABLES ON sqm.*`; `SYSTEM MERGES ON sqm.*`; `CREATE TEMPORARY TABLE`; `KILL QUERY`; `SELECT` on six system tables | no change to a table's shape, no other database, no grants |
| `sqm_migrator` | `ALL ON sqm.*` | nothing outside `sqm` |

**Proved on a throwaway server started from the deployed file** (`tools/clickhouse-grants-drill.sh`), never on the
laptop's or the VM's: the real migrator built all 35 migrations as `sqm_migrator`; `ClickHouseGrantsTests` ran every
statement kind as its user, checked the refusals (the API inserting elsewhere, dropping, truncating, optimising,
stopping merges; the worker altering a column or creating a database; the migrator outside `sqm`), and pointed the API
itself at that server as `sqm_app` and asked every one of its GET routes, failing on any refused privilege in its log.

The drill found what reading did not: **a user with a grant list reads a system table only with a grant for it** -
the API's data-quality routes read `system.parts`, and `KILL QUERY` reads `system.processes` - so the first lists were
too narrow, and the endpoint sweep failed on them. It also found the worker's `system.merges`, which no load in the 30
days had used. Faults put back in the file, each caught: the API without `system.parts`, the worker without
`system.merges` or `SYSTEM MERGES`, the API allowed to insert anywhere, the worker given `ALL`.

**Limit of the proof:** the endpoint sweep ran against an empty database, so a route that returns early when there is
no data asked nothing of the tables behind its early return. The 30 days of production statements cover those.

**The development users keep no grants**: the integration tests create databases of their own as them.

**A deployment catch.** A running ClickHouse keeps the files it was started with: Docker stores a bind mount's path
through `current` and resolves the link only when the container starts. Measured on the VM: its server, started
2026-10-31, still read an older `users.xml` than the running release's, so a deploy would never have applied these
grants. Measured on Docker 29.7: a container went on reading the old file after its link moved, and read the new one
after `docker restart`. `deploy-release.sh` now compares the four mounted files with the release's and restarts
ClickHouse when they differ, after waiting for imports.

## 2. Every image scanned before it deploys (§1-1 row 5)

A `scan` stage in the department pipeline, between build and deploy: Trivy on each of the four images of the commit.
Trivy (`aquasec/trivy`, Docker Hub) and its vulnerability database (`aquasec/trivy-db:2`) are both read through Nexus's
Docker Hub proxy. The job runs in the regctl image the mirror job already pulls and takes the `trivy` binary out of
Trivy's image as a file: first run as the job's own image, a Trivy that Nexus could not serve - it answered *not found*
in pipeline 527 on 2026-11-29, while serving the Docker Hub images it already held - failed every scan job before any
script ran, a runner failure no exit code can allow, and the release stopped.

- **A critical vulnerability that a newer package fixes stops the release** (exit 1). Every severity is in the job's log
  and artifact; one with no fix yet is reported and does not stop it, because rebuilding cannot patch it.
- **Trivy or its database unreachable is said, never passed**: exit 3, allowed to fail - amber in the pipeline - with
  *NOT SCANNED* in the log. A scanner the department has not mirrored yet does not stop every release, and does not read
  as a pass (`05-…`, request 9). Proved in Alpine's shell with stand-ins for both tools: the scanner missing 3, the
  database missing 3, the image under scan unreadable 4, a critical with a fix 1, a clean image 0.
- **Switched off** (the owner, 2026-11-29): until Trivy is in the department's Nexus, the `scan` job and stage are
  commented out of `.gitlab-ci.yml`, with how to turn them back on; `deploy/ci/trivy-scan.sh` stays. The owner says
  when.
- **The patch routine**: pinned tags move forward monthly and whenever a scan finds a fixed critical
  (`01-container-images.md`). Nothing updates itself, so a build stays reproducible.

Rejected: the platform's own scanning only (not available on the VM; the owner chose the pipeline); scanning without
failing (a gate that cannot close is a report).

## 3. Synthetic data for a test bed (§1-3 row 2)

`backend/src/Sqm.Synthetic` writes a TAC catalogue and one daily change file a day in the formats the import reads,
deterministic by seed: `dotnet run --project backend/src/Sqm.Synthetic -- --out <dir> [--subscribers --days --start --seed]`.

- **Recognisably not real.** Every IMSI is on MCC 001, MNC 01 - ITU's test network, which no operator's SIM carries.
  Numbers come from one block (`98990…`); no block of a real numbering plan is guaranteed unused, and nothing but
  synthetic SIMs and handsets is ever attached to them. Brands are fictional; TACs start 35, a reporting body GSMA has,
  so the import counts them as handsets (ADR-020).
- **Shaped like the estate**: both dual-SIM pairing schemes (serial + 1 in one TAC; a twin TAC +100, same serial), a
  share of dual-SIM handsets with a second subscriber, handset changes, SIM swaps, leavers and joiners every day, the
  unknown-device IMEI `000000` and a few wrong-length IMEIs.
- **Proved by the import's own checks** (`SyntheticEstateTests`): every daily row accepted or warned, none rejected; the
  TAC file well-formed with no TAC twice; file names carrying their dates; every IMSI on the test network; both pairing
  schemes present; the same seed writing the same bytes. Faults put back, each caught - including serial + 1 pairs
  arising by coincidence between consecutive handsets, which hid a broken pairing until each handset took two serials.
- Not modelled: the 15 September 2026 shift of the source, and volumes beyond a test bed's.

## 4. The administration panel apart (§1-2 row 1): left to the security office

The owner's decision of 2026-11-27: build nothing. The red-lines document asks the office to accept in-app permissions
on an internal-only system - every administrative action behind its own permission (ADR-006), audited, sealed and sent
to the SIEM (ADR-028). If the office does not accept it, nginx can put the administration paths on an entry point
reachable only from PAM's address range, with no change to the code.
