<div align="center">

<img src="docs/assets/readme/hero.svg" width="100%" alt="Quadrasense, the Primary Inventory of a mobile operator's SIM and eSIM estate. A number, a SIM and a handset meet in one binding.">

<img src="docs/assets/readme/stack.svg" width="86%" alt=".NET 10, Vue 3, ClickHouse 25.8, PostgreSQL 17, OpenShift-ready containers, 41 architecture decision records">

[What it does](#what-it-does) &nbsp;·&nbsp; [The numbers](#the-numbers) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Five things first](#five-things-to-understand-first) &nbsp;·&nbsp; [Run it](#run-it) &nbsp;·&nbsp; [Deploying](#deploying) &nbsp;·&nbsp; [The documents](#the-documents)

</div>

Every day the operator's quality system (SNQM) reports which **handset** each **SIM** and **phone number**
is bound to. Quadrasense takes that feed, enriches it with the GSMA TAC device database, and keeps the
record of what is true: what a number, a SIM or a handset is bound to now, what it was bound to before,
and when that changed.

Among the operator's SIM and eSIM systems it is the **Primary Inventory (PI)**.
[The estate landscape](docs/architecture/20-estate-landscape.md) covers the systems around it, what each
one owns, and which of PI's responsibilities are built.

<img src="docs/assets/readme/stats.svg" width="100%" alt="2.1 billion events in the log, 110 million bindings counted, 75 million subscribers, estimated, and 99.9% of bindings named by GSMA.">

> **Status.** Running on its first server, the department's VM, where each day's file is imported. The
> laptop it is built on holds the history to 2026-10-31, for development and for measuring. A feature
> reaches the server when the whole of it is done. Next is MCI's OpenShift: its files are ready and have
> run on a small Kubernetes.

## What it does

<table>
<tr>
<td width="50%" valign="top">

#### Dashboards

The active population by manufacturer, model, OS and device type, and how it moves: which brands grow,
which lose bindings, which models are new. People build their own from widgets, and one filter answers
in 65 ms. A note on a day - a campaign, a holiday, the day a new catalogue came into use - stands on every
chart by day.

[The builder](docs/architecture/17-dashboard-builder.md) · [ADR-017](docs/adr/ADR-017-filtered-dashboard-views.md) · [ADR-040](docs/adr/ADR-040-notifications-and-notes.md)

</td>
<td width="50%" valign="top">

#### Explorer

Look up a number, a SIM, an ICCID or a handset: what it is bound to, what it was bound to, and when.
A number opens with the handset it is on now - *certain*, *likely*, or none named - and with when its SIM or
handset last changed. Judged on 50,545 past answers, a *likely* handset was right as often as a *certain* one.
Advanced mode compiles an allow-listed query to SQL, plans it, and runs it within a budget of rows and
time.

[Explorer modes](docs/architecture/18-explorer-modes.md) · [ADR-012](docs/adr/ADR-012-explorer-query-engine.md)

</td>
</tr>
<tr>
<td valign="top">

#### Import Center

Resumable uploads, a queue and a worker, validation, late days and revisions, versioned GSMA reference
data. A day folds into current state in seconds, and its original is kept for good. A file may arrive
as CSV or packed as ZIP, RAR or GZ - GSMA's own `.rar` unpacks in a second - and its date is read from
its name however the name writes it; a name that could mean two dates waits for a person, never a guess. A
file unlike the 28 before it waits at a gate before a row is written: on 298 real files, one episode in ten
months, and a real defect.

[The import platform](docs/architecture/09-import-platform.md) · [ADR-018](docs/adr/ADR-018-resumable-uploads.md) · [ADR-025](docs/adr/ADR-025-packed-files-and-file-dates.md) · [ADR-039](docs/adr/ADR-039-a-gate-before-a-daily-file-enters.md)

</td>
<td valign="top">

#### Risk signals

Levels, feed defects and SIM changes, against thresholds cut from curves of the real data. Without a
threshold the page says *not calibrated* rather than judge on an invented number. Each entry is judged by
its own evidence, and what is new since the last run is marked.

[ADR-014](docs/adr/ADR-014-risk-signals.md) · [ADR-015](docs/adr/ADR-015-new-models-network-age-data-quality.md)

</td>
</tr>
<tr>
<td valign="top">

#### Network planning

Sunset exposure, eSIM readiness, radio bands, the second SIM, which brands keep their customers, and
campaign lists. Each number is classed once per delivery, in the worker's idle time. A phone with two SIM
slots has two IMEIs and nothing says which two: the rules are learned from the data, and find 98.5% of the
phones they were tested on.

[Network planning](docs/architecture/19-network-planning.md) · [ADR-019](docs/adr/ADR-019-planning-snapshot.md) · [ADR-037](docs/adr/ADR-037-two-imeis-one-phone.md)

</td>
<td valign="top">

#### Devices

A catalogue where a model is a contiguous range of an IMEI-ordered table. Images are proposed, scored
from the pixels and approved by a person: nothing reaches the live table on its own.

[ADR-009](docs/adr/ADR-009-device-module.md) · [ADR-011](docs/adr/ADR-011-device-image-sourcing.md)

</td>
</tr>
<tr>
<td valign="top">

#### Data quality

What the feed gets wrong, measured per day, and each whole file against the 28 before it. Rows with no
handset stay stored, are shown here, and are left out of every count. A bell on every page says what needs
somebody: a day missing, a file held, a check out of line.

[Feed quality](docs/architecture/15-feed-quality.md) · [ADR-020](docs/adr/ADR-020-rows-with-no-handset.md)

</td>
<td valign="top">

#### Identity and audit

Local sign-in, server-side sessions, permission-based RBAC, and an audit trail PostgreSQL itself keeps
append-only - each entry sealed into a keyed hash chain that shows any edit, deletion or reordering, and
sent to the SOC's syslog collector. A test enumerates the router to prove no endpoint escapes a
permission. After three failed sign-ins, a Persian captcha drawn on the server, as MCI's red line asks:
five typefaces, twelve patterns, an on-screen keyboard - and off-the-shelf OCR read none of 300. A file that
names somebody leaves only with a reason, and above a day's allowance only with a second person's yes.

[Identity and access](docs/architecture/12-identity-and-access.md) · [ADR-006](docs/adr/ADR-006-authentication-and-access-control.md) · [ADR-026](docs/adr/ADR-026-persian-captcha.md) · [ADR-028](docs/adr/ADR-028-tamper-evident-audit-trail.md) · [ADR-038](docs/adr/ADR-038-one-rule-for-identifier-exports.md)

</td>
</tr>
<tr>
<td valign="top">

#### Getting back in

Password recovery by a code to an email address or phone number proved beforehand, which cannot be
used to find out whether an account exists. An authenticator app is every account's second step, from
the address that gave the password. Remember me, and every device signed in, with a way to end them.
Lockout, session lengths, password history and expiry are a policy the administrators set on the
Security page.

[Identity and access](docs/architecture/12-identity-and-access.md) · [ADR-022](docs/adr/ADR-022-account-recovery-and-two-step.md) · [ADR-027](docs/adr/ADR-027-sign-in-hardening.md) · [ADR-030](docs/adr/ADR-030-sign-in-policy-and-client-limits.md)

</td>
<td valign="top">

#### Each person's look

Theme, typeface, text size and weight, line spacing, density, accent, corners and animation, saved to
the account and applied to every page and chart at once. Every accent is held to WCAG AA by a test
that computes it from the stylesheet. And the language: Persian, right to left, set in Vazirmatn, with Jalali
dates to read, type and pick (the Gregorian one on hover), Persian digits, and identifiers that always read
left to right. English and Persian cover the application templates, the 37 dashboard widgets, the Help Center's 59
articles - a topic for every module and one for every widget, each worked through on rounded real figures - and
the integration API reference. Account messages follow the recipient's saved language. The CSV archive guide
uses the language selected at download time. Names people enter, technical data, unrecognised server messages
and diagnostic details retain their original wording. Theme and language are one menu away on every page, at the foot of the sidebar.

[UI design system](docs/architecture/16-ui-design-system.md) · [ADR-023](docs/adr/ADR-023-appearance-settings.md) · [ADR-034](docs/adr/ADR-034-sidebar-navigation.md) · [Persian](docs/architecture/22-internationalization.md)

</td>
</tr>
<tr>
<td colspan="2" valign="top">

#### The estate's door into PI

An integration API for the systems around it - Lodestone first, Tessera for its facts: look up a number, SIM,
ICCID or handset - an IMEI as the caller holds it, with its check digit or as an IMEISV - and get its bindings,
each saying what its handset is and can do; its history and what CRM declared about it; each day's changes
page by page; and an event feed Lodestone pulls. OAuth 2.0 client credentials and scopes, identifiers only in
request bodies, and an audit trail that never holds one. A day's changes read at 1,000 rows in 115-244 ms; a
lookup by number at a median of 194 ms. Its reference is in the product, under Help, drawn from the document the
running server generates - so it is the API as it runs - beside the Help Center's articles on importing files and reading the figures.

[Catalogue](docs/integration/PI-API-CATALOG.md) · [Integration matrix](docs/integration/PI-INTEGRATION-MATRIX.md) · [Architecture](docs/integration/PI-API-ARCHITECTURE.md) · [ADR-024](docs/adr/ADR-024-integration-api.md)

</td>
</tr>
<tr>
<td colspan="2" valign="top">

#### Monitoring

Health, performance, logs and versions in one section, in both languages. Check memory, disks and both databases
against their warning levels. PostgreSQL keeps API resource history and operational events across restarts.
Select a time range to compare averages and peaks or investigate slow requests and faults. Only diagnostic
metadata is archived. Filter the audit trail by person, day, address or request. CSV and JSON exports are
themselves audited. A system inventory gives every version in service - runtime,
databases, libraries - as a file for the system's own documentation. Memory is read as `docker stats` reads it: after a
900 MB upload into a 512 MB container the raw counter said 100%, where 4% was in use.

[Monitoring](docs/operations/monitoring.md) · [ADR-035](docs/adr/ADR-035-monitoring-history.md)

</td>
</tr>
<tr>
<td colspan="2" valign="top">

#### Held to MCI's security red lines

The administrators are told by e-mail or SMS when something needs them - the audit chain broken, the SIEM
unreachable, a backup failed or overdue, sign-in failures piling up, a client's secret or the web certificate
about to expire - and
Prometheus reads metrics from a port nginx never serves. The operational database is backed up every night
inside the stack, encrypted once it has a key, and read back in full before the backup counts; a restore asks
for an administrator's current authenticator code. Each ClickHouse user holds only what it was measured to use in 30 days of the
server's query log - 2.5 million statements - proved on a server started from the deployed file. A scan of
every image before it deploys - a critical vulnerability with a fix stops the release - is built and switched off
until the department's Nexus serves the scanner. A test bed gets a
synthetic estate on ITU's test network, never a real subscriber.

[Red lines](docs/operations/deployment/04-security-red-lines.md) · [Service audit](docs/operations/deployment/07-isms-checklist.md) · [ADR-029](docs/adr/ADR-029-operations-metrics-notices-backups.md) · [ADR-031](docs/adr/ADR-031-red-line-platform-gaps.md)

</td>
</tr>
</table>

### The identifiers the name points at

| Identifier | What it is | In the feed |
|---|---|---|
| **MSISDN** | the number | yes |
| **IMSI** | the SIM | yes |
| **IMEI** | the handset | yes |
| **ICCID** | the SIM card | **derived, not delivered:** the operator's numbering builds it from the IMSI, so it can be searched too, and the UI and the exports say so ([the rule](docs/architecture/18-explorer-modes.md)) |
| **EID** | the eSIM chip | no, and nothing here pretends otherwise ([what the source delivers](docs/architecture/03-data-model.md)) |

## The numbers

Measured on 2026-12-24, on the laptop, which holds the history to 2026-10-31. Newer days are on the
department's VM only.

| Measure | Value |
|---|---:|
| Initial dump | **125,939,523** bindings (4.86 GiB, 2025-12-27 → 2026-01-25) |
| Daily change history | **2,139,460,693** events over **268 days** (2026-01-26 → 2026-10-31) |
| Days absent from the files received | **11** (7 in May, 3 in July, 1 in August) |
| Daily volume | 6.3M – 11.3M events a day (5th–95th percentile; median 7.7M) |
| Active rows | **116,124,016** |
| Bindings counted | **110,459,862**: 74,960,816 subscribers, 76,282,821 SIMs, 81,891,587 handsets (estimated) |
| Physical phones | **72.3 million** (estimated): a phone with two SIM slots carries two of the handsets above ([how a pair is found](docs/adr/ADR-037-two-imeis-one-phone.md)) |
| Rows with no handset | **5,664,154**, stored and left out of every count |
| Device reference data | 273,889 TACs (GSMA version v2026.11.24, activated 2026-11-29) |
| TAC enrichment coverage | **99.89%** of bindings counted |

<div align="center">
<img src="docs/assets/readme/measured.svg" width="100%" alt="What measuring bought: six measurements, before and after on the same data. They are listed in the table below.">
</div>

<details>
<summary>The same figures as a table, and where each one comes from</summary>

<br>

| Measure | Before | After | Source |
|---|---:|---:|---|
| Whole dashboard refresh | 50–68 min | 499 s | [Worker capacity](docs/research/2026-11-worker-capacity.md) |
| Data read per refresh | 646–668 GiB | 55 GiB | [Worker capacity](docs/research/2026-11-worker-capacity.md) |
| Peak of a merge, the same 11 parts | 3.50 GiB | 1.01 GiB | [ClickHouse memory](docs/architecture/11-clickhouse-memory.md), §8 |
| Memory of the KPI statement | 691 MiB | 160 MiB | [ClickHouse memory](docs/architecture/11-clickhouse-memory.md), §8 |
| One dashboard filter | 100 s | 65 ms in the store, 82–185 ms in the browser | [ADR-017](docs/adr/ADR-017-filtered-dashboard-views.md) |
| A handset by its IMEI | 1,861–2,085 ms | 3 ms | [ADR-009](docs/adr/ADR-009-device-module.md) |

The refresh figures are the laptop's. On the department's VM a refresh took 49 to 223 minutes before (17 of
them, median 84) and 15 to 18 minutes after (5 of them). The daily population, built in the same step since
21 December, adds 23 to 25 minutes there.

</details>

## How it works

<img src="docs/assets/readme/flow.svg" width="100%" alt="The flow of the data. The daily feed and the GSMA TAC database enter the Import Center. Originals are kept, and the worker validates and folds them into ClickHouse: the event log, from which come current state and the binding history, and from current state the marts. The API reads ClickHouse and PostgreSQL and serves the Vue 3 application.">

- **An immutable event log.** Each day's file is one partition, known by its SHA-256, so importing a day
  again replaces that day and nothing else.
- **State is a fold.** Current state comes from the log one day at a time, which the feed's own semantics
  make correct (see [the second thing](#five-things-to-understand-first) below).
- **Dashboards read finished answers.** They read only a delivery listed in `sqm.mart_ready`, which the
  refresh writes after every statement has succeeded. During a rebuild they serve the previous complete
  delivery and say so.
- **Lookups are key reads.** Copies of current state ordered by IMSI and by IMEI, and a binding history
  with one row per binding per month, make one entity a contiguous range rather than a scan.
- **Background work follows the machine, and people come first.** Risk and Planning run side by side when
  ClickHouse reports the room for it, read at run time from its memory limit, its cores and the heaviest step
  it has seen: 1.55 to 1.69 times the work of one lane, measured. They stop while people are reading.
- **Everything can be rebuilt.** The originals are kept indefinitely, about 144 GB a year, and every table
  comes back from them and the pipeline.

## Five things to understand first

**1. The grain is a *binding*, not a subscriber.**
`(msisdn, imsi, imei)`: a phone number, a SIM and a handset. Zero duplicates across 125.9M rows, so it is
a genuine natural key. 51.3% of numbers were seen on more than one handset, so "one row per subscriber"
is not a shape this data has. Every count in the product therefore states its unit: Samsung is 49,752,779
**bindings**, 37,891,404 **subscribers** or 36,342,722 **handsets**, the last two estimated, and all three
are correct answers to different questions.

**2. The feed has set semantics, and that is load-bearing.**
`add` and `remove` toggle a binding, and its final state depends only on its **last** event, not on the
path taken to it: verified over 8,062,257 transitions with **zero** repeated adds. That is what lets a
daily import fold only its own day into current state instead of replaying the whole event log. Measured:
the full replay takes about **45 minutes**, one day takes **seconds**. Without the proof, the 45-minute
path would be the only correct one.

**3. The dates were recovered, and two earlier conclusions were wrong.**
The original 82 files carried no dates, which was the project's largest open risk. The source then began
supplying dated filenames, and all 82 old files matched dated ones by exact byte size with **zero
unmatched**. The inferred ordering turned out to be exactly right, but the *span* was wrong (2026-01-26 →
2026-04-17, not 2026-02-23 → 2026-05-16), and the supposed gap did not exist. See
[the dated daily files](docs/discovery/03-dated-daily-files.md).

**4. Dashboards cannot be served from raw data, by either engine.**
The Phase 0 benchmark measured 3.5 s for a dashboard-shaped query against a 500 ms budget. The mart layer
is therefore **load-bearing architecture, not an optimisation**: see
[ADR-003](docs/adr/ADR-003-analytics-store.md).

**5. A row with no handset is not a binding.**
An IMEI of `000000`, one that is not 14 digits, or 14 digits no handset could carry is stored, and shown
only on Data quality and in Explorer when the search or the query names an IMEI or a TAC. It is left out of
every count. Measured: 99.9% of the `000000` rows are leftovers of the January dump, on SIMs with a real
handset. A TAC merely missing from the catalogue is a handset, and stays. See
[ADR-020](docs/adr/ADR-020-rows-with-no-handset.md).

## Run it

Docker, the .NET SDK that `global.json` pins, and Node 22 or later (the images build with 24):

```bash
docker compose -f infra/docker-compose.yml up -d   # ClickHouse :18123, PostgreSQL :15432
cp .env.example .env                               # every variable the stack reads

dotnet run --project backend/src/Sqm.Migrator -- --target postgres   --dir db/operational/migrations
dotnet run --project backend/src/Sqm.Migrator -- --target clickhouse --dir db/analytics/migrations

dotnet run --project backend/src/Sqm.Api --launch-profile http   # API :5202, worker inside
cd frontend && npm install && npm run dev                        # UI :5173
```

Before the first sign-in come the grants, the seed and the first administrator.
**[Running the system](docs/operations/running-the-system.md)** has those steps, every batch command, and
how the tests behave.

```bash
dotnet test backend/Sqm.slnx    # 2,006 tests (291 Domain, 226 Ingestion, 388 Application, 1,101 Integration)
cd frontend && npm test         # 1,573 tests in 154 files, including one intentional skip
```

Integration tests run against a real PostgreSQL and ClickHouse, connected as the least-privileged
application role. With neither reachable they skip with a reason, so a green run without the stack proves
only what does not need it. The six deployment grant tests use an isolated ClickHouse instance
(`tools/clickhouse-grants-drill.sh`).

## Deploying

The system ships as containers ([ADR-007](docs/adr/ADR-007-deployment.md)) that run the way OpenShift runs
them: an arbitrary non-root UID in group 0, a read-only root filesystem, no capabilities, no port below
1024. ClickHouse, PostgreSQL, the API, the worker on its own and the web front, with the migrations and
grants as jobs that run on every start and do nothing when nothing changed.

| Stage | Where | State |
|---|---|---|
| **1** | the department's VM | running since 2026-10-24; each day's file is imported there |
| **2** | MCI's OpenShift: dev, uat, prd, and a recovery site | the [manifests](deploy/openshift/) are ready and were tried on a small Kubernetes that enforces the same rules ([ADR-042](docs/adr/ADR-042-openshift-manifests.md)): every connection between the parts encrypted and opened by name, everything else refused |

**How a change reaches a server:**

1. **Through a pull request.** Work is done on a branch and merged into `main` on GitHub, and the branch is
   deleted: `main` is the only branch that lasts.
2. **Pushed to the department's GitLab.** Over HTTPS from the development machine, once a whole feature is
   complete: a feature built in several pull requests goes once, after its last. The red lines let developers
   push and servers only pull, so no server pushes to another.
3. **The push deploys.** The pipeline tests, builds the four images with kaniko and deploys them to the VM. A Trivy
   scan between build and deploy is built and switched off until Trivy is in the department's Nexus.
   `deploy/compose/update.sh` remains the way to do it by hand.

[`docs/operations/deployment/`](docs/operations/deployment/) has the rest. The MCI documents behind it are
internal: this repository cites them by section and copies nothing identifying out of them.

## How it is built

**Prove it, never assert it.** Every performance claim here is backed by a real run on the real dataset.
Before a fix is called a fix, the bug goes back in and a test has to fail: the TAC scanner's 13 unit tests
once all passed against a version that silently dropped 62% of the file.

**The simplest thing that meets the current need.** Not the most extensible, not the most impressive. When
a simpler option was rejected, the ADR says why.

**Honest about state.** Conclusions that turned out wrong are marked SUPERSEDED and kept, not deleted.
Distinct counts are labelled *estimated*, because they are.

**Laptop now, dedicated hardware later.** The whole stack runs inside hard limits on a laptop. Every setting
chosen because of that is [listed](docs/operations/dedicated-hardware.md), to revisit on real hardware.

## The documents

| Start with | For |
|---|---|
| [Glossary](docs/architecture/02-glossary.md) | binding, fold, mart, delivery: the vocabulary the code uses |
| [Overview](docs/architecture/01-overview.md) | requirements, diagrams, risk register |
| [Data model](docs/architecture/03-data-model.md) | entities, tables, quality rules |
| [Data profiling report](docs/discovery/01-data-profiling-report.md) | what the data actually is, measured |
| [Running the system](docs/operations/running-the-system.md) | setup, every batch command, the tests |
| [Monitoring](docs/operations/monitoring.md) | what each monitoring page reads, and how to follow an event |
| [Deployment](docs/operations/deployment/) | the containers, the department VM, MCI's OpenShift, the red lines, the service audit, CI/CD, capacity and incidents |
| [Integration](docs/integration/) | the API the estate's systems use: catalogue, matrix and gap analysis, architecture, OpenAPI; and MCI's Bulk Sender, which PI sends its SMS through |
| [Backlog](docs/backlog.md) | suggestions not built yet, with their evidence and cost |
| [Contributing](CONTRIBUTING.md) | how work on it is done: branches, proofs, both languages, what never enters the repository |
| [Changelog](CHANGELOG.md) | every change, month by month, with the pull request that made it |

<details>
<summary><b>Architecture decisions</b>: forty-one ADRs, each with the evidence in it</summary>

<br>

| ADR | Decision | Status |
|---|---|---|
| [ADR-001](docs/adr/ADR-001-backend-technology.md) | Backend: **.NET 10 / C#** | Accepted |
| [ADR-002](docs/adr/ADR-002-operational-database.md) | Operational store: **PostgreSQL 17** | Proposed |
| [ADR-003](docs/adr/ADR-003-analytics-store.md) | Analytics store: **ClickHouse**: 26–35× on dashboard shapes, 3.4× smaller | Accepted |
| [ADR-004](docs/adr/ADR-004-ingestion-strategy.md) | Ingestion: immutable event log, SHA-256 idempotency, TAC joined at query time | Accepted |
| [ADR-005](docs/adr/ADR-005-frontend-architecture.md) | Frontend: **Vue 3** + Vite + Tailwind + headless primitives | Accepted |
| [ADR-006](docs/adr/ADR-006-authentication-and-access-control.md) | Auth: **local accounts, server-side sessions, permission-based RBAC** | Accepted |
| [ADR-007](docs/adr/ADR-007-deployment.md) | Deployment: **containers that run as OpenShift runs them** (non-root, any UID, read-only); the worker on its own; compose on the VM, then OpenShift | Accepted |
| [ADR-008](docs/adr/ADR-008-imsi-search.md) | IMSI search: a second table ordered by IMSI, and a skip index on the event log | Accepted |
| [ADR-009](docs/adr/ADR-009-device-module.md) | Devices: a model is a TAC, and an IMEI-ordered table makes it a range | Accepted |
| [ADR-010](docs/adr/ADR-010-device-images.md) | Device images: keyed by model, sourced from Commons under identity guards | Amended by ADR-011 |
| [ADR-011](docs/adr/ADR-011-device-image-sourcing.md) | Device images are proposed, scored from the pixels and reviewed, never auto-applied | Accepted |
| [ADR-012](docs/adr/ADR-012-explorer-query-engine.md) | Explorer queries: an allow-listed model compiled to SQL, planned, and run within a budget of rows and time | Accepted |
| [ADR-013](docs/adr/ADR-013-binding-history.md) | Timelines: a binding history, one row per binding per month, by number, SIM and IMEI | Accepted |
| [ADR-014](docs/adr/ADR-014-risk-signals.md) | Risk signals: levels, feed defects, SIM change; measures precomputed, verdicts judged when read, thresholds cut from the data | Accepted |
| [ADR-015](docs/adr/ADR-015-new-models-network-age-data-quality.md) | New models, network age and data-quality signals, from a per-model day table | Accepted |
| [ADR-016](docs/adr/ADR-016-dashboard-builder.md) | The dashboard builder: one JSONB definition per dashboard; each widget reads an endpoint that already exists, under its permission | Accepted |
| [ADR-017](docs/adr/ADR-017-filtered-dashboard-views.md) | Filtered dashboard views read per-model population marts, and abandoned reads are killed | Accepted |
| [ADR-018](docs/adr/ADR-018-resumable-uploads.md) | Uploads resume after a broken connection, with the tus protocol | Accepted |
| [ADR-019](docs/adr/ADR-019-planning-snapshot.md) | Network planning: each number classed once per delivery by an idle-time snapshot, from parsed radio profiles | Accepted |
| [ADR-020](docs/adr/ADR-020-rows-with-no-handset.md) | Rows with no handset stay stored and are left out of every count | Accepted |
| [ADR-021](docs/adr/ADR-021-idle-lanes.md) | The worker runs what does not conflict in lanes, as many as the engine reports room for, with a brake, and gives way to people | Accepted |
| [ADR-022](docs/adr/ADR-022-account-recovery-and-two-step.md) | Recovery by a code to a proved contact, and an authenticator as the second step | Accepted |
| [ADR-023](docs/adr/ADR-023-appearance-settings.md) | Each person's look: settings as tokens, steps not free values, one contract with the API, on every page and chart | Accepted |
| [ADR-024](docs/adr/ADR-024-integration-api.md) | The estate's systems reach PI through an integration API: OAuth 2.0 client credentials issued by PI, scopes, a pulled event feed, declared events in | Accepted |
| [ADR-025](docs/adr/ADR-025-packed-files-and-file-dates.md) | A file may arrive packed as GZ, ZIP or RAR and is stored as the file inside; every file has a date settled by its name, its archive's, or a person | Accepted |
| [ADR-026](docs/adr/ADR-026-persian-captcha.md) | A Persian captcha drawn on the server after three failed sign-ins or five failed recovery codes, as MCI's red line asks | Accepted |
| [ADR-027](docs/adr/ADR-027-sign-in-hardening.md) | An authenticator for every account, the second step from the address that gave the password, and a break-glass reset on the server | Accepted |
| [ADR-028](docs/adr/ADR-028-tamper-evident-audit-trail.md) | The audit trail sealed into a keyed hash chain, written to stdout and sent to the SOC's syslog collector | Accepted |
| [ADR-029](docs/adr/ADR-029-operations-metrics-notices-backups.md) | Metrics on a port of their own, security notices to the administrators, nightly backups read back before they count | Accepted |
| [ADR-030](docs/adr/ADR-030-sign-in-policy-and-client-limits.md) | A sign-in policy the administrators set; API clients held to their own addresses and a secret that expires | Accepted |
| [ADR-031](docs/adr/ADR-031-red-line-platform-gaps.md) | A ClickHouse grant list per user, a scan of every image before it deploys (off until Trivy is in Nexus), synthetic data for test beds | Accepted |
| [ADR-032](docs/adr/ADR-032-sms-through-mci-bulk-sender.md) | SMS through MCI's Bulk Sender, which carries PI's short code: one shared OAuth2 sign-in, and a refusal read from inside a 200 | Accepted |
| [ADR-033](docs/adr/ADR-033-internationalization.md) | Persian and English: vue-i18n, the language as an appearance setting that follows the account, Vazirmatn first in every stack, right to left by logical properties | Accepted |
| [ADR-034](docs/adr/ADR-034-sidebar-navigation.md) | A sidebar in place of the top bar: a rail below 1440 px, a drawer on phones; theme and language in the account menu | Accepted |
| [ADR-035](docs/adr/ADR-035-monitoring-history.md) | Monitoring history kept for good in PostgreSQL, about 1 GB a year for an API's readings; 90 days of any chart in about a second | Accepted |
| [ADR-036](docs/adr/ADR-036-one-page-header.md) | One header for every page: the name once, its help, the date of the data, the actions; parts of a page are tabs with an address | Accepted |
| [ADR-037](docs/adr/ADR-037-two-imeis-one-phone.md) | Which two IMEIs are one phone is learned from the data, model by model, at every planning run | Accepted |
| [ADR-038](docs/adr/ADR-038-one-rule-for-identifier-exports.md) | One rule for every file that names somebody: a reason, a day's allowance, and a second person above it | Accepted |
| [ADR-039](docs/adr/ADR-039-a-gate-before-a-daily-file-enters.md) | A daily file unlike the 28 before it waits for a person before a row is written | Accepted |
| [ADR-040](docs/adr/ADR-040-notifications-and-notes.md) | Notifications found by a service, told once, read under the permissions of the moment; notes belong to a day | Accepted |
| [ADR-042](docs/adr/ADR-042-openshift-manifests.md) | The manifests for OpenShift: Kustomize, one rule for each connection, everything between the parts encrypted, real addresses in a repository of their own | Accepted |

Every one of these was decided against measurement on the real dataset, not on reputation. Where a claim
appears in these documents, the number behind it is there too.

</details>

<details>
<summary><b>Repository layout</b></summary>

<br>

```
docs/
  discovery/       Phase 0 - what the data actually is, measured
    01-data-profiling-report.md    full profiling results
    02-open-questions.md           questions + documented assumptions
    03-dated-daily-files.md        how the date risk was closed
    04-08                          handset changes from 2026-09-15, shifted and copied IMEIs, data-quality examples, two IMEIs of one phone
  architecture/    how the system is built
    01-overview.md                 requirements, diagrams, risk register
    02-glossary.md                 binding, fold, mart, delivery - the vocabulary the code uses
    03-data-model.md               entities, tables, quality rules
    04-security-model.md           roles, controls, audit
    05-roadmap.md                  the phases and what each delivers
    07-testing-strategy.md         what is tested and why
    08-observability.md            how the system says whether an import did the right thing
    09-import-platform.md          the import platform, design and build
    11-clickhouse-memory.md        container memory: what went wrong and what the settings mean
    12-identity-and-access.md      how auth, RBAC and audit are built, and how to operate them
    13-dashboard-review.md         every dashboard figure checked against the store, and what was wrong
    14-relationship-explorer.md    number / SIM / handset links, and which one of them is inferred
    15-feed-quality.md             what the feed gets wrong, measured per day, and the gate before a file enters
    16-ui-design-system.md         tokens, components, and the conventions the layout review settled
    17-dashboard-builder.md        dashboards people build from widgets
    18-explorer-modes.md           the Explorer's Simple and Advanced modes, and the derived ICCID
    19-network-planning.md         network and product planning: sunset, eSIM, second SIM, bands, lifecycle, brands, phones, campaign lists
    20-estate-landscape.md         the systems around Quadrasense, what each owns, and PI's role among them
    21-design-governance.md        the rulebook for interface work: who decides, the steps, the review, what is settled
    22-internationalization.md     Persian and right to left: architecture, rules, plan, coverage
    23-persian-glossary.md         one Persian name for each thing, and what stays in English
  design/          every proposal for the interface with its decision, the audit of December 2026, working prototypes
  operations/
    running-the-system.md          the development setup, every batch command, the tests
    monitoring.md                  what each monitoring page reads, and how to follow an event
    dedicated-hardware.md          every setting chosen because of the laptop, to revisit on real hardware
    deployment/                    the containers, the department VM, MCI's OpenShift, red lines, service audit, CI/CD
  adr/             Architecture Decision Records
  integration/     the API the estate's systems use: catalogue, matrix, architecture, OpenAPI; and MCI's Bulk Sender
  research/        what could be built next (October and December 2026), and what the worker can carry
  assets/readme/   the drawings on this page
  backlog.md       suggestions not built yet, with their evidence and cost
backend/
  src/Sqm.Domain          the binding fold and identifier rules
  src/Sqm.Application     abstractions, query shapes, import contracts
  src/Sqm.Contracts       the shapes the API answers with
  src/Sqm.Infrastructure  ClickHouse and PostgreSQL implementations
  src/Sqm.Api             minimal-API endpoints
  src/Sqm.Ingestion       the import worker, and the batch commands
  src/Sqm.Migrator        forward-only schema migrator for both stores
  src/Sqm.Synthetic       a made-up estate on ITU's test network, for test beds
  tests/                  Domain, Application and Ingestion alone; Integration against real databases
frontend/          Vue 3 SPA: dashboards, Import Center, Explorer, devices, risk, planning, feed quality, monitoring, users, roles, help
db/
  analytics/       ClickHouse migrations, batch jobs and seeds
  operational/
    migrations/    PostgreSQL migrations
    grants/        the least-privilege role, and what makes the audit log append-only
    jobs/          the backfill of the pre-platform load
infra/             the development environment as a compose file
deploy/
  images/          the Dockerfiles: api, worker, migrator (one build) and web (SPA + nginx)
  compose/         the whole system as containers, run the way OpenShift runs them (ADR-007); releases, backups, the archive
  openshift/       the same system for MCI's platform: manifests, an environment's example, release and promotion (ADR-042)
  monitoring/      alert rules for Prometheus
  host/            one-time server setup: the deploy runner, Docker's data root
  ci/              the kaniko build the GitLab pipeline runs, and the Trivy scan that waits for Nexus
.gitlab-ci.yml     the department's pipeline: test, build, deploy
tools/
  source_device_images.py        proposes device images for review; never writes a live image
  import_device_image_package.py stages a curated image package as review candidates
  device_image_sources.json      the source allowlist, and why no manufacturer source is in it
  test_device_image_*.py         checks on identity, rejection, scoring, normalisation and packages
  repair_tac_transfer.py         rebuilds a TAC export damaged in transit, refusing if lossy
  quality_examples.py            the data-quality examples in docs/discovery/07
  reconcile_days.py              imports and dashboards checked against the store, read-only
  check_originals.py             an inventory of the kept originals, read-only
  measure_marts.py               what a mart rebuild or a merge setting would change, read-only
  check_recording_volume.py      monitoring's journal under a full disk, in throwaway containers
  journal-timing.cs              what that journal adds to a request
  e2e-import-test.sh             a real day through the whole platform, ending with the rows it began with
  clickhouse-grants-drill.sh     the deployed ClickHouse users' grants, proved on a throwaway server
  design-audit/                  measuring a page: words that collide, copies of a part
  cloud/setup.sh                 installs the pinned .NET SDK in a cloud session
  ops/                           laptop upkeep: shrinking Docker's data disk
  profiling/       reproducible data-profiling scripts (DuckDB)
  benchmark/       storage-engine benchmark harness
CONTRIBUTING.md    how work is done here; CHANGELOG.md has every change, LICENSE the terms
CLAUDE.md          the working agreements for coding agents, with AGENTS.md
```

</details>

<br>

<div align="center">
<sub>Every figure on this page comes from a real run on the real dataset.</sub>
<br>
<sub>© 2026 Mahdi Siamaki. All rights reserved: the source is public to be read, not licensed for use (<a href="LICENSE">LICENSE</a>).</sub>
</div>
