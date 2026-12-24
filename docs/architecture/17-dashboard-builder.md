# 17 — Dashboard builder

How the configurable dashboards work, what each widget type reads and promises, and where the
rules live. The decision and its evidence are in
[ADR-016](../adr/ADR-016-dashboard-builder.md); this page is the reference.

## Pieces

| Piece | Where | What it does |
|---|---|---|
| Widget contract | `frontend/src/features/dashboard/registry/widget-contract.json` | The allow-list: 37 types, their config fields and bounds, permissions, lens filters, count units, time scope and execution. Embedded into `Sqm.Application`; both sides validate against it, and a spec fails if the registry and the contract disagree. |
| Definition validator | `Sqm.Application/Dashboards/DashboardDefinitionValidator.cs` | Refuses unknown types and fields, out-of-bound values, bad layouts and ids, identifier-bearing Explorer queries. Stores a normalised definition. |
| Store | `Sqm.Infrastructure/Identity/PostgresDashboardStore.cs`, migration `016_dashboards.sql` | `dashboard.dashboard` (JSONB definition, revision), `dashboard_grant`, `favorite`, `user_default`. |
| Service | `Sqm.Application/Dashboards/DashboardService.cs` | Access (owner, grants via user or role, `dashboard.*` permissions), optimistic concurrency, audit. |
| Export | `DashboardExportService.cs`, `DashboardWidgetDataLoader*.cs`, `Sqm.Api/Endpoints/DashboardExportEndpoints.cs` | Snapshot (PNG / print) and CSV, loaded per widget under the exporter's own permissions, audited `data.export`. |
| Page | `frontend/src/features/dashboard/DashboardPage.vue` | Switcher, `ViewBar`, grid, edit mode with draft / undo / redo / save / conflict, export and share dialogs. |
| Grid | `components/DashboardGrid.vue` | GridStack 14 behind an adapter with 12, 6 or 1 columns. Drag by the card heading or move with the keyboard and menu. See Card height below. |
| Widgets | `widgets/<group>/` | One folder per catalogue group: `config.ts`, components, `index.ts` with `definitions`. A definition's words are in the message files, in English and Persian: its description under its type, its unit, time scope, caveats and its settings' labels, help and options by id (ADR-033, Decision 12). |

## Rules that hold for every widget

- **Two checks.** Opening a dashboard decides nothing about data. Each widget needs its own
  permissions (contract `permissions` and `permissionsByConfig`); without them it renders a
  card saying which permission is missing, and its queries never run. An export applies the same
  check on the server.
- **The lens** (count by, unknown devices, date range, vendor, device type, OS, TAC) is resolved per
  widget: dashboard defaults, then the URL, then the widget's overrides - and only the fields its
  type supports. A widget that ignores a filter says "Network-wide" on its card.
- **`components/ViewBar.vue`** shows the applicable count unit, range and Unknown devices checkbox
  in an unboxed line. The chips show the effective filters. A saved dashboard filter has no remove
  action. A card selection or Clear all adds a history entry. Changing one control or removing one
  chip replaces the entry. The existing query keys, including `hideUnknown`, still describe the
  temporary view. Editing it leaves the saved definition untouched. Slow choices keep their note.
- **Relative ranges count back from the data's last day**, never from today.
- **Distinct counts are estimates** (HyperLogLog, about 0.5%) and are labelled so wherever shown.
- **Identifiers never enter a URL, a stored definition, a log or an audit detail.** Lists of
  identifiers (risk list, Explorer question) run only on an explicit Run, through their own audited
  endpoints, and never in an export. The quick-lookup box hands its value to a lookup page in
  memory only - for that page, once, for a few seconds - never in the URL or browser history.

## Catalogue

Columns: **Source** is the endpoint the card reads (an export reads the same composition on the
server). **Perm** is beyond `dashboard.view`. **Filters**: V vendor, D device type, O OS, T TAC,
U unknown devices. **Time**: `current` (latest refreshed delivery), `series`/`range` (the
dashboard's range applies), `fixedWindow` (the source's own window), `none`. **CSV** is the scope
the exported rows carry.

