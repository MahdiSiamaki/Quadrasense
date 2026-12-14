# Roadmap and handoff

> **Nothing starts before the owner approves it.** A package starts when every proposal it names is marked Approved in
> [`proposals.md`](proposals.md). A package whose proposal is refused is dropped, and the others still work without it.
> Proposal 9 is the exception: the parts it adds are what proposals 1 to 8 are built from.

Codex builds on local branches, and Claude Code reviews, merges and publishes
([`21-design-governance.md`](../architecture/21-design-governance.md), "Who does what").

## Order

Wrong figures come first, then the parts everything else is built from, then one whole layer at a time. A layer changes on every page
before it is released, so that nobody works with two kinds of header in one week.

| Package | What | Proposals | Needs | Size | Release |
|---|---|---|---|---|---|
| **W1** | Planning figures: the trend and the delivery list. **Built, 2026-12-14** | 10: F1, F2 | - | Small | Its own |
| **W1b** | The eSIM trend: say where its way of counting changed, and give its legend room | F10, and F12 with it | The owner's choice of version | Medium | 1 |
| **W2** | Small faults: contrast, the red message, date spellings, Import again, the sideways jump, a legend, overrides, dialogs, titles, labels | 10: F5 to F9, F11, and F12 if F10 is refused; 11 | - | Medium | 1 |
| **W3** | Persian sentences: codes from the server, whole sentences in the messages | 10: F3, F4 | - | Large | 2 |
| **W4** | Shared parts and tokens, with their tests, used first by Monitoring | 9 | - | Large | 3 |
| **W5** | Header and tabs on every page; New models | 1, 2, 6 | W4 | Large | 3 |
| **W6** | Date and period picker | 4 | W4 | Medium | 4 |
| **W7** | Filters on every page that has them | 3 | W4, W6 | Medium | 4 |
| **W8** | Dashboards | 7 | W4 | Large | 5 |
| **W9** | Risk lists and the Imports table | 8 | W4 | Medium | 5 |
| **W10** | Help Center: articles in both languages first, then the texts leave the pages | 5 | W5 | Large | 6 |
| **W11** | The audit again, with the same scripts, and what is left over | - | All | Small | - |

Writing the articles of W10 can begin as soon as proposal 5 is approved, beside any other package: it touches no page.

**Releases.** `main` goes to GitLab, and so to the VM, once per release and never per package. This is the owner's rule of 2026-12-09.
W1 is a release of its own: it stands alone, and people read a wrong figure until it is out.

## A package, from start to end

1. **Codex reads**, in this order: the register in `21-design-governance.md`, the proposal, the prototype in both languages, and the
   audit's findings behind it.
2. **Codex starts a branch** from the reviewed `main`, named `feature/ui-<package>`, such as `feature/ui-w1-planning-figures`.
3. **Codex builds** what the specification says, and only that. Where the specification and the code disagree, where it is silent, or
   where something approved would have to be given up, Codex stops and asks.
4. **Codex proves it**: the criteria under "Accepted when" one by one, the proposal's tests with each fault put back and seen to fail,
   and the whole test suite once at the end.
5. **Codex reports** the branch, the commits, the numbers measured for each criterion, and whatever is missing. It does not push.
6. **Claude Code reviews** against the approved prototype with the list in `21-design-governance.md`, "The review", corrects or returns
   the work, then opens the pull request, merges it and deletes the branch.
7. **Claude Code records** the result: the register, the shared baselines, the changelog line, and an ADR where the proposal asks for one.

## Briefs

Each brief is complete with its proposal. Files are where the work starts and not a limit.

### W1. Planning figures

**Approved by the owner on 2026-12-14**, this package and no other. **Built and reviewed the same day:** all five points below hold. On the
laptop's data the last point equals its card in all seven classes of both views, in numbers and in bindings. Six faults were put back, two in
the API and four in the page, and the tests failed for each.

