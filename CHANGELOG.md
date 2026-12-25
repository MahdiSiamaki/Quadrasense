# Changelog

Every notable change to Quadrasense, newest first, each with the pull request that made it. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), with one kind of change added to its six:
**Documentation**, for the record of what was decided and measured rather than the system itself.

Quadrasense has no version numbers. `main` is deployed to the department's VM each time a finished feature
reaches the department's GitLab ([Deploying](README.md#deploying)), so the changelog is kept by month. A
pull request adds its own line ([CONTRIBUTING](CONTRIBUTING.md#the-changelog)).

## 2026-12

### Added

- The system described for MCI's OpenShift: its Kubernetes files for development, acceptance, production and the recovery
  site, every connection between the parts encrypted and only the needed ones open, MCI's own pipeline, and a runbook; tried
  on a small Kubernetes with an ArgoCD of its own ([#153])
- The administrators are told a month, a week and at the end that the web certificate runs out, and alerts watch it and every
  disk at 70 and 85% ([#153])
- Which handset a number is on now, how sure that is, and when its SIM and its handset last changed, on every lookup of a
  number or a SIM ([#148])
- The second SIM: whose phones hold our SIM in one slot and whose in both, physical phones beside handsets, and which
  brands keep their customers, on Network planning and as dashboard cards ([#148])
- A gate before a daily file enters: one unlike the 28 files before it waits for a person, and three more measures of
  each file stand on Data quality ([#148])
- A bell with ten kinds of news, each for whom it concerns, and notes on days that every chart by day shows ([#148])
- Resilience: each request's observation is journaled before it is answered, with probes and flushes shared between
  requests; credentials read from mounted files; key rotation that keeps authenticators and audit seals valid; a
  warning to the previous contact; worker metrics inside the data network; opt-in offsite archives and restore drills
  ([#142])
- The Help Center: every help tip leads to an article that exists, opened beside the page at the part it names - twelve
  topics, the terms, and an article for each of the 33 dashboard widgets with a worked example in rounded real figures,
  in English and Persian, searched in both ([#138])
- Shared parts and tokens - fields, lists, checkboxes, notices, status badges, a table with an opened row, help tips
  and the article panel - first used by Monitoring ([#131])
- Monitoring keeps its history for good in PostgreSQL: operational logs and resource readings for any period,
  compared with the one before, searched and exported ([#119])
- Monitoring: the API's health, its last hour, recent requests and faults, the audit log with filters and exports,
  and every version in service ([#118])
- Persian: every other page, the guides and the API reference; the API's sentences, account messages and
  CSV downloads in the reader's language ([#116])
- A licence (all rights reserved), this changelog and a guide to contributing ([#114])
- Persian: what every dashboard card draws ([#113])
- Persian: the dashboard's catalogue and every widget's settings ([#112])
- Sign-in: offer the other language, by its own name ([#111])
- Persian: the dashboard's frame, right to left ([#109])
- Persian: the sign-in pages, and every tab named in the page's language ([#108])
- Persian: the shared components, and a Jalali date field ([#107])
- Persian: Jalali dates with the Gregorian on hover, and identifiers that read left to right ([#106])
- The groundwork for Persian with right to left: vue-i18n, the language as an appearance setting, the shell,
  Settings and Appearance in Persian, and Vazirmatn for every Persian word ([#104])

### Changed

- Which two IMEIs are one phone is learned from the network at each planning run instead of taken from two patterns:
  98.5% of the pairs that can be found are, against 55.8% ([#148])
- A risk entry is judged by its own evidence, where a whole list was held at Anomaly, and says when it is new ([#148])
- Device Population: the estimated active bindings, rebuilt from every binding's history after each import and checked
  against the KPI, are drawn apart from the file's daily adds, removes and no-change events, and a day not yet
  verified is left blank ([#144])
- W9b: every page and dialog left uses the shared fields, lists, tables and notices; hover notes become help tips or
  words, links stand on names, and what stays by hand is named with its reason ([#137])
- Risk lists and the Imports table fit their page: the rule's own measure first, a row's reasons and other measures
  one click away, and the analysis closed until asked for ([#136])
- Dashboards whose rows end together: each card grows by its kind, none scrolls inside, a shared warning stands once,
  and loading keeps each card's last height ([#135])
- One filter bar on every list, whose filters act the same way everywhere, say what is on and how many rows came back,
  and keep private searches off shared links ([#134])
- One date picker and one period picker in both languages: a day typed or picked in the page's calendar, a period said
  in words, English weeks from Monday ([#133])
- One page header on every signed-in page in place of the slim bar: the name once, tabs with addresses, the parent
  link back to the list as it was left, and the date of the data with missing days in words ([#132])
- The audit log is under Monitoring, no longer under Settings; old links still open it ([#118])
- The approved sidebar in place of the top bar, theme and language in the account menu, and Persian dates and
  digits ([#105])

### Fixed

- The runbook's commands that let an administrator back in and that authorise a restore reach the program: on the
  department's server they had printed a help text instead ([#153])
- The migrator and the worker wait for a database that does not answer yet, a planning run waits for the first data, and a
  release fetches the databases' images before it stops anything ([#153])
- A dashboard in full screen scrolls again and has its ground, where the light theme stood on black, and a test that finds
  class names without a rule; the satellite view on Network planning opens at once after its first reading ([#152])
- Words that ran together where a sentence is written in two pieces - "Sealed and intact.Every one of…" on the audit log
  and eight more places - and a test that reads every template for it; the exports on Lifecycle stand in their cards'
  headers ([#150])
- Lifecycle on Network planning answers on the largest run again: its moves between models needed more memory than a page may
  take, and the department's server had grown past it ([#149])
- Handset changes on Network planning no longer take a SIM moved to the phone's other slot for a new handset: 16.7 million
  changes from January to October 2026 instead of 21.6 ([#148])
- New models no longer lists models whose thousands of handsets share a few SIMs; a crowded page header no longer stops
  a page while it opens; the import timeline's checks are in Persian ([#148])
- Network planning names the models of every number in a class, where one that is ready for LTE showed a dash ([#148])
- On Persian pages a model's or a maker's name keeps its own direction, and the hint in an empty field its order ([#148])
- A dashboard exported in Persian says each card's cautions in Persian, and its day no longer stands at the wrong end ([#148])
- The Add widget preview grows to what its content needs, as a dashboard card does: ten ranked bars and nine other
  previews no longer draw over their own notes; the README diagram's GSMA box fits its title ([#139])
- Imports check a RAR's memory before decoding it, report a clean TAC load as completed and date history by the
  catalogue; a table taller than a PNG page continues on the next at whole rows; feed warnings stay on paper without
  links ([#143])
- Seven pages no longer jump while they load; an old link with one end of a period reads as it was meant; an estimate
  says "estimated" in words; campaign lists name a list's class in words, the right way round in Persian ([#138])
- Persian pages say every sentence in Persian, and none is built from pieces: what the API reports is translated from
  a code it sends beside its text, and nothing stored is rewritten ([#130])
- Corrections across the interface: dialogs start in their first field with a quiet Cancel, a file is imported again
  only after a warning, a permission override is chosen directly, mixed Persian sentences keep their order, the page
  no longer jumps sideways, and chart labels stay readable ([#129])
- Network planning's eSIM and 2G/3G sunset trends no longer show a rise that only the counting made: each counting
  method is a line of its own, marked where it changed, and the legend has its own room ([#128])
- Network planning counts each delivery once: the trend added up every run of one, so 31 October read as 260 million
  numbers instead of 65. Its Delivery list names a delivery once, and the publishing time is right in every time zone
  ([#124])
- Persian on the desktop: a name cut at its own end, an identifier kept to one line, and a dragged card under
  the pointer; tests now hold the API's wording and the language of account messages ([#117])
- Dashboard: a card that grew to its content keeps its place when Edit starts ([#110])

### Security

- Backups are encrypted once the server has a key for them; the measurement port answers measurements only; ClickHouse and
  nginx offer the ports and ciphers that are used and no others ([#153])
- December's patches: .NET 10.0.16, PostgreSQL 17.12, nginx 1.30, Node 24.24 and Vite 8.4 ([#153])
- One rule for every file that names numbers, SIMs or handsets: a reason that is kept, 10,000 rows a person a day, and a
  second person above that and for every campaign list ([#148])
- Subscribers' identifiers are out of the repository's files: documents mask them as the product does, tests use
  made-up stand-ins, and a test fails on a real-looking one; git history still holds the earlier ones ([#141])

### Documentation

- MCI's current red lines, DevOps guide and service audit compared with the system row by row, with a service record and a plan
  for capacity, incidents and continuity; the growth of the data measured again ([#153])
- The README as things are today: where the days are imported, its figures measured again, the department VM's refresh
  times, and the whole layout ([#150])
- How long the daily population rebuild takes on the department VM: 23 and 25 minutes after its first two imports,
  and the backlog row that proposes a shorter pass ([#147])
- A study of what to add next: 28 new features and 24 improvements with their evidence and a recommended order, a
  judgement of every module, and what became of October's list; nothing in it is approved or built ([#146])
- CLAUDE.md's traps: a line's lone point on a category axis is drawn only where an axis label falls, unless the chart
  asks for every symbol ([#145])
- Why the multi-number SIM check flags every day: the flagged SIMs are now mostly cellular modules given new numbers
  daily, measured on both machines; the reference stays by the owner's decision, and the questions are the
  operator's ([#140])
- The interface audited again beside the first audit: no page moves by 0.1 while it loads, small targets 706 to 303, no
  text under 4.5:1; what it could not reach is in the backlog, and the owner's four decisions of 2026-12-19 are in the
  register ([#138])
- Every proposal of the interface audit approved by the owner, and one roadmap to build from: rules for every page, shared
  parts, and a brief for each package with its criteria and tests; 36 places where the proposals disagreed are settled, and
  one message starts Codex on each package ([#127])
- A prototype and a specification for the eSIM trend's false rise, in three versions: a delivery counted by both methods shows
  how much of the step is the counting ([#126])
- Two faults added to the interface audit: pages that jump sideways when their scrollbar arrives, and a legend that
  stands on its own chart; with a script that reads the words of a chart ([#125])
- The correction of Network planning's figures approved by the owner, with an exact brief: the trend adds up every run
  of a delivery ([#123])
- The interface audit measured again with real scrollbars and at the largest text size: one more small issue, and design
  prototypes that fit their frame ([#122])
- What it takes for operational logs to survive a crash or a database outage, and how to prove it ([#121])
- The first audit of the whole interface, one rulebook for interface work, and nine proposals with working
  prototypes, waiting for the owner's decision ([#120])
- The product is for desktop browsers, and `AGENTS.md` puts Codex on the working agreements ([#117])
- The changelog rule in the working agreements, so every session keeps this file ([#115])
- The owner's UI/UX brief as standing rules: the design direction, Persian, and what needs approval first
  ([#104])

## 2026-11

### Added

- SMS through MCI's Bulk Sender, and its four documents summarised ([#102])
- Help in the main menu: guides, and the integration API's reference ([#94])
- Settings: API clients - register a system, change it, issue a secret shown once ([#92])
- Imports: a CSV packed as GZ, ZIP or RAR, a date for every file, and two faults the TAC catalogue found
  ([#91])
- Integration API: IMEI forms, handset facts, the guide's contract; an empty timeline; the TAC diff from the
  mart ([#90])
- Integration API: how the estate's systems reach PI, ADR-024 ([#87])
- Recovery: send codes through an SMSC over SMPP ([#86])
- Appearance settings for each person, on every page and chart ([#83])
- Sign-in redesign, account recovery and two-step sign-in ([#82])
- Worker: a run gives way to people ([#80])
- Worker: run what does not conflict in lanes, sized by what the engine reports ([#78])
- Planning: narrowed lists of any class, the band view written at publication, the lifecycle CSV ([#66])

### Changed

- CI: the image scan off until Trivy is in Nexus ([#100])
- CI: a scanner Nexus cannot serve is "not scanned", not a stopped release ([#99])
- Images: publish the backend for Linux x64 only ([#96])
- Explorer: a number or a SIM leaves out rows with no handset ([#74])
- Rows no handset could carry leave the counts, and Planning and Explorer follow ([#72])
- Refresh: read current state once, merge every mart from it ([#71])
- Rows with no handset out of the counts (ADR-020), the page keeps the wheel, and the name Quadrasense ([#70])
- Planning numbers page: read the page, then name its models ([#64])

### Fixed

- Tests: the real-data tests pass in a full run ([#101])
- File-name dates: a busy machine no longer reads as a hostile name ([#97])
- Tables that scroll sideways keep their hidden labels inside the box ([#93])
- Dashboard exports: PNG, print and CSV checked end to end, and fixed ([#89])
- Integration tests: pass where there is no database, and on Linux ([#88])
- Image: copy the appearance contract the backend embeds ([#85])
- API: start with the file store away ([#79])
- Dashboard: a filter on the per-model mart stops asking for an IMEI ([#76])
- Risk and Planning: build a doubled chunk again, do not lose the run ([#73])
- Import: wait for a store that has left, recover a file with no job; planning read over its cap ([#69])

### Security

- Security parity with Ganjineh, red lines first, ADR-027 to ADR-031 ([#98])
- The Persian captcha, to MCI's red line, ADR-026 ([#95])

### Documentation

- Delivery reports from the Bulk Sender wait for the first real code ([#103])
- MCI's documents come first; the Persian captcha is decided ([#84])
- What the lanes left for later ([#81])
- What two runs side by side measured, and what the next Planning run moved ([#77])
- README: a front door rather than a manual ([#75])
- October on the laptop: the defect that ended, the second E: failure, the real D: margin ([#68])
- Planning definition 3 as measured on the department VM ([#67])
- The estate around Quadrasense, and PI's place in it ([#65])

## 2026-10

### Added

- Network planning: handset lifecycle (N4), with two fixes found on the department VM ([#62])
- Network planning: 2G/3G sunset, bands and 5G, eSIM, IoT fleet and satellite views, with controlled campaign
  lists ([#61])
- Uploads resume after a broken connection: tus, ADR-018 ([#58])
- Imports: the dashboard rebuild counts its statements on the import page ([#57])
- Imports: stages, step progress and time left for a running import ([#55])
- Imports: uploads show speed and time left, can be cancelled, outlive the page ([#53])
- The ICCID derived from the IMSI: search, display, exports ([#49])
- The initial dump in the Import Center; the VM's dashboard refresh fits; the statement memory cap is a setting
  ([#46])
- Department CI/CD: kaniko builds on the instance runner, deploys by a group shell runner ([#43])
- Worker: `--load-dump`, the initial dump's way in on a new system ([#41])
- Stage 1: the empty system running on the department VM ([#40])
- Deployment: containers that run as OpenShift runs them, ADR-007; the department VM and MCI OpenShift plans
  ([#39])
- Data quality: every category with real examples from the newest files ([#37])
- The dashboard builder, ADR-016: dashboards of one's own from a catalogue of widgets, arranged in Edit,
  shared by grant, exported as an image, a printout or CSV, with four templates ([#33])
- Phase 5: new models, network age, data-quality signals, ADR-015; TAC review figures fixed ([#27])
- Phase 4 follow-up: M5, M6, M10-M12 measured; risk lists filter by device type ([#26])
- Phase 4: risk signals, ADR-014 - measured, judged when read, nothing judged before calibration ([#25])
- The Explorer, ADR-012: a query builder with templates and saved queries, run within a budget of rows and
  time; and each day's file measured against the ordinary days, its defects shaded on the daily charts ([#23],
  which brought #18 to #21 into `main`)
- Dependabot's configuration ([`a717b6d`])

### Changed

- CI: .NET base images from Nexus, and a retry on builds ([#51])
- Department pipeline: safe unattended deploys ([#50])
- Filter-population marts look the value up by TAC instead of joining the states ([#47])
- Deployment under /opt/quadrasense; update.sh runs the script it pulled ([#45])
- Builds take their base images and package sources from the department's Nexus, and the server pulls and
  builds ([#42])
- Explorer: Simple and Advanced modes replace the three lookup pages, and a search by IMEI finds its dual-SIM
  pair ([#35])
- Filtered dashboard views read population marts, ADR-017; a refresh sends each query once; abandoned
  ClickHouse reads are killed ([#34])
- Design audit, Phase 3: motion - press, entrances, one-frame theme switch, fades-only reduced motion ([#31])
- Design audit, Phase 2: readable status text, one segmented control, keyboard and focus ([#30])
- After the backfill: the source files on E:, a tool that compacts Docker's data disk, ADR-013 measured ([#24])

### Fixed

- Planning lifecycle: a run built before it says so, not zero changes ([#63])
- A resumed upload's speed counts only what it sends ([#60])
- A cancelled resumable upload no longer leaves its owner record ([#59])
- Imports: Cancel works until loading ends, and is refused after ([#54])
- Deploy runner: remove the runner user's .bash_logout ([#52])
- update.sh writes the deployed tag through a linked .env, not over it; the runner's install reuses a
  downloaded binary ([#44])
- The UI review of 2026-10-20: the TAC card shows its snapshot's date, risk lists' headings fit one line, bar
  charts no longer draw over the note below them, Add widget's descriptions clamp to two lines ([#36])
- Design audit, Phase 1: wrong figures, a frozen sweep, the border cascade, and smaller defects ([#29])
- Layout fixes across the product, a curated device-image import for review, measures runs publishing again
  ([#28])
- Early August imports: a busy number no longer fails a day, one day per source at a time ([#17])

### Documentation

- The pipeline's first deploys, the laptop's re-imported days, and a stale CI note ([#56])
- The VM's fifth session; four days the first machine is missing ([#48])
- Copied and shifted IMEIs: what the risk rules can and cannot see ([#34])
- Research: new features and improvements, with international references ([#38])
- Why handset changes rose from 15 September ([#32])

## 2026-09

### Added

- Days not delivered: the real runs listed, and the gaps shown in the daily charts ([#11])
- A Settings section, and a sun and moon theme icon ([#13])
- The API can be started from the preview launcher ([#3])

### Changed

- The dashboard snapshot is rebuilt once per run of files, not once per file ([#16])
- Every calendar day is expected, so a gap after June is reported ([#12])

### Fixed

- A late or corrected day is folded in MSISDN ranges, because in one statement it failed ([#15])
- Partially completed means rows were rejected, not that some were warned ([#14])
- An API started by a test runs no import worker ([#10])
- Audit fixes: API input, ingestion, analytics, frontend, tools ([#9])
- Audit fixes: image review race, import queue integrity, dashboard crashes, frontend recovery ([#8])
- The daily-change legend's overlap, and the TAC column's alignment ([#5])
- Signing in shows the navigation without a reload ([#4])

### Security

- Audit fixes: lockout overflow, subscriber exposure, whole-or-nothing daily loads ([#7])
- Audit fixes: late days, privilege escalation, dead session cookie ([#6])

### Documentation

- A cloud session commits and pushes every change ([#1])

### Before pull requests

The first 84 commits, from 2026-09-12 to 2026-09-24, went straight to `main`. What they built:

- **Discovery**: the data profiled, the dated daily files that resolved the project's largest unknown, the first
  architecture decisions and the domain's foundation.
- **The analytics store** on ClickHouse (ADR-003) and the dashboard API, verified against 126 million real rows;
  a mart layer, filters in the URL, and a count unit - bindings, subscribers or handsets - on every widget.
- **The interface**: a Vue 3 design system (ADR-005), the dashboard, and a subscriber lookup that accepts a
  number written any of the ways people write one.
- **The import platform**: the dated daily files ingested, a migrator and a worker, the Import Center, TAC
  catalogue versions and their review, incremental folding into daily partitions, a gigabyte uploaded without
  being written twice, and a delivery served only once its marts are complete.
- **ClickHouse's memory**, bounded and then explained: the gap was merges.
- **Identity and access** (ADR-006): permissions as data, an append-only audit, Argon2id with measured
  parameters, every endpoint under a permission and proven against the running service; sign-in, profile and
  administration; masking as a permission.
- **Search by IMSI** (ADR-008) and by IMEI; the devices catalogue and a page per model (ADR-009); the
  relationship explorer - number, SIM and handset, in any direction - with dual-SIM pairing that knows
  Xiaomi's scheme and Samsung's.
- **Device images**, proposed and reviewed, never applied automatically (ADR-010, ADR-011).
- **The name**, a mark drawn rather than shipped, a glossary, and the working agreements.

[`a717b6d`]: https://github.com/MahdiSiamaki/Quadrasense/commit/a717b6dd8c34c00ed92e11c56e6e608948cb5127
[#153]: https://github.com/MahdiSiamaki/Quadrasense/pull/153
[#152]: https://github.com/MahdiSiamaki/Quadrasense/pull/152
[#150]: https://github.com/MahdiSiamaki/Quadrasense/pull/150
[#149]: https://github.com/MahdiSiamaki/Quadrasense/pull/149
[#148]: https://github.com/MahdiSiamaki/Quadrasense/pull/148
[#147]: https://github.com/MahdiSiamaki/Quadrasense/pull/147
[#146]: https://github.com/MahdiSiamaki/Quadrasense/pull/146
[#145]: https://github.com/MahdiSiamaki/Quadrasense/pull/145
[#144]: https://github.com/MahdiSiamaki/Quadrasense/pull/144
[#143]: https://github.com/MahdiSiamaki/Quadrasense/pull/143
[#142]: https://github.com/MahdiSiamaki/Quadrasense/pull/142
[#141]: https://github.com/MahdiSiamaki/Quadrasense/pull/141
[#140]: https://github.com/MahdiSiamaki/Quadrasense/pull/140
[#139]: https://github.com/MahdiSiamaki/Quadrasense/pull/139
[#138]: https://github.com/MahdiSiamaki/Quadrasense/pull/138
[#137]: https://github.com/MahdiSiamaki/Quadrasense/pull/137
[#136]: https://github.com/MahdiSiamaki/Quadrasense/pull/136
[#135]: https://github.com/MahdiSiamaki/Quadrasense/pull/135
[#134]: https://github.com/MahdiSiamaki/Quadrasense/pull/134
[#133]: https://github.com/MahdiSiamaki/Quadrasense/pull/133
[#132]: https://github.com/MahdiSiamaki/Quadrasense/pull/132
[#131]: https://github.com/MahdiSiamaki/Quadrasense/pull/131
[#130]: https://github.com/MahdiSiamaki/Quadrasense/pull/130
[#129]: https://github.com/MahdiSiamaki/Quadrasense/pull/129
[#128]: https://github.com/MahdiSiamaki/Quadrasense/pull/128
[#127]: https://github.com/MahdiSiamaki/Quadrasense/pull/127
[#126]: https://github.com/MahdiSiamaki/Quadrasense/pull/126
[#125]: https://github.com/MahdiSiamaki/Quadrasense/pull/125
[#124]: https://github.com/MahdiSiamaki/Quadrasense/pull/124
[#123]: https://github.com/MahdiSiamaki/Quadrasense/pull/123
[#122]: https://github.com/MahdiSiamaki/Quadrasense/pull/122
[#121]: https://github.com/MahdiSiamaki/Quadrasense/pull/121
[#120]: https://github.com/MahdiSiamaki/Quadrasense/pull/120
[#119]: https://github.com/MahdiSiamaki/Quadrasense/pull/119
[#118]: https://github.com/MahdiSiamaki/Quadrasense/pull/118
[#117]: https://github.com/MahdiSiamaki/Quadrasense/pull/117
[#116]: https://github.com/MahdiSiamaki/Quadrasense/pull/116
[#115]: https://github.com/MahdiSiamaki/Quadrasense/pull/115
[#114]: https://github.com/MahdiSiamaki/Quadrasense/pull/114
[#113]: https://github.com/MahdiSiamaki/Quadrasense/pull/113
[#112]: https://github.com/MahdiSiamaki/Quadrasense/pull/112
[#111]: https://github.com/MahdiSiamaki/Quadrasense/pull/111
[#110]: https://github.com/MahdiSiamaki/Quadrasense/pull/110
[#109]: https://github.com/MahdiSiamaki/Quadrasense/pull/109
[#108]: https://github.com/MahdiSiamaki/Quadrasense/pull/108
[#107]: https://github.com/MahdiSiamaki/Quadrasense/pull/107
[#106]: https://github.com/MahdiSiamaki/Quadrasense/pull/106
[#105]: https://github.com/MahdiSiamaki/Quadrasense/pull/105
[#104]: https://github.com/MahdiSiamaki/Quadrasense/pull/104
[#103]: https://github.com/MahdiSiamaki/Quadrasense/pull/103
[#102]: https://github.com/MahdiSiamaki/Quadrasense/pull/102
[#101]: https://github.com/MahdiSiamaki/Quadrasense/pull/101
[#100]: https://github.com/MahdiSiamaki/Quadrasense/pull/100
[#99]: https://github.com/MahdiSiamaki/Quadrasense/pull/99
[#98]: https://github.com/MahdiSiamaki/Quadrasense/pull/98
[#97]: https://github.com/MahdiSiamaki/Quadrasense/pull/97
[#96]: https://github.com/MahdiSiamaki/Quadrasense/pull/96
[#95]: https://github.com/MahdiSiamaki/Quadrasense/pull/95
[#94]: https://github.com/MahdiSiamaki/Quadrasense/pull/94
[#93]: https://github.com/MahdiSiamaki/Quadrasense/pull/93
[#92]: https://github.com/MahdiSiamaki/Quadrasense/pull/92
[#91]: https://github.com/MahdiSiamaki/Quadrasense/pull/91
[#90]: https://github.com/MahdiSiamaki/Quadrasense/pull/90
[#89]: https://github.com/MahdiSiamaki/Quadrasense/pull/89
[#88]: https://github.com/MahdiSiamaki/Quadrasense/pull/88
[#87]: https://github.com/MahdiSiamaki/Quadrasense/pull/87
[#86]: https://github.com/MahdiSiamaki/Quadrasense/pull/86
[#85]: https://github.com/MahdiSiamaki/Quadrasense/pull/85
[#84]: https://github.com/MahdiSiamaki/Quadrasense/pull/84
[#83]: https://github.com/MahdiSiamaki/Quadrasense/pull/83
[#82]: https://github.com/MahdiSiamaki/Quadrasense/pull/82
[#81]: https://github.com/MahdiSiamaki/Quadrasense/pull/81
[#80]: https://github.com/MahdiSiamaki/Quadrasense/pull/80
[#79]: https://github.com/MahdiSiamaki/Quadrasense/pull/79
[#78]: https://github.com/MahdiSiamaki/Quadrasense/pull/78
[#77]: https://github.com/MahdiSiamaki/Quadrasense/pull/77
[#76]: https://github.com/MahdiSiamaki/Quadrasense/pull/76
[#75]: https://github.com/MahdiSiamaki/Quadrasense/pull/75
[#74]: https://github.com/MahdiSiamaki/Quadrasense/pull/74
[#73]: https://github.com/MahdiSiamaki/Quadrasense/pull/73
[#72]: https://github.com/MahdiSiamaki/Quadrasense/pull/72
[#71]: https://github.com/MahdiSiamaki/Quadrasense/pull/71
[#70]: https://github.com/MahdiSiamaki/Quadrasense/pull/70
[#69]: https://github.com/MahdiSiamaki/Quadrasense/pull/69
[#68]: https://github.com/MahdiSiamaki/Quadrasense/pull/68
[#67]: https://github.com/MahdiSiamaki/Quadrasense/pull/67
[#66]: https://github.com/MahdiSiamaki/Quadrasense/pull/66
[#65]: https://github.com/MahdiSiamaki/Quadrasense/pull/65
[#64]: https://github.com/MahdiSiamaki/Quadrasense/pull/64
[#63]: https://github.com/MahdiSiamaki/Quadrasense/pull/63
[#62]: https://github.com/MahdiSiamaki/Quadrasense/pull/62
[#61]: https://github.com/MahdiSiamaki/Quadrasense/pull/61
[#60]: https://github.com/MahdiSiamaki/Quadrasense/pull/60
[#59]: https://github.com/MahdiSiamaki/Quadrasense/pull/59
[#58]: https://github.com/MahdiSiamaki/Quadrasense/pull/58
[#57]: https://github.com/MahdiSiamaki/Quadrasense/pull/57
[#56]: https://github.com/MahdiSiamaki/Quadrasense/pull/56
[#55]: https://github.com/MahdiSiamaki/Quadrasense/pull/55
[#54]: https://github.com/MahdiSiamaki/Quadrasense/pull/54
[#53]: https://github.com/MahdiSiamaki/Quadrasense/pull/53
[#52]: https://github.com/MahdiSiamaki/Quadrasense/pull/52
[#51]: https://github.com/MahdiSiamaki/Quadrasense/pull/51
[#50]: https://github.com/MahdiSiamaki/Quadrasense/pull/50
[#49]: https://github.com/MahdiSiamaki/Quadrasense/pull/49
[#48]: https://github.com/MahdiSiamaki/Quadrasense/pull/48
[#47]: https://github.com/MahdiSiamaki/Quadrasense/pull/47
[#46]: https://github.com/MahdiSiamaki/Quadrasense/pull/46
[#45]: https://github.com/MahdiSiamaki/Quadrasense/pull/45
[#44]: https://github.com/MahdiSiamaki/Quadrasense/pull/44
[#43]: https://github.com/MahdiSiamaki/Quadrasense/pull/43
[#42]: https://github.com/MahdiSiamaki/Quadrasense/pull/42
[#41]: https://github.com/MahdiSiamaki/Quadrasense/pull/41
[#40]: https://github.com/MahdiSiamaki/Quadrasense/pull/40
[#39]: https://github.com/MahdiSiamaki/Quadrasense/pull/39
[#38]: https://github.com/MahdiSiamaki/Quadrasense/pull/38
[#37]: https://github.com/MahdiSiamaki/Quadrasense/pull/37
[#36]: https://github.com/MahdiSiamaki/Quadrasense/pull/36
[#35]: https://github.com/MahdiSiamaki/Quadrasense/pull/35
[#34]: https://github.com/MahdiSiamaki/Quadrasense/pull/34
[#33]: https://github.com/MahdiSiamaki/Quadrasense/pull/33
[#32]: https://github.com/MahdiSiamaki/Quadrasense/pull/32
[#31]: https://github.com/MahdiSiamaki/Quadrasense/pull/31
[#30]: https://github.com/MahdiSiamaki/Quadrasense/pull/30
[#29]: https://github.com/MahdiSiamaki/Quadrasense/pull/29
[#28]: https://github.com/MahdiSiamaki/Quadrasense/pull/28
[#27]: https://github.com/MahdiSiamaki/Quadrasense/pull/27
[#26]: https://github.com/MahdiSiamaki/Quadrasense/pull/26
[#25]: https://github.com/MahdiSiamaki/Quadrasense/pull/25
[#24]: https://github.com/MahdiSiamaki/Quadrasense/pull/24
[#23]: https://github.com/MahdiSiamaki/Quadrasense/pull/23
[#17]: https://github.com/MahdiSiamaki/Quadrasense/pull/17
[#16]: https://github.com/MahdiSiamaki/Quadrasense/pull/16
[#15]: https://github.com/MahdiSiamaki/Quadrasense/pull/15
[#14]: https://github.com/MahdiSiamaki/Quadrasense/pull/14
[#13]: https://github.com/MahdiSiamaki/Quadrasense/pull/13
[#12]: https://github.com/MahdiSiamaki/Quadrasense/pull/12
[#11]: https://github.com/MahdiSiamaki/Quadrasense/pull/11
[#10]: https://github.com/MahdiSiamaki/Quadrasense/pull/10
[#9]: https://github.com/MahdiSiamaki/Quadrasense/pull/9
[#8]: https://github.com/MahdiSiamaki/Quadrasense/pull/8
[#7]: https://github.com/MahdiSiamaki/Quadrasense/pull/7
[#6]: https://github.com/MahdiSiamaki/Quadrasense/pull/6
[#5]: https://github.com/MahdiSiamaki/Quadrasense/pull/5
[#4]: https://github.com/MahdiSiamaki/Quadrasense/pull/4
[#3]: https://github.com/MahdiSiamaki/Quadrasense/pull/3
[#1]: https://github.com/MahdiSiamaki/Quadrasense/pull/1