### Overview & Population

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `metric.kpi` | `/dashboard/kpi` | metric's own | — | V D O T U | current | metric (activeBindings), numberFormat compact, precision 1, definition and qualifier on | skeleton, then retry | visible | estimates labelled; Physical phones is the newest planning run's (below) |
| `metric.kpiSummary` | `/dashboard/kpi` | each metric's | — | V D O T U | current | metrics (six), numberFormat, precision, definitions | same | visible | one request for all |
| `population.trend` | `/dashboard/daily-changes` | estimated active bindings | — (shading: import.view) | — | series | grain day/week/month, line/area, flagged shading, missing days | "No daily files loaded yet" / "No delivered day in this range" | visible | network-wide; a missing day is a gap |

### Device Intelligence

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `device.top` | `/dashboard/top/{dim}` | count by | — | V D O T U | current | dimension vendorCanonical, limit 10, bar, by count, values and shares, keep unknown, click to filter | empty state | topN | click to filter only for vendor and TAC; subscribers overlap |
| `device.distribution` | `/dashboard/distribution/{dim}` | count by | — | V D O T U | current | deviceType, limit 10, table, shares, click to filter | empty state | topN or full | OS normalised for case and whitespace |
| `device.classMix` | `/dashboard/device-class-mix` | count by | — | — | current | composition | empty state | full | network-wide |
| `device.capabilities` | `/dashboard/capabilities` | count by | — (GSMA row count: import.view) | — | current | all four capabilities, VoLTE note | empty state | visible | network-wide; VoLTE is not in GSMA |
| `device.newModels` | `/devices/new-models` | models | device.view | — | range | brand, device type, known only, limit 10 | not-ready message from the source | topN or full | first seen ≠ launch date |
| `device.modelArrivals` | `/devices/arrivals` | models | device.view | — | series | month, chart | not-ready message | full | first weeks are dump catch-up |

### Change & Movement

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `change.daily` | `/dashboard/daily-changes` | file events | — (shading, calendar: import.view) | — | series | added, removed, net, no change, bars, shading, missing days | as trend | visible | network-wide |
| `change.simHandset` | `/dashboard/daily-churn` | numbers | — (shading: import.view) | — | series | both series, lines, shading | as trend | visible | same-day definition is a floor; two feed defects named |
| `change.vendorMovement` | `/dashboard/vendor-movement` | events or bindings | — | — | range (movement only) | movement, 5, chart | empty state | topN | events ≠ devices; growth against the network |
| `change.periodComparison` | daily changes or churn | metric's own | — | — | range | net, previous period, total, both | "unavailable" sentence (before data, no delivered day, dates missing) | visible | uneven delivered days flagged, never filled |

### Risk & Investigation

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `risk.status` | `/risk/status` | — | risk.view | — | fixedWindow | rules table on | not-ready / stale banners | visible | observed, not proven |
| `risk.overview` | `/risk/overview` | entities | risk.view | — | fixedWindow | all eight rules, table | not-ready | visible | names nobody |
| `risk.distribution` | `/risk/distribution` | entities (log) | risk.view | — | fixedWindow | SharedImeiSims30, both, threshold shaded | not-ready | full | values under the floor not stored |
| `risk.deviceTypes` | `/risk/device-types` | IMEIs or SIMs | risk.view | — | fixedWindow | HighDeviceCount30, 10, table | not-ready / nothing listed | topN or full | SIM rules use the most frequent TAC |
| `risk.simChangeEvidence` | `/risk/daily` | numbers | risk.view | — | series | both, shading | not-ready | visible | set aside = feed defects |
| `risk.evidenceQuality` | `/risk/overview` + status | entities | risk.view | — | fixedWindow | all eight rules | not-ready | visible | all-time rules have no data-quality view |
| `risk.list` | `POST /risk/list` (audited) | entities | risk.view + the rule's lookup permission | — | fixedWindow | HighDeviceCount30, risk view, 25 rows, no override | "runs only when you press Run" | its own audited export | explicit Run; override is for this widget only, `T + 1 >= floor` |

