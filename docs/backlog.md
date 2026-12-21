# Backlog — suggested, not built

**Status:** living document, started 2026-10-20 at the product owner's request. Improvements that
were suggested and deliberately not built yet - for tokens, priority, or a decision still to be
made - so they are not lost between sessions. Each says what it is, the evidence behind it, the
rough cost, and what it waits on. When one is built, remove it here and name the commit.

Reviewed on the local priority branch. See the [resilience runbook](operations/deployment/06-resilience.md).

- Daily import reconciliation and measurement of the dashboard difference are in 93b3d86 and 430c19e. The chart decision remains below.
- Password policy on both forms is in 8d3c4ec and 430c19e. Notices to replaced verified contacts are in 7a3a24e. Mounted settings and overlapping authenticator keys are in 00a2354 and 7841d20, with coverage in 14e2704 and 6081d83.
- One-time analytics seeds are in 55597fe, worker cancellation in d99eee0 and bounded publication checks in 1f77d46. Populated grants and the restricted Explorer session are in d86260f.
- Worker liveness, lane metrics and engine scraping are in b24ec44 and eb8b168. Capacity-aware parallel work and yielding to interactive reads already shipped in a534717 and 075a1ee. Further chunk concurrency still needs evidence.
- The old dashboard timeout already has serial execution and cancellation in 1060236 and 7e17266. The first department deployment already ran, as recorded in [the pipeline history](operations/deployment/05-department-ci-cd.md). Neither needs a duplicate change.

Items that exist only because of the laptop are in `docs/operations/dedicated-hardware.md`, not
here.

`docs/research/2026-10-feature-research.md` (2026-10-21) lists some forty further candidates - new
features and improvements, with international references - awaiting the owner's choice. An item
moves here once it is chosen or deferred with a reason.

Built and removed on 2026-11-27, by the security work of ADR-026 to ADR-031: the captcha (ab855e0, 1b1121e),
ClickHouse least privilege (5dfafee), the synthetic data generator (0a174f5), image scanning and the patch
routine (6a0cf60); what remains of metrics, backups and the SOC export is below.

Removed on 2026-11-29: the two real-data tests that timed out late in full runs on the laptop. The ClickHouse
collection runs alone (1060236), a test's statement whose client gives up is killed (7e17266), the stores share
one pooled handler (8953c0e); with them the syslog client's close (3a61210) and the connect timeout (87e58c0).

Removed on 2026-12-12: a Persian dashboard name lost in its CSV's file name, built by 0b794a3, and measuring the suite again with no database, done in CLAUDE.md by d1dcd7b.

Removed later that day, on `feature/persian-qa-polish`: the dragged card beside a scrollbar (a384e76), an
identifier that wraps (53c6aa4), the guard on names cut with `truncate` (6dc9251), the guard on the API
sentences the page translates (9c8de8a, 39e2086) and the database test for the language of account messages
(d407143). A chart's height on a phone was dropped, not built, with the desktop-only scope (89e5cc9).

Collected on 2026-10-20 from this session and from the "not built" and "known limitations" sections
of `docs/`. Suggestions made in earlier sessions and never written into `docs/` may be missing.

---