**Files:** `backend/src/Sqm.Infrastructure/ClickHouse/ClickHousePlanningReader.cs` (`TrendAsync`, `RunsAsync`),
`frontend/src/features/planning/PlanningPage.vue` (the Delivery list), `frontend/src/i18n/locales/en.json` and `fa.json` (one message).

A delivery gets another run when the GSMA catalogue or the planning definition changes. The figures of every run are kept, and the newest run
of a delivery has the highest `run_id`.

**F1. The trend.** `TrendAsync` reads every published run. It should read the newest one of each delivery:

```sql
s.run_id IN (SELECT max(run_id) FROM planning_run FINAL WHERE state = 'published' GROUP BY as_of_seq)
```

The charts of 2G/3G sunset and of eSIM share this query. With one run for each delivery `trendPoints` is right, and so is the chart's
subtitle, "One point per delivery": leave both.

**F2. The Delivery list.**

- One entry for each delivery: its newest run. The order stays (newest first), and the page opens on the first entry, as now.
- The API keeps answering with every published run, because a page that is open and a campaign request name a run by its id. The page
  makes the list.
- Someone may be reading a run when a newer one of the same delivery is published. The page keeps the figures they chose, so that run stays
  in the list until they choose again, and it says when it was published: "Oct 31, published Nov 6, 2026, 07:57". Without it the list would
  name one run above the figures of another. It is one whole message with two named places, in both languages, filled by
  `formatSequenceBoth` and `formatDateTimeBoth`.
- **That time is wrong today.** `RunsAsync` sends `2026-11-06 04:27:28.725`, which is UTC and does not say so, so a browser in Tehran
  shows 04:27 and not 07:57. The contract says "ISO UTC". Send it with its zone, as Risk and Data quality do
  (`DateTimeOffset.Parse` with `AssumeUniversal`). The line "Published …" at the foot of the page is corrected by the same change. The page's
  test did not see it, because its sample time ends in `Z`.

**Do not** change `modelPoints`, the campaign lists, which runs are kept, or any other word on the page.

**Accepted when**

1. In a database test with two published runs of one delivery and one run of another, each class has one point for each delivery, with the
   newest run's numbers and bindings, for sunset and for eSIM. The test fails with today's condition put back.
2. In `PlanningRealDataTests`, the last point of each class equals its card in both views. Measured on the laptop, 2026-12-14:

   | "Ready: LTE or 5G" | Runs | Today | Corrected |
   |---|---:|---:|---:|
   | 10 October | 3 | 195,724,245 | 65,241,415 |
   | 31 October | 4 | 259,531,718 | 64,882,939 |

   Today it shows growth by a third. The real figure fell a little.
3. In a page test, two runs of one delivery and one of another give two entries. A page that shows an older run keeps it when a newer one
   arrives, the list names it by its time, and the entry that is chosen is the run whose figures are on the page.
4. A test holds that the API's publishing time carries its zone, and fails with today's text put back.
5. The whole test suite once, and the page in a browser in both languages.

### W1b. The eSIM trend

**Not approved yet:** three versions are drawn, and the owner chooses (`proposals.md`, F10). No figure changes, and no run is planned.

**Files:** analytics migration 037; `PlanningOptions.cs`; `ClickHouseIngestionStore.Planning.cs` (both inserts into `planning_run`);
`ClickHousePlanningReader.cs` (`TrendAsync`, `RunsAsync`); `PlanningContracts.cs`; `frontend/src/api/planning.ts`; in `features/planning/`
`trend.ts`, `PlanningTrendChart.vue` and `PlanningPage.vue`; `lib/chart-legend.ts`; both message files.
**Do:** the migration and the API first, then the chart, then the note and the line for an older delivery.
**Proof:** the six criteria and three tests of F10. Put back today's `GROUP BY as_of_seq`, the insert without the column, and a series that joins two methods, and
see each test fail.

### W2. Small faults