### Data Quality

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `quality.enrichment` | `/dashboard/kpi` | bindings | — | V D O T U | current | four figures | retry | full | four sum to the total; only malformed IMEI is a defect |
| `quality.feedTrend` | `/quality/days` | rate or rows | import.view | — | range | all four checks, rate, chart, flagging lines | "No measured day…" | visible | counts are rows for every check |
| `quality.flaggedDays` | `/quality/days` + `/imports/freshness` | days | import.view | — | range | flagged and missing, 20 | "every day delivered and ordinary" | topN or full | missing days from the import calendar |
| `quality.signals` | `/quality/signals` | bindings, numbers or est. SIMs/IMEIs | import.view | — | current | all groups, bindings, table | not-published message | visible | categories overlap |

### Data Operations

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `ops.freshness` | freshness, worker health, TAC versions, unfiltered KPI | days, states | import.view | — | none | pipeline and TAC on | retry | full | 35/45-day lag thresholds stated |
| `ops.recentImports` | `/imports` | jobs | import.view | — | none | any source, all states, 10 | "No import matches" | topN or full | superseded dimmed |
| `ops.importStatus` | worker health + freshness | jobs | import.view | — | none | — | retry | full | "stalled" in words |
| `ops.workerHealth` | worker health + freshness | workers | import.view | — | none | pending-rebuild note on | retry | full | API-hosted worker named |
| `ops.blockages` | `/imports/blockages` | days | import.view | — | none | 10 | "Nothing is blocked" | topN or full | — |
| `ops.tacVersion` | `/tac-versions` | versions | import.view | — | none | pending shown | retry | full | activation changes every figure |

### Analyst Tools

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `tools.explorerAggregate` | `POST /explorer/query` (audited, budgeted) | measures | explorer.query | — | fixedWindow | query (groups and counts), last N days, 20 rows, table | "Runs only when you press Run" | the Explorer's own export | no identifier field offered; validated on save |
| `tools.quickLookup` | the lookup page | — | the target's lookup permission | — | none | target | — | — | value never saved, never in a URL |
| `tools.modelNetworkAge` | `/devices/{tac}/network-age` (+ detail) | days | device.view | — | current | TAC (required), name the model | not ready / never seen | full | not the age of any handset |

### Network Planning

Added on 2026-12-23 (IM-01). The four cards read the planning page's own runs, always the newest one, so a card may be a few days behind the
key figures and says which day it is of. They are never drawn from the figures the store keeps by day: the way of counting changed on the way,
and a line through that change would show a movement nobody made.

| Type | Source | Unit | Perm | Filters | Time | Config (defaults) | Empty / error | CSV | Caveats |
|---|---|---|---|---|---|---|---|---|---|
| `planning.classes` | `/planning/sunset`, `/esim` or `/slots` | numbers | planning.view | — | current | 2G/3G sunset, as shares in one bar (or by delivery, or a table) | not built yet, with the reason | full | second SIM: another operator's SIM cannot be seen |
| `planning.iot` | `/planning/iot` | devices | planning.view | — | current | by device type | not built yet | full | devices are an estimate |
| `planning.lifecycle` | `/planning/lifecycle` | changes of handset | planning.view | — | current | moves between brands, 5 | not built yet | topN | a phone's two IMEIs are one phone |
| `planning.brands` | `/planning/brands` | changes of handset | planning.view | — | current | all months, 8 brands | not built yet, or no change in the month | topN | the same model again is left out |

The planning cards' answers are kept in the API until a new run, delivery or GSMA version: 0.03 s instead of up to 13
(`docs/architecture/19-network-planning.md`, *Answers that are kept*).

**Physical phones** (NF-07) is a choice of the two key-figure cards, not a type of its own. Without a run that counted phones it says so, and no
figure is guessed. With one filter it reads the run's device ages less its pairs, both of whose TACs the filter chose
(`ClickHouseAnalyticsStore.Phones.cs`). `docs/architecture/19-network-planning.md`, section 9, has the count itself.

### Two readings of a delivered day

**Active network population** shows `activeBindings`, the estimated number of active
number, SIM and handset combinations at the close of the day. A week or month takes
its last delivered day. The comparison card uses that level or the mean of daily
levels. Blank points have no verified value. A date missing from the feed remains a gap.