## Product and data

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **SIM and handset changes before March** | `agg_sim_change_daily` and `agg_device_change_daily` count a number's change between `000000` and a real IMEI as a change. `000000` was 12% of January's rows and 5.9% of February's, 0.004% after, so only those two months are inflated; by how much is not measured | A rebuild of every day's two marts | Whether anyone reads those months |
| **Choose the daily population series** | Reconciliation (93b3d86, 430c19e) found all 268 daily event counts consistent. The anchored series matches the last KPI exactly. Its largest difference from 68 dated measurements was 8,151,210 bindings. At one catalogue cutoff the raw-label walk and a state-transition walk differed on 267 days by up to 12,214,109 bindings. Out-of-order imports alone cannot explain this. | A daily state projection refreshed for backfills, replacements and catalogue changes. The full history diagnostic takes about 21 minutes here. Keep it off the API path. | Decide whether to plot active population separately from net file activity. Keep additions, removals and net as event counts. |
| **A warning on the Import pages again** | "With warnings" came off on 2026-11-05 until data quality is settled (`09-import-platform.md`, D17). It sat on every daily file, so it said nothing; a sign that speaks only when a day's warnings jump from the usual, as 25-26 August did at 250 times, would be worth having back | Small: the daily counts are already in `dq_daily` | The owner's decision on data quality |
| **Finished rows for filtered breakdowns** - one row per (filter value, breakdown key) for subscribers and handsets | A breakdown counted by subscribers or handsets under a filter still merges per-model states: 2.4 s alone, up to 12 s with three such widgets loading together (ADR-017) | Several more refresh passes over the 1 GiB of states - estimated minutes of refresh time; measure first | Owner's decision; maybe dedicated hardware (`dedicated-hardware.md` §3) |
| **Copied-IMEI detection that can work** | The four rules cannot see two handsets at once; that needs timestamped registrations with the serving cell, EIR CheckIMEI logs, IMEISV (`docs/discovery/06-…`, "What would make a valid detection possible") | A new measure and rule, once the data exists | **The operator's data** |
| **Corrected files for 15 September to 20 October** | Shifted IMEIs carry other subscribers' handsets: about 20% of rows through 19 October, back to the ordinary 0.09% from 21 October (`15-feed-quality.md`, "Since then"); the `01…` re-encoding predates it (`docs/discovery/04-…`, `05-…`) | Re-import per day, `replace by date` | **The operator** |
| **The first machine's bulk-loaded originals are outside its file store** | 134 of its 135 pre-platform files are recorded at `D:/SQM/...`, a folder that no longer exists (they are on E: now), and the file store refuses any path outside its root ("stored path escapes the storage root") - so for every bulk-loaded day "Import again" and the original's download cannot work, wherever the file is. Found 2026-10-26 repairing four of those days, whose files were copied into the store first | Small: move each file into the store's root (same disk, so a rename) and record its store path; check every SHA-256 first | The owner: it moves the files out of the folder they are kept in |
| **A TAC import that loaded every row says "Partially completed"** | Both machines' imports of `DeviceDatabase_TAC4Oct2026.csv` (271,830 rows in, 271,830 imported, 0 rejected, 0 invalid) end `PARTIALLY_COMPLETED`: the job's own reminder that the version is not active yet is a warning, and a warning makes the job partial - while migration 010 says partial means rows were rejected (found 2026-10-25) | Small: the reminder as an info event, or TAC's completion judged by its rows; a test with a clean file | Priority |
| **TAC rows in the Import history show their dataset date** | The Import Center's TAC card now reads the snapshot's date (2026-10-20); the history table's Day column still shows none for TAC files | Small: the same join in the history read | Priority |
| **Examples behind each Data quality count** - a "show examples" drill-down per category on the page | The page shows only counts; seeing what a category holds took a generated document (`docs/discovery/07-data-quality-examples.md`, 2026-10-21). The selection rules are written and checked in `tools/quality_examples.py` | An endpoint per category group, audited like a lookup since it returns identifiers; a panel on the page | Owner's decision |
| **Time to a change per model** | The lifecycle's cohorts (time to a change, to an upgrade) are the whole network's only: a spell is stored as survival counts without its model, so a vendor or model filter narrows the moves and ages but not the cohorts | The model of each spell in `planning_tenure` (tens of thousands of models x cohorts x days - measure the rows first), and the survival read per model | Owner's decision |
| **The lifecycle stage's memory grows with the history** | The planning run's heaviest statement, the lifecycle stage, peaked at 1.32 GiB a chunk on the department VM at delivery 217 (2026-10-31) and at 1.52 GiB at delivery 236 (2026-11-03), 51 days of history later, reading 30% more rows: 65% of the VM's 2.5 GB statement limit (`19-network-planning.md` §6) | `Planning:Chunks` is a setting (32, from 1 to 256): 64 chunks halve each statement's range. Measure first what twice as many parts costs the in-order reads of the index (§3 there) | Priority; measure again with each month of history |
| **The operator's LTE and NR bands (N2)** | The band view lists every band's population but matches nothing until `OperatorBands:Lte` and `:Nr` hold the operator's real bands; a guessed list would make every match a claim (`19-network-planning.md` §5) | Configuration only: the band numbers, set in the deployment | **The operator** |
| **VoLTE readiness (N1)** | LTE is not VoLTE, and after a 3G switch-off voice needs it. The GSMA catalogue has no VoLTE field - 2 TACs mention it in free text (`19-network-planning.md` §1) | A per-model VoLTE flag, or IMS registrations per number, joined to the sunset classes | **The operator's data** |
| **eSIM-capable handset on a physical SIM (N3)** | The campaign question for an eSIM launch; the feed does not say whether a SIM is physical or an eSIM | The SIM type per IMSI (from the SIM inventory or the HSS), then one more class in the planning snapshot | **The operator's data** |
| **Trackers apart from other IoT (N5)** | The catalogue has no tracker device type; trackers are inside "IoT / M2M" with modules and routers | A maintained list of tracker models, or a rule on the module's marketing name, measured before use | Owner's decision |
| **Satellite service in use (N6)** | The view shows capability; who has a satellite plan or used one is not in the files | Subscription or usage data per number | **The operator's data** |
| **Day-anomaly strip on the risk page** | Not built: it would repeat what the feed-quality monitor already flags (ADR-014, M10) | - | Only if the feed becomes clean enough that it would say something new |