**Files:** `CompositionBar.vue`, `VendorMovementChart.vue`, `DeviceDetailPage.vue`, `AuditLogPage.vue`, `EventsPage.vue`,
`ImportDetailPage.vue`, `UserPermissionsPanel.vue`, `CampaignRequestDialog.vue`, `UserDetailPage.vue`, `CampaignListsPage.vue`,
`ImportCenterPage.vue`, `BrandMark.vue`; for F9 `fa.json`, `Card.vue` and `WidgetFrame.vue`; for F11
the base styles. F12 is here only if F10 is refused: `PlanningTrendChart.vue`.
**Do:** one commit for each fault. **Proof:** a test for each, and the contrast test extended to the corrected pairs.

### W3. Persian sentences

**Files:** the API's imports, alerts, images, risk and roles; `frontend/src/i18n/locales/*.json`; the pages under `screens.*`.
**Do:** codes with values from the server, and one whole message for each sentence. Keep old stored messages readable.
**Proof:** a Persian pass over the 44 pages, and a test with today's pieces (about 160) as a baseline that only shrinks.

### W4. Shared parts

**Files:** `frontend/src/design-system/`, `tokens.css`, `appearance.css`, `features/monitoring/`.
**Do:** the parts and rules of proposal 9, taking the prototypes' parts as the drawing and not as the code: theirs carry no tests and read made-up
data. Move Monitoring to them. Add `sharedParts.spec.ts` with today's counts.
**Proof:** every state of `view=parts` reproduced, and Monitoring's filters, export and history working as before.

### W5. Header and tabs

**Files:** `features/shell/AppTopBar.vue`, `App.vue`, `router/`, and every page with an `h1`.
**Do:** all pages in one branch. Keep every address. Keep the upload indicator on every page.
**Proof:** the criteria of proposals 1, 2 and 6 on all 42 signed-in pages, by script.

### W6. Dates

**Files:** `DateField.vue`, `JalaliCalendar.vue`, `features/monitoring/PeriodPicker.vue`, `LogDates.vue`, `lib/format.ts`.
**Do:** one panel and two adapters. The value of a field stays a Gregorian ISO date. **Proof:** the calendars' test list, and the keys in both
directions.

### W7. Filters

**Files:** `EventsPage.vue`, `AuditLogPage.vue`, `PlanningPage.vue`, `RiskListView.vue`, `DeviceListPage.vue`, `ImportCenterPage.vue`,
`UsersPage.vue`, `DeviceImageReviewPage.vue`.
**Do:** measure Network planning's queries before choosing when typed text runs. **Proof:** the race test, and the same API parameters as before.

### W8. Dashboards

**Files:** `features/dashboard/composables/layout.ts`, the widget definitions, the templates, `widgets/risk/RiskNotice.vue`.
**Do:** let every widget type state how it grows. Never rewrite a stored dashboard. **Proof:** saved layouts of every type before and after, and real PNG,
print and CSV exports.

### W9. Tables

**Files:** `features/risk/RiskListView.vue`, `ColumnHeading.vue`, `features/imports/ImportHistoryTable.vue`.
**Do:** `DataTable` with opening rows. **Proof:** no sideways scroll at 1280 px in Persian, and an export equal byte for byte.

### W10. Help Center

**Files:** `features/help/`, and then each page as its texts move.
**Do:** the list of texts with their marks first, for the owner to read. Articles second. Texts leave the pages last. **Proof:** the test of articles, and
every mark accounted for.

## Risks

| Risk | How it is held |
|---|---|
| A shared part changes many pages at once | W4 changes Monitoring only. Other pages move package by package, each beside its prototype |
| People look for the bar or for an **Apply** button | Release notes in Help, and one release for each layer |
| A figure changes by accident while its page is rebuilt | Figures are compared before and after on the real data, for each package that touches a page with figures |
| Filters that act at once ask the database more often | Earlier requests are cancelled, typed text waits, and Planning is measured first |
| Two agents in one file | One package at a time for each set of files. Codex's branch is merged before the next one starts |
| Going back | Each package is one pull request that can be reverted. None rewrites what people saved. W1b alone changes a database: one column, which the code before it does not read |