**Daily network activity** counts file labels with a nonempty TAC. `net` is
`added - removed`. `ineffective` is the subset that left state unchanged.
The tooltip and CSV split it into additions while active (`redundantAdds`) and
removals while inactive (`orphanRemoves`). An unavailable count stays blank.
The current catalogue can exclude a TAC present in the file. Even subtracting
ineffective labels from file activity cannot by itself recover the population.

The endpoint still returns `cumulative` as an alias of the verified level. Old
`change.daily` settings containing that key keep their selection. The chart of
levels gets a separate axis **in its own plot**. No saved definition is rewritten.
See [rebuilding the series](../operations/deployment/06-resilience.md#daily-population).

## Card height

Each of the 37 widget definitions declares its `growth`. A chart takes the remaining height
with at least 240 px for the plot. A list includes a heading, up to five rows as a minimum
and a footer when there is more to show. It takes extra whole rows where they fit.
The rule overview shows all its rules. Charts in table mode follow the list rule.
Figures stay at the top and take the space they need.

A horizontal line can separate rows only where it crosses no card. Within each row,
`rowHeights` lets shorter cards stack beside a tall one and extends the last card of
each stack to the same bottom. `gridTops` puts each card below the drawn cards it shares
columns with, including when Edit adds controls. The grid works in 10 px steps.
A saved height in 40 px rows is a minimum except on the 11 types with `ignoreSavedHeight`.
On a read-only template, the starting boxes place cards and describe a new copy.
A prompt waiting for Run can be shorter. Opening the dashboard, loading data and
expanding a list leave the stored definition alone.

The browser remembers up to 512 heights under `sqm.dashboard.heights`, keyed by dashboard,
widget and width. A missing entry falls back to the type's starting height. Only keys and
sizes are stored. Shared warnings appear once near the top. A single affected card shows
its own warning, including in an individual export.

## Templates

Code, not data (`frontend/src/features/dashboard/templates/`): **Device Population** (version 5
places the population and activity cards after Key figures, each with its own menu
and export; version 6 adds Physical phones to them. It opens at `/` until a person chooses another default),
**Management** (the estate on one page for whoever decides: key figures, readiness, brands and changes),
**Security & Risk**, **Support**, **Data Operations & Quality**. A template opens read-only; *Copy to my dashboards*
makes it editable. Security & Risk version 2 starts with the rule overview.
Existing copies keep their saved layout.

## Editing

The draft is in memory (`composables/useDashboardDraft.ts`) until Save; nothing is stored before.

- **Save names the revision the draft was taken from**, never the cached detail's. A refetch while
  editing - a reconnect, the window regaining focus - moves the cache on to somebody else's newer
  revision; naming that one overwrote their changes without a conflict. Now it is a 409, and the
  draft is kept.
- **One action, one undo step**: adding a widget with its title and subtitle, a configure Apply, the
  settings dialog, a rename with its description, a finished drag or resize. 100 steps are kept.
- **Limits are enforced where the action is, not only at Save**: Add and Duplicate stop at the
  most widgets a dashboard holds (24) and Duplicate's menu item says why; the grid stops a resize at
  the contract's 40 rows and the draft caps any height a gesture hands it; the configure form
  refuses a widget's own TAC that is not eight digits and a text filter over 120 characters, as
  Save would.
- **Add widget**: another preset of the same type starts from its own settings, and the preview
  from its own form at once - the previous form's data settings never reach the new card. A list of
  text (a risk list's device types) is typed as one comma-separated line.
- **Settings are copied through JSON.** The configure form is reactive, so every list in its
  settings is a Vue proxy, and `structuredClone` refuses a proxy: copying that way made Add and
  Apply throw for the ten types whose settings hold a list.

Each of these has a test that fails when the rule is taken out (`tests/unit/features/dashboard/`).

## Export

The dashboard passes visible row counts to the report. PNG and print show those rows and
the number omitted. A wrapped cell, label or note can increase the height on paper.
The definition of a binding appears if a card in that report counts bindings. CSV still
uses every row returned by the server, independently of the visible row count.

`POST /api/v1/dashboards/export/snapshot` and `/export/csv` need `dashboard.view` and
`data.export`. The request carries the definition and the lens - never in a URL - and, for a saved
dashboard, its id for the access check and the audit.

| Status | Meaning | In a PNG / printout | In CSV |
|---|---|---|---|
| `ok` | loaded | drawn by the widget's own component | its rows, with the scope |
| `forbidden` | the exporter lacks a permission | named with the reason, or left out by choice | listed in `about.txt` |
| `notReady` | the source says not yet | the source's reason | listed |
| `error` | the load failed (logged as event 1400) | "The server could not prepare this widget." | listed |
| `interactive` | risk list, Explorer question | "runs only on request" | — |
| `noData` | quick lookup | — | — |

One widget is one CSV named `<dashboard>-<widget>-<scope>-<UTC stamp>.csv`; several are a ZIP with
an `about.txt` giving the lens, each file's scope and caveats, and what was left out and why. The
`X-Export-Scope` header carries the scope. Every export writes one `data.export` audit entry with
the format, counts and scope - never the lens or a figure.

## Running it

Migration `016_dashboards` runs with the others (`docs/operations/running-the-system.md` §3), then its grants file
once, as for every schema added after 003:

```bash
dotnet run --project backend/src/Sqm.Migrator -- --target postgres --dir db/operational/migrations
psql -U sqm -d sqm -f db/operational/grants/016_dashboards.sql
```

The migration also adds the four permissions and gives `dashboard.create`, `.edit` and `.share` to
analyst, data operator and administrator, and `dashboard.manage` to administrator only.

Tests: `dotnet test backend/Sqm.slnx`; in `frontend/`, `npm test` (Vitest) and `npm run build`.

## Known limitations

Measured or observed on 2026-10-09; each says what was and was not checked.

- **A filtered KPI is slow.** With a vendor filter, `/dashboard/kpi` took 90.4 s, and the same read
  through an export 72.6 s, on the local stack (`DashboardExportRealDataTests`). Unfiltered it reads
  the marts. Every KPI card, the KPI summary and the enrichment breakdown wait on it once a filter
  is applied. The path predates the builder (`ClickHouseAnalyticsStore` falls back to the raw table);
  it needs its own measurement and probably a mart, recorded as a separate task.

  > **SUPERSEDED (2026-10-19)** by ADR-017. It got worse before it was fixed - 183 s and a 500 for
  > `?deviceType=Smartphone`, retried while ClickHouse ran the abandoned query on. One filter on its
  > own now reads a finished row (65–185 ms); a combination merges per-model counts (2.6 s). What
  > remains slow is a breakdown counted by subscribers or handsets under a filter: 2.4 s alone, up to
  > 12 s with three such widgets loading together.
- **Negative numbers in CSV read as text.** `CsvExport` neutralises any cell starting with `-`, a
  number included, so `-1234` is written `'-1234`. Safe, but a spreadsheet will not sum it. The same
  holds for every CSV the product writes; changing it changes them all, so it is left for a decision.

  > **SUPERSEDED (2026-11-09)** by the owner's decision: a number is written as itself, in every CSV the
  > product writes. Text is still neutralised, including text that only looks like a number.
- **PNG on a very tall dashboard is not measured.** Pages over 6,500 px are split; the largest
  template has not been exported and timed.

  > **SUPERSEDED (2026-11-09)**: measured. The tallest template, Data Operations & Quality, is one
  > 2400 × 6870 px image in 2.5 s; the four templates take 1.5–2.6 s each. Pages are now cut where the
  > cards really end, at most 7,000 CSS px (ADR-016, amendments of 2026-11-09).
- **No end-to-end browser suite.** The project has no Playwright dependency; adding one downloads
  browsers. Component behaviour is covered by Vitest, the API by integration tests, and the layout
  is checked in the browser by measurement.
- **Dashboard names are unique per owner, and that can be probed.** An editor who renames a shared
  dashboard onto a name the owner already uses gets 409; the message no longer names it or says
  whose it is, but the refusal itself confirms the owner has a dashboard of that name. Each probe
  that does not collide really renames the dashboard and is audited, so it is noisy, not silent.
  Closing it fully - for example by not letting editors rename - is a product decision, not made.
- **The old page's parts are gone** (2026-12-02): `DataFreshnessCard.vue`, `VendorMovementCard.vue` and
  `useFilterState.ts`, which nothing had imported since their content moved into widgets.
