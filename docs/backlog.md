# Backlog — suggested, not built

**Status:** living document, started 2026-10-20 at the product owner's request. Improvements that
were suggested and deliberately not built yet - for tokens, priority, or a decision still to be
made - so they are not lost between sessions. Each says what it is, the evidence behind it, the
rough cost, and what it waits on. When one is built, remove it here and name the commit.

Reviewed on the local priority branch. See the [resilience runbook](operations/deployment/06-resilience.md).

- Daily import reconciliation and measurement of the dashboard difference are in 93b3d86 and 430c19e. The owner chose both series. dbef505 and ba9d021 publish verified daily states alongside file activity. c20c281 separates their charts. b5201c6 and ca87a8e check corrections and the historical population.
- Password policy on both forms is in 8d3c4ec and 430c19e. Notices to replaced verified contacts are in 7a3a24e. Mounted settings and overlapping authenticator keys are in 00a2354 and 7841d20, with coverage in 14e2704 and 6081d83.
- One-time analytics seeds are in 55597fe, worker cancellation in d99eee0 and bounded publication checks in 1f77d46. Populated grants and the restricted Explorer session are in d86260f.
- Worker liveness, lane metrics and engine scraping are in b24ec44 and eb8b168. Capacity-aware parallel work and yielding to interactive reads already shipped in a534717 and 075a1ee. Further chunk concurrency still needs evidence.
- The old dashboard timeout already has serial execution and cancellation in 1060236 and 7e17266. The first department deployment already ran, as recorded in [the pipeline history](operations/deployment/05-department-ci-cd.md). Neither needs a duplicate change.

Reviewed on the local backlog branch. The product owner deferred device type and operating system display translations. Keep both catalogue values unchanged.

- A clean TAC import can complete while its version waits for activation (a96d9ae). History, date filters and detail now agree with the snapshot day (74c599d). Old jobs keep their recorded statuses. 069d911 keeps a newly loaded catalogue out of the superseded revision labels in both history and the dashboard.
- bf7150f adds the optional shifted-radio period to the fictional estate. 36ba1a3 checks the dictionary in RAR 5 headers before opening the decoder. d37e612 exercises a stored RAR 4 volume and rejects a changed payload.
- d6a6981 and 005b427 keep the feed caveat in print and PNG without a hover instruction or closed table control. 4058356 and 5c5d9ce continue a long list on whole rows. b6cd474 checks 247 and 193 visible rows side by side. Both languages retained the exact order across two PNGs at 2400 pixels wide. Maximum canvas height was 13,900 pixels in English and 13,868 in Persian.
- b00edd6 explains the population difference. 9e43bd5 and ec2af2d measure the effect of the unknown handset and count replaced versions. e8984c6 checks legacy originals without adopting them.
- b766ed9 exercises a read-only filesystem and a full temporary volume. 2c60355 adds a spacing check alongside the audit's size-only count.

Items that exist only because of the laptop are in `docs/operations/dedicated-hardware.md`, not
here.