## Engineering

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **Subscriber identifiers in the repository's history** | On 2026-12-21 the current files lost about 330 real identifiers: six documents masked, ten test files, two comments and four scripts given stand-ins. Every earlier commit still holds them, on GitHub, GitLab and every clone. So does analytics migration 018, five IMSIs in a comment: the migrator refuses an applied migration whose text changed, so editing it would stop every installed database. | Making the repository private is a setting. Rewriting history needs a force-push, which the working agreements forbid, and a fresh clone everywhere; 018 needs a way to accept its former checksum. | The owner |
| **`binding_current` is read whole by every FINAL** | 1.26 billion row versions in 31 parts on the department's server and 958 million in 24 on the laptop on 2026-11-10; a statement that reads it with FINAL pays for every one, live or replaced (D18 measured 290 s for one count on the laptop). How many of them are replaced versions, and whether a scheduled merge of its parts is affordable - the laptop caps merges at 2 GiB (`dedicated-hardware.md`) - is not measured | A measurement first; then an `OPTIMIZE` schedule or partitioning | The dedicated hardware, or a quiet window on the server |
| **Monitoring history summarised by the hour** | A range of 90 days of events takes 0.7 to 3.7 s and the whole archive 1.5 to 2.8 s, or up to 6.2 s with a searched word (ADR-035, "What was not built"). Summaries by the hour would make years as quick as days | Medium: a second set of tables and a job that fills them | An installation that passes several years, or runs several APIs |
| **The chart palette's separation for colour-blind readers** | Measured with the dataviz validator for ADR-023. Light theme, default order: slots 7 and 8 are ΔE 3.8 apart for protanopia and 9.4 for normal vision, against a target of 8 and a floor of 15; slot 4 is under 3:1 on the surface. Dark theme: 4.2 and 9.0, and all eight sit above the lightness band. Mitigated where they appear by labels and legends, and most charts use two to four slots. Moving them changes colours people know, and the planning pages use them by meaning | Small to change, needs the owner's eye | A decision |
| **A pressure brake for the lanes** | ClickHouse reports `PSI_CPU_*`, `PSI_MEM_*` and `PSI_IO_*` in `system.asynchronous_metrics`, so it needs no access to the host. On the laptop two lanes ran at IO pressure of 11 to 19% with a 58% peak and nothing failed (ADR-021). No threshold can be set from that, and a run already gives way to people, which may leave it nothing to do | Small | The VM's first runs in lanes |
| **Several chunks of one run at once** | The chunks of a run are independent, and the statements are 80% CPU at one thread on a machine 86% idle, so this would go further than two lanes. Risk and Planning are about 80 minutes each alone (ADR-021) | Medium: a run hands out its chunks one at a time, and would have to claim them | The VM's first runs in lanes showing there is room |
| **Recheck filtered breakdowns on department data** | ecca302 limits the statement to one thread and the deployment's bounded memory budget. Peak locally was 610.5 MiB. The old 3.22 GiB VM result predates the merged partition. | Measure after the VM refresh under concurrent reads | A department measurement before deciding on a new projection |
| **Track planning memory as history grows** | The split in ecca302 lowered the measured class and unclassified peaks to 294.1 and 66.1 MiB locally. Lifecycle model pairs still need headroom under the 476 MiB budget. | Measure monthly before considering finer granularity and a table rebuild | A measured regression on the target hardware |
| **Time a compatible migration before service replacement** | bc3531a adds a SHA-specific early migration gate. The default still waits for completion. There is no new part rewrite to measure here. | Time a representative copy and confirm compatibility with the previous reader and worker | The next compatible rewrite in an isolated rehearsal |
| **Two more unread columns in `risk_sim_change_day`** | `new_imsis` and `old_imsis` have no reader, like the IMEI columns dropped in migration 033. They are capped at five, and past the cap which five is arbitrary: 171 of 36,018 rows on 2026-10-31, and they changed when that day was rebuilt with a different statement. The other 35,847 rows, and every count and flag, did not (checked against the department's server, 2026-11-05). A day's rows can therefore differ between machines in those two columns and nowhere else | A migration, as for the IMEIs | Owner's decision |
| **End-to-end browser tests** (Playwright) | Layout and flows are verified by hand in the browser pane; component tests run without CSS - the line-clamp bug of 2026-10-20 was invisible to them (`17-dashboard-builder.md`, known limitations) | Adds a dependency and browser downloads | Owner's decision |
| **Outside skills for reviews** | Emil Kowalski's 14 installed skills are behind their current version and only on the owner's Windows account, and `fix-layout-shift` would fit a finding of the audit. Cloudflare's security audit, for single changes to sign-in, permissions, exports and uploads, is not installed (`docs/design/resources.md`, 2026-12-13) | Small: two installations, pinned like Stageshow. They hold no code that reaches the product | The owner's decision |
| **A long table cut in a PNG export** | W8 checked a 247-row feed-quality table in both languages in PNG and PDF. The collapsed list prints complete rows and the omitted count above the next card. Opening all 247 rows on screen also kept the last row clear of its note. | Check the browser canvas limit with fully expanded tables and multiple long cards. CSV includes the complete data. | Keep the image-size check open |
| **GSMA device type labels in Persian** | The active catalogue had 19 distinct type values and 545 OS values at review. A translated display label for Smartphone or Tablet can preserve the original filter key. Translating OS names and versions would introduce many aliases. | Small dictionary for types only | Owner preference. Keep original values and OS names for now. |
| **Counts by Jalali month** | Monthly counts (new models, TAC arrivals) are counted by Gregorian month, so Persian shows "فوریهٔ ۲۰۲۶" (ADR-033, Decision 6). Persian readers plan by Jalali month | Medium: the marts would hold a second month key, or the pages sum days | The owner, if Persian readers ask for it |
| **Report text written for a live page** | A report cannot be hovered or clicked, yet some cards still say so: Daily change's note ends "hover a day for what was found" in a printout, and the SIMs-per-handset distribution draws a closed "As a table" disclosure into the image (the export review, 2026-11-09). The table is in the CSV, and the note is otherwise true | Small: a report variant of each such sentence, through `useReportMode` | Priority |

## Monitoring during outages

The replica journal and admission control are in ff34ef8 and 4cac344,
recovery tests in dde108a and 5a5da65, capture precision in 6e6f894 and
3e4bb09, and the port-restricted scrape in 1867a81. See the
[monitoring runbook](operations/monitoring.md#storage-and-failure-handling).

| What | Evidence | Cost | Waits on |
|---|---|---|---|
| Size the volume and connect alert delivery | A local crash drill exceeded the old 16,384-record limit, interrupted replay and recovered each original ID and timestamp. The cap, write failures and corrupted lines have tests. The configured byte budget is separate from actual filesystem exhaustion. | Measure sustained arrival rate and latency, simulate a read-only mount and full filesystem, confirm alert and clearance in the platform | Target volume and independent alert receiver |
| Time the journal on the deployed volume | Every API request waits for a write probe and a flushed line. Requests that arrive together share them since 2026-12-20, measured on the laptop only: the last of 40 at once was done after 41-47 ms on Windows and 34-212 ms in Docker's Linux, at the median ([monitoring](operations/monitoring.md#storage-and-failure-handling)). A slow volume slows every request. | Small: `tools/journal-timing.cs` against a directory on the volume's disk, in the SDK image | A quiet window on the VM; the volume OpenShift will give |
| Protect against total loss of a replica volume | Local durability covers process loss and PostgreSQL outages. It cannot recover destruction of the only copy. | A replicated volume or independent durable receiver | Site availability decision |

## Import formats and file dates (ADR-025, 2026-11-11)

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **A RAR's dictionary read before it is unpacked** | Unpacking a RAR allocates the dictionary it was made with: 32 MB by default, 71 MiB in all for both real files measured. An archive made with a 1 GB dictionary needs 1 GB inside an API container allowed 1.5. The allocation is guarded and refused in words, **and that path has never run**: making such an archive needs several gigabytes of memory, and the attempt on the laptop filled its disk | Small: the size is in the RAR 5 file header, a few dozen lines and a fixture, refused before any allocation | Such an archive to test with; nobody has sent one |
| **RAR 4 proven** | The reader supports it and no test does: WinRAR 7 no longer writes it and none was to hand (`Fixtures/Archives/README.md`) | One fixture and its assertions | A RAR 4 archive |
| **7z, tar, xz, bzip2, Zstandard unpacked** | They are recognised by their first bytes and refused by name. The owner asked for CSV, RAR and ZIP; GSMA sends RAR | Medium: SharpCompress reads 7z and tar, but each is a reader to measure, limit and test as RAR was; 7z needs the whole archive on disk and its own dictionary | A sender who uses one |
| **A gzip made of several joined together** | It is refused as damaged: the check compares what came out with the length and CRC-32 at the gzip's end, which describe only its last part. Chosen over the alternative, which is importing a gzip cut short as a short day - the runtime's reader does not say when it stops early | Medium: a gzip reader that reports where each part ends | Such a file; `gzip`, `pigz` and the carry script make one part |
| **A date given before the upload instead of after** | A file whose name has no date is uploaded, stored, and then asked about; the page says so at the start. A date field beside the drop zone would take it first | Small: the upload already accepts a date in code (`--import-file --date`), the page does not send one | Whether asking afterwards turns out to be a nuisance |
| **Overruling a date a name says plainly** | A misnamed file has to be renamed and sent again: a typed date is refused where the name says another, so that the record shows the correction as a name and not as a keystroke | Small | The owner's decision; no misnamed file has arrived |
| **Unpacking by the worker** | It is done in the request: 2.2 s to 6.4 s for the largest daily file. At those rates a 10 GB file would be 40 s to 2 minutes, inside the proxy's fifteen | Medium: a job kind or a second queue, and an answer that arrives later than the upload | Files of several gigabytes arriving packed; the dump is loaded from the shell |

## Deployment (ADR-007; `docs/operations/deployment/`)

Found while packaging the system for the department VM and MCI's OpenShift, 2026-10-22. The
decisions some of these wait on are numbered in `docs/operations/deployment/README.md`.

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **OpenShift manifests** (`deploy/openshift/`, Kustomize: base + dev/uat/prd) | The compose file is their specification (`03-mci-openshift.md` §2); untested manifests would be guesses about storage class names, the registry path and the ingress IP | Days, then a test in the dev namespace | The dev namespace and its delivery e-mail |
| **Originals in object storage** (an S3 `IImportFileStore`) | Written once, kept for ever, ~130 GiB a year: the shape object storage is for; ClickHouse reads S3 itself | An implementation of `IImportFileStore` and its tests | Stage 2, when the file volume grows |
| **Builds through Nexus** - the web Dockerfile takes the npm registry's credential as a BuildKit secret (`always-auth`), and every base image and package source points at Nexus | The same rule; the build arguments exist (`01-container-images.md`), the secret mount does not | Small | An MCR proxy in Nexus (05 §8, request 1). NuGet and npm go through Nexus already (2026-10-24) |
| **Red Hat UBI base images** | The red lines name Red Hat as the OS (§1-1 row 3); UBI's .NET 10 image did not pull from the laptop on 2026-10-22 | A build argument per Dockerfile, then the verification of `01-container-images.md` again | Decision 9 |
| **Enable the offsite archive and quarterly rehearsal** | 8cd46c3 and dc5f1cb provide a disabled daily job and an isolated restore once per quarter. Synthetic PostgreSQL and ClickHouse restores passed. The timer, remote copy, retention arrangements and site recovery objectives remain unverified. | A private mount, host scheduler, capacity and a monitored rehearsal with infrastructure | Approved destination and operating window. No real transfer yet. |
| **Audit trail to the SOC: switched on** | Built (ADR-028, cdd4492): syslog over TLS, RFC 5424 or JSON, from a cursor, with resend. Off on every server until `SQM_SYSLOG_*` is set | Configuration, and a test message the SOC confirms | **The SOC**: its collector's address, port, format and CA |
| **The administration paths on an entry point of their own** | Red lines §1-2 row 1. The owner left it to the security office on 2026-11-27 (ADR-031): in-app permissions on an internal-only system, every change audited and sealed. If the office refuses, nginx serves `/api/v1/users`, `/roles`, `/audit`, `/security`, `/integration/clients` and their pages on a second entry point reachable only from PAM's range | Small: nginx configuration and a test that the user entry point refuses those paths; no code | **The security office** |
| **The synthetic estate's 15 September shift** | `Sqm.Synthetic` does not model the source's shift of 15 September 2026 (`15-feed-quality.md`), so a test bed cannot show what the shifted-IMEI rules do | Small: a day range whose IMEIs carry another subscriber's handset, at the measured 20% | The UAT test bed |
| **High availability: PostgreSQL replication, ClickHouse replication with Keeper, a second site** | Red lines §2-3; `03-…` §5 sizes each | Medium to large; ClickHouse's is a migration of every table | Decision 7 |

## Integration API (ADR-024, 2026-11-09)

What the estate's figure v6 asks of PI and this API does not yet do. The full gap analysis is
`docs/integration/PI-INTEGRATION-MATRIX.md` §3; these are the items with a next step.

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **Population statistics for a system** | The dashboard's figures - bindings, subscribers and handsets by vendor, model, type and operating system, capability shares, the daily change - have no route in the integration API; a BI-like consumer has only the UI's session routes, which are not a contract (coverage review, 2026-11-10; ADR-024 amendments). No identifiers in any of them | Medium: routes over the marts with their own scope, and the counting-unit rule in every answer | A system asking for them |
| **Catalogue search for a system** | A model is read by its TAC only (`GET /devices/models/{tac}`). Finding models by brand or name, or the TACs of one model, is the Devices page's and has no integration route | Small to medium: the device list's read behind `inventory.read`, paged | A system asking for it |
| **Planning figures, risk lists and newly arrived models for a system** | Each exists for a person only. The risk lists name individuals' identifiers and would need their own scope and audit; planning's target lists already leave through an approved export (`19-network-planning.md` §4) | Medium each | A consumer, and for risk lists the owner's decision |
| **A machine delivering the daily file** | The daily file and the TAC catalogue arrive by a person's upload, or `--import-file` on the server; the estate's figure draws no such edge, and the red lines leave the intake path undecided (§1-1, SFTP) | An upload route for a client with its own scope, or an SFTP reader | The intake decision (`docs/operations/deployment/README.md`) |
| **Trying a request from the API reference** | Help > API reference gives copyable requests, no console - PI's own page rather than Swagger UI's *Try it out*, the owner's choice of 2026-11-12: a console would have a system's secret typed into a browser page | Small, if a safe credential exists - a short-lived token minted for the signed-in administrator | A need for it; the owner's decision |
| **An audio alternative to the captcha** | The Persian captcha (ADR-026) is a picture only, so a person who cannot see it is held at the third failed sign-in. The red line does not ask for audio, and Persian audio would need recordings of each character; an administrator can still reset the password | Medium: recorded characters, noise mixed in, a second route; and the same OCR-style measurement against speech recognition | A person who needs it; the owner's decision |
| **Declared swaps in the risk rules** | A swap CRM declared explains an observed SIM change; today both are shown side by side and the rules count the change regardless | A join in the risk snapshot on `integration.declared_event`, and a rule for how a declared change discounts the evidence | Real events from Lodestone, to know their volume and quality; the owner's decision |
| **BI's usage and SNQM's per-model quality feeds** (v6 E2) | Drawn into PI; no format, schedule or sample exists, and an intake now would invent their data model | An import source each, like SQM's | Each system's interface |
| **GSMA catalogue sync** (v6 E1) | Today a versioned upload by hand (ADR-009); activations are now published as events | A scheduled fetch, and a decision whether activation stays a person's step | GSMA access for PI |
| **Signalling taps** (v6 E3: ULR, AIR, SRI-SM, ATI) | IMEI-SV, software version and visited network on every attach; the landscape's most valuable input to PI | A tap, a streaming intake, and lifting the "no streaming" non-goal (`01-overview.md`) | The network team; the owner's decision |
| **eUICC inventory: EID and profile state** | No feed carries them; the API refuses an EID with that reason | An RSP or Fusionflow feed | Who owns profile stock (doc 20, question 4) |
| **mTLS between Lodestone and PI** | Client credentials authenticate the caller; mTLS would also pin the network peer | An ingress setting and certificates from MCI's CA | MCI's platform; Lodestone |
| **A list-sized target resolver for Skyconnect** (v6 E7) | The batch lookup takes 50 identifiers; a campaign is millions of cards, today an approved CSV carried by a person (`19-network-planning.md` §4) | A streamed, approved, audited export through the API | Keyset references and contract data, which PI does not hold |

## Interface: what W9b left by hand (2026-12-19)

Each is named, with its reason, in `frontend/tests/unit/design-system/sharedParts.spec.ts`. Each would change a shared part or a
page's look, so each waits on the owner's yes (`docs/architecture/21-design-governance.md`).

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **The two hand-drawn charts as shared charts** | A device's timeline chart and the binding timeline say each day's or period's figures in `title=`, a note only a pointer finds (R26). A shared chart would give a tooltip a keyboard reaches, report mode and the appearance settings | Two charts, their report mode and tests | The owner's yes |
| **A success tone for `Notice`** | The password changed and an image approved are drawn by hand, because `Notice` has only info, warning and danger. The tokens exist (`--c-success-subtle`) | One tone and its test | The owner's yes |
| **Groups in `DataTable`** | The quality signals' card writes its own table because its rows stand in groups under headings of their own (R33) | A group row in the shared table, its sorting and keyboard | The owner's yes |
| **A shared inline confirmation** | "Copied" and "Saved" are each a live line drawn by hand beside their button | A small part and its test | The owner's yes |
| **A fieldset in `Field`** | A group of check boxes writes its own error under its legend in two dialogs (new user, integration client) | A `group` field with a legend | The owner's yes |

## Interface: what the second audit left (W11, 2026-12-20)

The first audit's scripts run again on the version after W1b to W10 (`docs/design/audit.md`, "The audit again"). What a person would
notice is written as a row here. Each would change a page's look or a shared part, so each waits on the owner's yes
(`docs/architecture/21-design-governance.md`).

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **Targets under 24 px** | Measured by size alone, at 1440 px in English: links on names in tables (New models 49, the users' and roles' names), the API reference's contents (54), each image card's source link and score (96 on a page of 48 cards), Explorer's column chips (11, 22 px high) and an import's "Show detail" (8). WCAG 2.2's 2.5.8 accepts a small target with room around it; these were not measured for room | Taller links in table rows and a larger chip: each page's look | The owner's yes |
| **Two pages start lower than before** | Imports 145 → 187 px and Security 141 → 152: the line of worker state and the audit trail's banner stand between the page header W5 gave every page and the content | Moving each into the header's status, as W5 did for the others | The owner's yes |
| **Boxes that scroll inside a page** | Three are left, none new: the quality signals' card on Data quality and the two tables of Bands and 5G | A table that grows or pages, as R33 does elsewhere | The owner's yes |
| **The legend is the only way to hide a class, and the keyboard cannot reach it** | Raised by W1b's report: on 2G/3G sunset and eSIM a class is hidden by clicking its name in the legend, which ECharts draws on the canvas and gives no focus | A row of toggles beside the chart, or ECharts' own keyboard options if they reach the legend | The owner's yes |
| **Two charts say a segment's figures to the pointer only** | `CompositionBar` and `VendorMovementChart` put each segment's figures in `title=` (R26), like the two hand-drawn charts above | A tooltip the keyboard reaches | The owner's yes |

## Identity and access (recorded as not built)

| What | Status |
|---|---|
| LDAP / Active Directory | The seam exists (`IPasswordAuthenticator`, `provider` / `external_id`) |
| OIDC | A callback endpoint mapping a subject claim onto `external_id` |
| SMPP over TLS, and delivery receipts | The SMPP sender speaks plain TCP, as SMPP inside a data centre usually is, and asks for no receipt. Either is small to add if MCI's gateway requires it. PI's short code comes through MCI's Bulk Sender instead (ADR-032); SMPP stays for an SMSC reached directly | What MCI's SMSC operators say |
| Delivery reports and incoming messages from MCI's Bulk Sender | The Bulk Sender calls a URL the customer gives it, with batches of up to 200, 300 ms to answer, up to 30 calls at once, and no authentication its documents define (Url-001, Url-002; `docs/integration/MCI-BULK-SENDER.md` §4). A report would show on the Security page whether a notice reached the administrator's phone (DELIVRD, EXPIRED, DND), which nothing tells PI today. Cost, medium: the sender keeps each message's id in a table of messages sent; an endpoint behind a long secret in its path and nginx's list of the Bulk Sender's addresses, answering in milliseconds by one insert per batch; a column on the Security page. Needs the owner's decision to take calls from the Bulk Sender, and the connection requested (red lines §1-4 row 5). Nothing would read an incoming message: a reply-to-lock is a feature of its own (ADR-032). **The owner, 2026-11-29: the delivery-report receiver is built once the first real code has arrived through the Bulk Sender, not before** |