`docs/research/2026-12-feature-study.md` (2026-12-22) lists 28 new features and 24 improvements, each with
its evidence and a size, awaiting the owner's choice. It says what became of every item of
`docs/research/2026-10-feature-research.md` and replaces that list's order. An item moves here once it is
chosen or deferred with a reason.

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
| **Rebuild only the days a delivery changed in the daily population** | After each import batch the worker rebuilds the daily population from every binding's ordered history (migration 038), whichever days the batch touched. On the department VM that took 1,374 s and 1,473 s, at 617 and 638 MiB, after the first two imports that had it (2026-12-21), reading about 1.45 billion rows each time; on the laptop 936 s. It was 23 of the 40 minutes the newest day's file took, and a release waits for an import to finish. With unchanged inputs it is skipped in 1.4 s | Medium: a pass that folds only the changed days, checked against the full pass | More than one file a day, or a release that cannot wait |
| **Historical SIM and handset changes** | Across 34 published days in January and February, excluding only the placeholder IMEI reduced handset changes from 7,027,725 to 5,893,933 number-days. SIM changes went from 87,142 to 85,361 with 1,859 removed and 78 newly visible. All 68 original counts matched their published marts. | Review both units and rebuild consistently across history if approved. No backfill ran. | Owner decision on the historical definition and a rebuild window |
| **A warning on the Import pages again** | "With warnings" came off on 2026-11-05 until data quality is settled (`09-import-platform.md`, D17). It sat on every daily file, so it said nothing; a sign that speaks only when a day's warnings jump from the usual, as 25-26 August did at 250 times, would be worth having back | Small: the daily counts are already in `dq_daily` | The owner's decision on data quality |
| **Finished rows for filtered breakdowns** - one row per (filter value, breakdown key) for subscribers and handsets | A breakdown counted by subscribers or handsets under a filter still merges per-model states: 2.4 s alone, up to 12 s with three such widgets loading together (ADR-017) | Several more refresh passes over the 1 GiB of states - estimated minutes of refresh time; measure first | Owner's decision; maybe dedicated hardware (`dedicated-hardware.md` §3) |
| **Copied-IMEI detection that can work** | The four rules cannot see two handsets at once; that needs timestamped registrations with the serving cell, EIR CheckIMEI logs, IMEISV (`docs/discovery/06-…`, "What would make a valid detection possible") | A new measure and rule, once the data exists | **The operator's data** |
| **A new full dump, compared (NF-21)** | At least 31% of the bindings called active can no longer be true, because the feed never removed them (`research/2026-12-feature-study.md`, 2.3). Only a fresh dump can say which | An import that compares the dump with PI's own state, and reports the difference before anything is replaced | **Off for now**: on 2026-12-22 the owner can ask the operator for no further dump |
| **Corrected files for 15 September to 20 October** | Shifted IMEIs carry other subscribers' handsets: about 20% of rows through 19 October, back to the ordinary 0.09% from 21 October (`15-feed-quality.md`, "Since then"); the `01…` re-encoding predates it (`docs/discovery/04-…`, `05-…`) | Re-import per day, `replace by date` | **The operator** |
| **Originals outside the file store** | The current read-only inventory counted 131 present records with absolute paths and 54,228,714,649 declared bytes. This counts records only. Use `tools/check_originals.py` with the unpacked source folder for matches. | Verify size, SHA-256 and duplicates before any separate move and ledger update. | Access to the original volume and the owner’s relocation decision |
| **Examples behind each Data quality count** - a "show examples" drill-down per category on the page | The page shows only counts; seeing what a category holds took a generated document (`docs/discovery/07-data-quality-examples.md`, 2026-10-21). The selection rules are written and checked in `tools/quality_examples.py` | An endpoint per category group, audited like a lookup since it returns identifiers; a panel on the page | Owner's decision |
| **Time to a change per model** | The lifecycle's cohorts (time to a change, to an upgrade) are the whole network's only: a spell is stored as survival counts without its model, so a vendor or model filter narrows the moves and ages but not the cohorts | The model of each spell in `planning_tenure` (tens of thousands of models x cohorts x days - measure the rows first), and the survival read per model | Owner's decision |
| **Measure the lifecycle stage on the department VM** | The local query log contained 193 completed inserts referencing planning_tenure and peaked at 274,333,998 bytes. This cannot establish headroom on the VM. See `19-network-planning.md` §6. | Compare monthly peak, rows read and cost of additional parts before changing Planning:Chunks. | Monthly measurement on the target hardware |
| **The operator's LTE and NR bands (N2)** | The band view lists every band's population but matches nothing until `OperatorBands:Lte` and `:Nr` hold the operator's real bands; a guessed list would make every match a claim (`19-network-planning.md` §5) | Configuration only: the band numbers, set in the deployment | **The operator** |
| **VoLTE readiness (N1)** | LTE is not VoLTE, and after a 3G switch-off voice needs it. The GSMA catalogue has no VoLTE field - 2 TACs mention it in free text (`19-network-planning.md` §1) | A per-model VoLTE flag, or IMS registrations per number, joined to the sunset classes | **The operator's data** |
| **eSIM-capable handset on a physical SIM (N3)** | The campaign question for an eSIM launch; the feed does not say whether a SIM is physical or an eSIM | The SIM type per IMSI (from the SIM inventory or the HSS), then one more class in the planning snapshot | **The operator's data** |
| **Trackers apart from other IoT (N5)** | The catalogue has no tracker device type; trackers are inside "IoT / M2M" with modules and routers | A maintained list of tracker models, or a rule on the module's marketing name, measured before use | Owner's decision |
| **Satellite service in use (N6)** | The view shows capability; who has a satellite plan or used one is not in the files | Subscription or usage data per number | **The operator's data** |
| **A vendor name the map misses** | GSMA writes some Xiaomi models under "Beijing Xiaomi Electronics Co Ltd", which `tac_vendor_map` does not know: 31 models on 33,366 bindings stand beside Xiaomi's 26.9 million in every count by vendor (laptop, 31 October 2026) | Small: a row in the seed, and the marts by vendor rebuilt at the next delivery | A look at the other raw names at the same time |
| **Notifications by e-mail (NF-13)** | A held file or a missing day is told on the page only (ADR-040), so nobody is told while nobody is signed in. The rows, the permissions and each person's choices are there already | Small: a sender beside the security notices', and one more switch for each kind | A mail relay for the department's server |
| **Day-anomaly strip on the risk page** | Not built: it would repeat what the feed-quality monitor already flags (ADR-014, M10) | - | Only if the feed becomes clean enough that it would say something new |

## Engineering

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **Subscriber identifiers in the repository's history** | On 2026-12-21 the current files lost about 330 real identifiers: six documents masked, ten test files, two comments and four scripts given stand-ins. Every earlier commit still holds them, on GitHub, GitLab and every clone. So does analytics migration 018, five IMSIs in a comment: the migrator refuses an applied migration whose text changed, so editing it would stop every installed database. | Making the repository private is a setting. Rewriting history needs a force-push, which the working agreements forbid, and a fresh clone everywhere; 018 needs a way to accept its former checksum. | The owner |
| **Cost of merging binding_current** | Local measurement with stable parts found 949,050,975 physical versions in 20 parts and 517,147,677 keys under FINAL. The difference is 431,903,298 superseded versions. This does not measure reclaimable disk space. | Measure write amplification and query latency on a representative copy. No merge or partition change ran. | A quiet rehearsal on the target hardware |
| **Monitoring history summarised by the hour** | A range of 90 days of events takes 0.7 to 3.7 s and the whole archive 1.5 to 2.8 s, or up to 6.2 s with a searched word (ADR-035, "What was not built"). Summaries by the hour would make years as quick as days | Medium: a second set of tables and a job that fills them | An installation that passes several years, or runs several APIs |
| **The chart palette's separation for colour-blind readers** | Measured with the dataviz validator for ADR-023. Light theme, default order: slots 7 and 8 are ΔE 3.8 apart for protanopia and 9.4 for normal vision, against a target of 8 and a floor of 15; slot 4 is under 3:1 on the surface. Dark theme: 4.2 and 9.0, and all eight sit above the lightness band. Mitigated where they appear by labels and legends, and most charts use two to four slots. Moving them changes colours people know, and the planning pages use them by meaning | Small to change, needs the owner's eye | A decision |
| **A pressure brake for the lanes** | ClickHouse reports `PSI_CPU_*`, `PSI_MEM_*` and `PSI_IO_*` in `system.asynchronous_metrics`, so it needs no access to the host. On the laptop two lanes ran at IO pressure of 11 to 19% with a 58% peak and nothing failed (ADR-021). No threshold can be set from that, and a run already gives way to people, which may leave it nothing to do | Small | The VM's first runs in lanes |
| **Several chunks of one run at once** | The chunks of a run are independent, and the statements are 80% CPU at one thread on a machine 86% idle, so this would go further than two lanes. Risk and Planning are about 80 minutes each alone (ADR-021) | Medium: a run hands out its chunks one at a time, and would have to claim them | The VM's first runs in lanes showing there is room |
| **Recheck filtered breakdowns on department data** | ecca302 limits the statement to one thread and the deployment's bounded memory budget. Peak locally was 610.5 MiB. The old 3.22 GiB VM result predates the merged partition. | Measure after the VM refresh under concurrent reads | A department measurement before deciding on a new projection |
| **Track planning memory as history grows** | The split in ecca302 lowered the measured class and unclassified peaks to 294.1 and 66.1 MiB locally. The moves between models passed the 477 MB on the department's server in December; since they are counted by number they take 331 MB there (`19-network-planning.md`, "Answers that are kept"). | Measure monthly before considering finer granularity and a table rebuild | A measured regression on the target hardware |
| **A planning view makes its first reader wait** | An answer is kept once it was read (`19-network-planning.md`, "Answers that are kept"). On the department's server the first opening after a planning run took 18.8 s on Satellite and on IoT, 9.3 s and then 7.3 s on Lifecycle, and 5.5 s on 2G/3G (2026-12-24) | The API reads each unfiltered view once when it sees a new published run: about a minute of one thread, at the priority of background work | Nothing |
| **Time a compatible migration before service replacement** | bc3531a adds a SHA-specific early migration gate. The default still waits for completion. There is no new part rewrite to measure here. | Time a representative copy and confirm compatibility with the previous reader and worker | The next compatible rewrite in an isolated rehearsal |
| **Two more unread columns in `risk_sim_change_day`** | `new_imsis` and `old_imsis` have no reader, like the IMEI columns dropped in migration 033. They are capped at five, and past the cap which five is arbitrary: 171 of 36,018 rows on 2026-10-31, and they changed when that day was rebuilt with a different statement. The other 35,847 rows, and every count and flag, did not (checked against the department's server, 2026-11-05). A day's rows can therefore differ between machines in those two columns and nowhere else | A migration, as for the IMEIs | Owner's decision |
| **Browser checks in CI** | The [report fixture](../frontend/tests/browser/report.html) runs through Vite without a backend, a new package or a download. Other authenticated flows still need an isolated runner. | Choose and provision the CI browser and a disposable estate | Owner decision on browser dependencies and CI |
| **Outside skills for reviews** | Emil Kowalski's 14 installed skills are behind their current version and only on the owner's Windows account, and `fix-layout-shift` would fit a finding of the audit. Cloudflare's security audit, for single changes to sign-in, permissions, exports and uploads, is not installed (`docs/design/resources.md`, 2026-12-13) | Small: two installations, pinned like Stageshow. They hold no code that reaches the product | The owner's decision |
| **Catalogue translations deferred by owner** | Preserve the original GSMA type, operating system and version values in both languages and as filter keys. | No current work | Revisit only on request |
| **Counts by Jalali month** | Monthly counts (new models, TAC arrivals) are counted by Gregorian month, so Persian shows "فوریهٔ ۲۰۲۶" (ADR-033, Decision 6). Persian readers plan by Jalali month | Medium: the marts would hold a second month key, or the pages sum days | The owner, if Persian readers ask for it |

## Monitoring during outages

The replica journal and admission control are in ff34ef8 and 4cac344,
recovery tests in dde108a and 5a5da65, capture precision in 6e6f894 and
3e4bb09, and the port-restricted scrape in 1867a81. See the
[monitoring runbook](operations/monitoring.md#storage-and-failure-handling).

| What | Evidence | Cost | Waits on |
|---|---|---|---|
| Size the volume and connect alert delivery | A local crash drill exceeded the old 16,384-record limit, interrupted replay and recovered each original ID and timestamp. The cap, write failures and corrupted lines have tests. A read-only root and an exhausted 1 MiB temporary volume both returned 503 with Retry-After. Liveness remained 200. The block metric cleared after space was released. | Measure sustained arrival rate and latency on the deployment and confirm independent alert delivery and clearance | Target volume and independent alert receiver |
| Time the journal on the deployed volume | Every API request waits for a write probe and a flushed line. Requests that arrive together share them since 2026-12-20, measured on the laptop only: the last of 40 at once was done after 41-47 ms on Windows and 34-212 ms in Docker's Linux, at the median ([monitoring](operations/monitoring.md#storage-and-failure-handling)). A slow volume slows every request. | Small: `tools/journal-timing.cs` against a directory on the volume's disk, in the SDK image | A quiet window on the VM; the volume OpenShift will give |
| Protect against total loss of a replica volume | Local durability covers process loss and PostgreSQL outages. It cannot recover destruction of the only copy. | A replicated volume or independent durable receiver | Site availability decision |

## Import formats and file dates (ADR-025, 2026-11-11)

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **Compressed RAR 4** | d37e612 covers a stored legacy volume and a corrupted payload. Compressed legacy streams still need a sample. | Exercise the codec with a synthetic compressed fixture. | A compatible writer or non-sensitive fixture |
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
| **High availability: PostgreSQL replication, ClickHouse replication with Keeper, a second site** | Red lines §2-3; `03-…` §5 sizes each | Medium to large; ClickHouse's is a migration of every table | Decision 7 |

## Integration API (ADR-024, 2026-11-09)

What the estate's figure v6 asks of PI and this API does not yet do. The full gap analysis is
`docs/integration/PI-INTEGRATION-MATRIX.md` §3; these are the items with a next step.

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **Population statistics for a system** | The dashboard's figures - bindings, subscribers and handsets by vendor, model, type and operating system, capability shares, the daily change - have no route in the integration API; a BI-like consumer has only the UI's session routes, which are not a contract (coverage review, 2026-11-10; ADR-024 amendments). No identifiers in any of them | Medium: routes over the marts with their own scope, and the counting-unit rule in every answer | A system asking for them |
| **The swap check for a system (NF-01)** | When a number last changed SIM or handset, and whether it may have changed hands. The product answers it for a person (proposal 10); a system would get an age band ("changed in the last 7 days"), in the shape of CAMARA's SIM Swap and Device Swap, not a date | Small: one route with its own scope and audit over the same answer | The owner names who may ask |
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
| **Three exports that say nothing when they are refused** | A masked risk list, and the CSV of a planning breakdown and of a lifecycle table, are asked for without catching a refusal: the button stops turning and nothing is said. Seen while the exports that name somebody were rebuilt (2026-12-23), which do say it | One line on each page, in the place where the page says its other errors | The owner's yes |
| **A fieldset in `Field`** | A group of check boxes writes its own error under its legend in two dialogs (new user, integration client) | A `group` field with a legend | The owner's yes |

## Interface: what the second audit left (W11, 2026-12-20)

The first audit's scripts run again on the version after W1b to W10 (`docs/design/audit.md`, "The audit again"). What a person would
notice is written as a row here. Each would change a page's look or a shared part, so each waits on the owner's yes
(`docs/architecture/21-design-governance.md`).

| What | Why, and the evidence | Cost | Waits on |
|---|---|---|---|
| **Targets under 24 px** | Measured by size alone, at 1440 px in English: links on names in tables (New models 49, the users' and roles' names), the API reference's contents (54), each image card's source link and score (96 on a page of 48 cards), Explorer's column chips (11, 22 px high) and an import's "Show detail" (8). WCAG 2.2's 2.5.8 accepts a small target with room around it; the original audit did not measure room. The new spacing screen (2c60355) at the largest text size found 20–21 small targets and 6–8 possible conflicts on the default dashboard across both languages and themes at 1280, 1440 and 1920 px. History with one synthetic job and its detail showed none. These are geometric candidates for inspection, not confirmed accessibility failures | Taller links in table rows and a larger chip: each page's look | The owner's yes |
| **Two pages start lower than before** | Imports 145 → 187 px and Security 141 → 152: the line of worker state and the audit trail's banner stand between the page header W5 gave every page and the content | Moving each into the header's status, as W5 did for the others | The owner's yes |
| **Boxes that scroll inside a page** | Three are left, none new: the quality signals' card on Data quality and the two tables of Bands and 5G | A table that grows or pages, as R33 does elsewhere | The owner's yes |
| **The legend is the only way to hide a class, and the keyboard cannot reach it** | Raised by W1b's report: on 2G/3G sunset and eSIM a class is hidden by clicking its name in the legend, which ECharts draws on the canvas and gives no focus | A row of toggles beside the chart, or ECharts' own keyboard options if they reach the legend | The owner's yes |
| **The tallest upright bar loses the top of its label** | Data quality, "How long the feed held a binding": the figure above the tallest bar (495.2M) is drawn half outside the plot, in both languages. Seen on 2026-12-24 while the pages were opened on the real data; the chart is older | A little room above the plot in `BarChart` when its bars stand upright | The owner's yes |
| **Figures broken in two on a half-width card** | Data-quality signals on the Operations dashboard, in English at 1440 px: "1,575,693" stands as "1,575,6" over "93", and the title "Bindings" as "Binding" over "s". Found on 2026-12-24 by a script that looks for a word drawn on two lines; the card is older. In a Persian picture of the Security and risk dashboard the readiness card breaks "283" into "28" over "3" and the heading of its column in three, and Evidence quality breaks two of its headings | `whitespace-nowrap` on the columns of figures, and in a report words that break only where they cannot fit (`overflow-wrap: break-word`) | The owner's yes |
| **A long gap in the deliveries is one message a day** | The bell tells each missing day by itself: a made-up month and more without files gave 97 messages in one evening (2026-12-24). The six gaps of 2026 were one to three days long, so it has not happened | One message for a run of missing days, "No file has arrived for 1 to 18 December" | It happening |
| **The unit in a risk list's "More than" field is cut** | "SIMs (IMSIs)" stands as "SIMs (IM…" beside the figure, at every window size: `TextField` gives a unit 56 px at most and the field is 160 px wide. Seen on 2026-12-24; the field is older | The word "SIMs" alone as the unit, or a wider field | The owner's yes |
| **The guide in a Persian CSV archive is half English** | `about.txt` has Persian headings, and under them each file's scope note and cautions as the server writes them, in English (`DashboardCsvWriter`, since 2026-12-12). A picture and a printout say the cautions in Persian since 2026-12-24. In both languages a card without a title of its own is named by its type, "population.trend", since the server does not know the cards' names | The same sentences in Persian on the server: 23 cautions and about 25 scope notes. The page sends the names it shows | Somebody who reads the archive's guide in Persian |
| **Four flaws of older cards in an export** | Seen on 2026-12-24 in real Persian pictures, where nothing can be pressed (`ReportView`: "No drag handles, menus or buttons"). Key figures, Risk readiness, Evidence quality and Freshness print their help mark. Freshness names four of the six gaps in the deliveries and leaves two behind "2 more periods". Recent imports writes the source directly against the file's name, "SQMdaily_subs…". Vendor movement draws its note over its last two rows where long names wrap: the box of its bars is no scroll box, so `verticalOverflow` (`reportFit.ts`) does not see that it is too low | Nothing in `HelpTip` in a report, every gap in a report, the file's name on a line of its own, and `[data-card-plot]` counted in `verticalOverflow` | The owner's yes |
| **Two charts say a segment's figures to the pointer only** | `CompositionBar` and `VendorMovementChart` put each segment's figures in `title=` (R26), like the two hand-drawn charts above | A tooltip the keyboard reaches | The owner's yes |

## Identity and access (recorded as not built)

| What | Status |
|---|---|
| LDAP / Active Directory | The seam exists (`IPasswordAuthenticator`, `provider` / `external_id`) |
| OIDC | A callback endpoint mapping a subject claim onto `external_id` |
| SMPP over TLS, and delivery receipts | The SMPP sender speaks plain TCP, as SMPP inside a data centre usually is, and asks for no receipt. Either is small to add if MCI's gateway requires it. PI's short code comes through MCI's Bulk Sender instead (ADR-032); SMPP stays for an SMSC reached directly | What MCI's SMSC operators say |
| Delivery reports and incoming messages from MCI's Bulk Sender | The Bulk Sender calls a URL the customer gives it, with batches of up to 200, 300 ms to answer, up to 30 calls at once, and no authentication its documents define (Url-001, Url-002; `docs/integration/MCI-BULK-SENDER.md` §4). A report would show on the Security page whether a notice reached the administrator's phone (DELIVRD, EXPIRED, DND), which nothing tells PI today. Cost, medium: the sender keeps each message's id in a table of messages sent; an endpoint behind a long secret in its path and nginx's list of the Bulk Sender's addresses, answering in milliseconds by one insert per batch; a column on the Security page. Needs the owner's decision to take calls from the Bulk Sender, and the connection requested (red lines §1-4 row 5). Nothing would read an incoming message: a reply-to-lock is a feature of its own (ADR-032). **The owner, 2026-11-29: the delivery-report receiver is built once the first real code has arrived through the Bulk Sender, not before** |
