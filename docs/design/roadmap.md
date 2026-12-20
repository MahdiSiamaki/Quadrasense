# Roadmap: what to build

> **Approved by the owner on 2026-12-14, all of it.** This is the one document Codex builds from, and nothing in it needs another
> yes. The decisions and their reasons are in [`proposals.md`](proposals.md), the working pictures in [`prototypes/`](prototypes/),
> the measurements behind them in [`audit.md`](audit.md), and the message that starts Codex in [`codex-handoff.md`](codex-handoff.md).

1. [How to use it](#1-how-to-use-it)
2. [Order, dependencies and releases](#2-order-dependencies-and-releases)
3. [A package, from start to end](#3-a-package-from-start-to-end)
4. [Rules for every page](#4-rules-for-every-page)
5. [Shared parts and tokens](#5-shared-parts-and-tokens)
6. [The pages: headers and filters](#6-the-pages-headers-and-filters)
7. [The packages](#7-the-packages): [W1b](#w1b-the-esim-trend), [W2](#w2-corrections-that-need-no-new-part),
   [W3](#w3-persian-sentences), [W4](#w4-shared-parts-and-tokens), [W5](#w5-header-tabs-and-new-models),
   [W6](#w6-dates-and-periods), [W7](#w7-filters), [W8](#w8-dashboards), [W9](#w9-risk-lists-and-the-imports-table),
   [W9b](#w9b-every-page-and-dialog-that-is-left), [W10](#w10-help-center), [W11](#w11-the-audit-again)
8. [Settled conflicts](#8-settled-conflicts)
9. [Risks](#9-risks)

---

## 1. How to use it

### What decides

Where two sources disagree, the higher one wins.

1. MCI's red lines and DevOps guide (`docs/operations/deployment/`), then `CLAUDE.md` and `AGENTS.md`.
2. This roadmap. Where a package disagrees with a rule of section 4, the package wins, because it speaks of one place.
3. The prototype as approved (`v=a`), for what this page leaves open: look, spacing, movement, and the wording in both languages.
4. The register in [`21-design-governance.md`](../architecture/21-design-governance.md),
   [`16-ui-design-system.md`](../architecture/16-ui-design-system.md) and the ADRs, for what neither says. Some of their lines
   describe what this roadmap replaces. Each package names them under **Documents**.

`proposals.md` and `audit.md` hold reasons and evidence, not instructions.

### When something is missing or cannot be met

Do not guess, and do not stop the whole package. Leave that place as it is today, go on with the rest, and put the question in the
report: where it is, what the sources say, and what you recommend. A gap that changes nothing a person can see or do is yours to
fill.

### What the pictures leave out

A picture draws what changes. What it does not draw stays as it is.

- Devices keeps its eight columns, the sorting in its headings, its 40 rows to a page and its closing note. The picture draws five
  columns.
- A device's page keeps all its sections.
- Network planning keeps its tables, its exports and its six tabs. The picture draws the first tab, as far as the two cards.
- The SIM and number risk lists follow the picture of Shared IMEIs, with their own columns (W9).
- The other dashboards follow the picture of Security & Risk, with the table in W8.
- An opened row of Operational logs keeps every field it shows today, and its link to the Audit log.
- Every ready period a page has today stays, also the last 5 and 30 minutes of Monitoring, which the picture does not list.
- Six of the twelve Help topics have an example article. The other six are written in the same form (W10).

### Not approved

- Translating GSMA's device types, and maker or model names.
- Installing or updating a package, a skill or a tool. This includes Playwright as a dependency: browser checks are scripts, like
  those in `tools/design-audit/`. Removing `reka-ui` is approved.
- Anything a person would notice that is not on this page. A better idea goes into the report, and from there to
  `docs/backlog.md`.

---

## 2. Order, dependencies and releases

Faults come first, then the parts everything else is made of, then one layer at a time. **One package at a time:** each starts
from the `main` that holds the one before it. "Needs" names the packages it cannot do without, in case the order has to change.

| Package | What | From | Needs | Size | Release |
|---|---|---|---|---|---|
| **W1** | Planning figures. **Built 2026-12-14** | F1, F2 | - | Small | Out |
| **W1b** | The eSIM trend says where its counting changed, and its legend gets room. **Built 2026-12-19** | F10, F12 | - | Medium | 1 |
| **W2** | Corrections that need no new part. **Built 2026-12-19** | F5, F6 (first step), F7, F8, F9, F11, S1, S2, S3, S5, S7 | - | Medium | 1 |
| **W3** | Persian sentences: none left in English, none made of pieces. **Built 2026-12-19** | F3, F4 | - | Large | 2 |
| **W4** | Shared parts and tokens, used first by Monitoring. **Built 2026-12-19** | Proposal 9 | W3 | Large | 3 |
| **W5** | One header, one kind of tab, New models, scroll position. **Built 2026-12-19** | Proposals 1, 2, 6; S4 | W4 | Large | 3 |
| **W6** | Dates and periods. **Built 2026-12-19** | Proposal 4 | W4 | Medium | 4 |
| **W7** | Filters on every page that has them. **Built 2026-12-19** | Proposal 3; S6, F6 (last step) | W5, W6 | Large | 4 |
| **W8** | Dashboards. **Built 2026-12-19** | Proposal 7 | W5, W7 | Large | 5 |
| **W9** | Risk lists and the Imports table. **Built 2026-12-19** | Proposal 8 | W7 | Medium | 5 |
| **W9b** | Every page and dialog that is left, on the shared parts. **Built 2026-12-19** | Proposal 9 | W8, W9 | Medium | 5 |
| **W10** | Help Center, and the explanations leave the pages. **Built 2026-12-20** | Proposal 5 | W9b | Large | 6 |
| **W11** | The audit again, with the same scripts. **Built 2026-12-20** | - | All | Small | - |

**Releases.** `main` goes to GitLab, and from there to the VM, once for each release and never for a package (the owner's rule of
2026-12-09). A layer is on every page before it is released, so nobody works with two kinds of header in one week. Claude Code
does this.

---

## 3. A package, from start to end

1. **Codex reads** sections 1 to 6 once. Then, for each package: its brief, its pictures in both languages, and the documents it
   names.
2. **Codex starts a branch** from the reviewed `main`, named `feature/ui-<package>-<what>`, such as `feature/ui-w1b-esim-trend`.
3. **Codex builds** it in small commits, each with its reason.
4. **Codex proves it once, at the end:** every line under "Accepted when", measured; every test of the package, with its fault put
   back and seen to fail; the checks below; then the whole suite.
5. **Codex reports** the branch, the commits, the figure measured for each criterion, what is missing, and its questions. It
   pushes nothing.
6. **Claude Code reviews** with the list in `21-design-governance.md`, "The review". It measures again, corrects or returns the
   work, then opens the pull request, merges it and deletes the branch.
7. **Claude Code records** the result: the package's line in section 2 (Built, with its date), the register, the ADR the package
   names, the changelog line. It deletes the picture of what is built.

Codex updates the documents that say how the code works: `16-ui-design-system.md`, `22-internationalization.md`, the glossary, and
the others named under **Documents**. ADRs, the register and the changelog are Claude Code's.

**What holds for every package**, and is not repeated below:

- It works in English and Persian, light and dark, at 1280, 1440 and 1920 px, at the largest text size, by keyboard alone and with
  reduced motion.
- `tools/design-audit/measure-page.js` on every changed page finds no page that scrolls sideways, no new target under 24 px, no
  text under 4.5:1, no new box that scrolls inside a page, no Persian text in the wrong order, and a layout shift under 0.1.
- Figures, permissions, audit records, API requests, addresses and exports are as before, unless the package is about them. On a
  page with figures, compare them before and after on the real data.
- No stored data is rewritten: no dashboard, saved query, setting or import.
- Both message files change together, in the words of [`23-persian-glossary.md`](../architecture/23-persian-glossary.md).
- The baselines of the guard tests go down or stay.

```bash
dotnet build backend/Sqm.slnx && dotnet test backend/Sqm.slnx
cd frontend && npm run build && npm test
```

---

## 4. Rules for every page

They settle what one proposal says differently from another. A rule holds on every page once the package beside it is built.

### The frame

**R1. One header** (W5). Every signed-in page has one header across the full width beside the sidebar, also a page with a menu at
its side (Settings, Help). It is 56 px high, and 96 px with tabs. It stays at the top while the page scrolls. Nothing in it takes
a second line but the tabs.

**R2. What stands in it, in this order** (W5). At the start: the menu button and the mark (below 1024 px only), the parent page,
the page's name, its help, and what it is (a badge, a dashboard's switcher and star). At the end: a running upload, the date of
the data, the page's actions. Where the actions do not fit at 1280 px and the largest text size, the last ones go into a **⋯**
menu.

**R3. The name** (W5) is written once, in the page's only `h1`. On a page with tabs the header names the page and the tab names
the part, and no heading below repeats either. On a page with a parent the header names the thing itself: the model, the file, the
person. A name too long for its place is cut at its own end and can be read whole on the page or in the dashboard's switcher. Two
places keep an `h1` of their own: the pages of `features/auth/` (sign-in, recovery, the forced change of a password, the first
set-up of the second step, No access) and the report an export draws (`ReportView.vue`). No heading level is skipped.

**R4. The parent link** (W5), with an arrow after it in a `nav` named "Breadcrumb", returns to the list as the person left it:
filters, order, page and scroll position. It goes back in the history when the step before is that list, and opens the plain list
otherwise, as from a shared link.

**R5. The date of the data** (W5) shows on the pages that count data (section 6), to people who may open Imports (`import.view`),
and leads there. Missing days are said in words beside it: "Data through Dec 12, 2026 · 2 days missing". When none is missing but
the last day is more than 45 days old, it says how many days ago that was. Each is one whole message. A page whose figures are of
another day says so beside the figures: the delivery on Network planning, the notice on Risk signals while its levels are from an
earlier day.

**R6. The order under the header** (W5): a notice about the whole page, the filters or a dashboard's view line, a notice about
what the filters chose, the figures. There are 20 px between blocks and between a dashboard's cards. Groups of small tiles keep 12
px: the Risk overview, Planning's class cards, Help's topics, the figures of a device.

**R7. The header's height is measured** (W5). The header writes it to `--header-h`, and whatever sticks under it or is scrolled to
uses that value. No `top-16`, `top-20`, `scroll-mt-20` or `100dvh-6rem` is left.

**R8. Scroll position** (W5). Back and Forward return to where the person was, once the rows are there. A new page and another tab
open at the top. Choosing a filter or opening a panel does not move the page.

**R9. The scrollbar's room is always kept** (W2, F11), so nothing moves sideways when a page grows.

### Tabs

**R10. Tabs are for the parts of a page** (W5). `SegmentedControl` is for the same data seen another way (bindings or handsets),
and for a choice in a form. A tab is a link: it has an address, opens in a new browser tab, and adds one step to Back. One place
differs: the result in Explorer's simple mode (Details, Relationships, History), because an identifier never goes into an address.
Its tabs are buttons.

**R11. A tab is never switched off** (W5). Without the permission it is not there. With no data yet it is muted, it opens, and its
page says why it is empty.

**R12. The line under the chosen tab** (W5) moves there in 200 ms, by transform alone, and is measured again when a tab changes
its width. A row of tabs longer than its place scrolls, fades at the edge, and keeps the chosen tab in view.

### Filters

**R13. What acts when** (W7).

| What | Acts |
|---|---|
| A list, a check box, a segmented choice, a ready period | At once |
| Free text that narrows rows, such as a route or a file name | 300 ms after the last key |
| What looks up a person or is written to the audit trail: an identifier in Devices, Explorer, the risk threshold | On Enter, or when the field is left |
| What must match whole: username, account ID, IP address, request ID, vendor and model on Network planning | On Enter, or when the field is left. Vendor and model also when a suggestion is chosen |
| A custom period | On **Apply** in its panel |

**R14. A wrong value is never asked for** (W7). The field says what is wrong, and the rows stay those of the last right value.

**R15. While new rows come** (W7) the old ones stay, dimmed. The request before is cancelled, the last one asked always wins, and
the new count is read out (`role="status"`).

**R16. The address holds** (W7) the tab, the chosen values, the period, the order and the page. It never holds a field where
people may type a number, a name or an address: the searches of Devices, Users and the Audit log, its person and IP fields, and
everything in Explorer. The risk threshold stays out too, because each value asked for is recorded. Devices keeps its search in
the browser session, as today. The Audit log's `?request=` stays.

**R17. Back** (W7). A filter replaces the step in the history. Two things on a dashboard add one, as today: a filter chosen from a
card, and clearing the filters.

**R18. Exports** (W7) use the filters whose rows are on the page, and wait while the rows are older than the filters.

**R19. What belongs to the table stands with it** (W7): Export and the order in its heading, rows to a page at its foot beside
Previous and Next. An order list is there only where the column headings cannot sort.

**R20. The bar** (W7) shows its filters on one line at 1280 px: at most four fields with the search first, and one check box after
them. **More filters** opens the rest below and shows how many of those are on. Each filter that is on has a chip under the bar
with its own remove button, and **Clear all** follows. What always has a value has no chip: a period, a rule, a delivery, a
threshold, "Show".

**R21. Names** (W7). A field in a filter bar or a form has a visible label 6 px above it. A control in a table's heading or foot
has a name for screen readers and no visible label. A placeholder gives an example or says "Any", and is never the only name.

**R22. Days and periods** (W6). English weeks start on Monday and Persian weeks on Saturday. "Last 30 days" counts back from now.
"Last 30 days of data" counts back from the last day in the data. Each place says which of the two it means.

### Explanations and words

**R23. What always stays on the page:** the date of the data; "Observed, not proven"; *estimated*; units, and what is counted;
warnings and flagged days; what is missing or left out; why something is empty, refused or failed. What leaves: method,
definitions, the history of a feature, how to use a control.

**R24. Three steps** (from W4). A **?** beside a word opens one or two sentences. **Read more** opens the article beside the page,
which stays usable. **Open in the Help Center** opens it at its own address. The ? beside a page's name, beside a word and on a
figure are one part. **Read more** shows only where the article exists.

**R25. No text is lost** (from W4). A text leaves a page only in the package that brings the tip or the article which says it. W4
starts the list `docs/design/help-texts.md`: every message of 12 words or more, with its key, its page, and one mark: *stays*,
*shortened*, *moved to* an article, or *removed*, because another text says it. Each package marks the texts it touches. Anyone
can read the list, Claude Code reviews it, and no work waits for it.

**R26. `title=`** (from W4) is only for the date in the other calendar and for the whole of a cut name. Every other one becomes a
help tip, words on the page, or an accessible name.

**R27. "Estimated" is a word** (from W4), in both languages. `~` may stand beside it and never instead of it.

**R28. A rule's window is written as dates** (W8, W9): "30 days to Dec 9, 2026", and not "Fixed rule window".

**R29. No link ends a sentence** (with each page's package). What leads to a part of the page becomes a tab, what does something
becomes a button, what explains becomes help, and what names a thing stays a link on that name.

### Panels

**R30. Three kinds** (from W4).

| Kind | Used for | Behaves |
|---|---|---|
| Panel | Dates, a help tip, Export | Takes the focus, Tab goes round inside it, Escape or a press elsewhere closes it, and the focus returns to its button |
| Side panel | The article beside the page | Lies over the page's end, 384 px wide. The page stays usable and Tab can leave it |
| Menu | ⋯, the dashboard's Export, the account menu | A disclosure, as today: Tab past the last item closes it |

**R31. Where a panel is drawn** (from W4): in the nearest open `dialog`, else in `body`. It opens above its button where there is
no room below, stays inside the window, and follows its button. Escape closes only the innermost one. In a search field Escape
empties the field first.

**R32. In a dialog** (from W4) **Read more** opens the article in a new browser tab, because a side panel would be behind the
dialog.

### Tables and cards

**R33. One table** (from W4): `DataTable`. Headings 12/500 in secondary text, on no ground of their own. Figures and their
headings stand at the end. A heading has the side padding of the cells under it. Rows are 40 px with one line and 48 px with two.
A table that does not fit shows fewer columns and puts the rest into the opened row. It does not scroll sideways. The exceptions
are tables whose columns come from the data or from the person: the permission matrix, the results of Explorer's advanced mode,
the preview of an uploaded file, and the binding timeline. They scroll in their own positioned box, as today. So does a block of
code.

**R34. One way to open a row** (from W4). An arrow at the start turns a quarter when the row is open. A click anywhere on the row
opens it too, but not on a link, a button, a field or selected text. Several rows can be open. The opened part stands on the
canvas colour. The button has `aria-expanded` and a name that says which row it is.

**R35. A card's title** (from W2) takes a second line before it is cut. In a grid where all cards are made of one part, the cards
of a row share the height of their headings. On a dashboard they do not, because people place those cards themselves.

**R36. Cards of one row end together** (W8), and no card scrolls inside itself.

**R37. A short list says how many there are** (W8): "Show all 8". In a PNG and in print it says "3 more", and the CSV holds every
row.

### Sizes, text and colour

**R38. Heights come from the tokens** (W4) `--control-h` and `--control-h-sm`, or from a fixed target of 24 px. Never from
`--spacing`, which density changes inside tables and forms.

**R39. Targets** are at least 24 x 24 px, or have as much free space around them (WCAG 2.2, 2.5.8). Links inside running text are
excepted.

**R40. Text** a person must read is at least 12 px. 11 px is only for a count on a tab and for the labels of an axis. A page name
is 18/600, a card's title 14/600, text 14/400, labels and column headings 12/500, second lines 12/400.

**R41. Never colour alone.** A status has a dot and words. A label that names a kind (Template, Yours) has no dot. Risk levels are
never red.

**R42. Cancel is a `ghost` button in every dialog** (W2). The main action stands last.

### States and movement

**R43. Loading** shows bars in the shape and at the height of what is coming, with one kind of movement, today's `animate-pulse`.
Nothing moves when the answer arrives.

**R44. Empty and failed.** Empty says why, and offers the way out. A failure says what failed and what is kept, offers **Try
again**, and stays inside the block that failed.

**R45. Movement** lasts 120 ms for a press, 150 ms for a panel or an opened row's arrow, 200 ms for the line under a tab and the
side panel. Only `transform`, `translate`, `scale`, `rotate` and `opacity` move. These are the durations `tokens.css` has, and no
new one is added. Dialogs, the gear and the theme icon keep theirs. With reduced motion nothing moves, and fades stay.

---

## 5. Shared parts and tokens

### Tokens (W4, in `tokens.css`, with the densities in `appearance.css`)

| Token | Compact | Normal | Comfortable |
|---|---|---|---|
| `--control-h` | 28 px | 32 px | 36 px |
| `--control-h-sm` | 24 px | 28 px | 32 px |
| `--field-gap` | 6 px | 6 px | 6 px |
| `--c-control`, the edge of a control | Light `oklch(65% 0.015 255)`, dark `oklch(53% 0.015 255)`: at least 3:1 on every surface a control stands on |||
| `--header-h` (W5) | 56 px until it is measured |||

They are written in `rem`, so they grow with the person's text size.

### Parts

New ones go to `frontend/src/design-system/`. The prototype's part is the drawing and not the code: it has no tests and reads
made-up data.

| Part | Drawn in `prototypes/src/` | Package | In the product today |
|---|---|---|---|
| `Field` | `parts/Field.vue` | W4 | 98 labels by hand. `TextField` stays and is built on it, with all it can do |
| `Select` | `parts/Select.vue` | W4 | 47 lists in 12 ways |
| `Search` | `parts/Search.vue` | W4 | - |
| `Checkbox` | `parts/Check.vue` | W4 | By hand |
| `IconButton` | `icon` in `views/HeaderView.vue` | W4 | Many of the 81 buttons by hand |
| `Icon` | `parts/Icon.vue` | W4 | Drawn by hand or typed as characters |
| `StatusBadge`, extended | `parts/Pill.vue` | W4 | 26 labels by hand |
| `Notice` | `parts/Notice.vue` | W4 | 14 banners |
| `DataTable` | `parts/RowButton.vue`, and the tables of `EventsNext.vue` and `RiskListView.vue` | W4 | 46 tables with 22 paddings |
| `usePopover` | `usePopover.ts` | W4 | Each panel places itself |
| `HelpTip`, `HelpPanel` | `parts/HelpTip.vue`, `HelpPanel.vue` | W4 | 225 `title=`, and the "i" on figures |
| `PageHeader`, `Tabs` | `parts/PageHeader.vue`, `Tabs.vue` | W5 | `AppTopBar`, 25 `h1`, three kinds of tabs |
| `DatePanel`, `DateInput`, `PeriodField`, `lib/calendars.ts` | `parts/` with the same names, `calendars.ts` | W6 | `DateField`, `JalaliCalendar`, `PeriodPicker`, `LogDates` |
| `FilterBar` | The first block of `views/EventsNext.vue` | W7 | - |
| `ViewBar` | `parts/ViewBar.vue` | W7 | `LensBar` |

**Parts that change.** `Button`, `SegmentedControl` and `Pagination` take their heights from the tokens: `sm` from
`--control-h-sm`, `md` from `--control-h`, `lg` stays. `Button` also gets a `link` look for what reads as a link and does
something. `SegmentedControl` loses `tabs` when the last page has moved (W5). `Toggle` gets a target 24 px high round its 20 px
track. `Card` and `WidgetFrame` get a place for a help tip beside the title.

### Their values

| Part | Values |
|---|---|
| A control | Height `--control-h`, 1 px edge in `--c-control`, `--radius-md`, surface, 10 px at the sides, 14 px text. Under the pointer the edge is `--c-text-secondary`. Disabled: sunken ground, muted text. Wrong: edge in danger |
| `Field` | Label 12/500 secondary, help beside it, 6 px, control, 6 px, hint or error 12 px. The error is `role="alert"`. It gives its control `id`, `aria-describedby` and `aria-invalid` |
| `Select` | The browser's own list with our arrow (14 px) and height, so every keyboard and screen reader works with it |
| `Search` | 15 px icon, clear button of 24 px, `role="searchbox"` |
| `Checkbox` | 16 px mark in a target of 24 px, on the line of the fields beside it |
| `IconButton` | 24, 28 or 32 px, and a required name |
| `StatusBadge` | 20 px high, 12 px text, 6 px dot, five tones: neutral, accent, success, warning, danger |
| `Notice` | At least 36 px high, 14 px text, icon, three tones, one action at most. Information and warning are `role="status"`, danger is `role="alert"` |
| `HelpTip` | Button of 24 px, opened by a click, Enter or Space and never by the pointer alone. Card of 288 px with a title, at most two sentences, and **Read more** |
| `HelpPanel` | 384 px, at most 90% of the window, at the page's end, header of 56 px, related articles at the foot |
| `Tabs` | 40 px high, 14/500, 8 px at the sides, a 2 px line. A count is 11 px in a pill. `quiet` is muted, with the hidden words "no data yet" |
| `DatePanel` | Days of 32 px, a month 252 px wide, today underlined |
| Panel | 6 px from its button, 8 px from the window's edge |

---

## 6. The pages: headers and filters

### Headers (W5)

Every action keeps today's permission and condition. A page that is not here has its name and nothing else.

| Page | Name | Parent | Beside the name | Date | Tabs | Actions |
|---|---|---|---|---|---|---|
| A dashboard | Its own | - | Switcher, what it is, star | Yes | - | Edit or Make my own copy, Share, Export, ⋯ (Refresh with the time of the last one, Full screen, and what More holds today) |
| The same, being edited | Its own | - | Editing | Yes | - | Add widget, Undo, Redo, ⋯ (Rename, Settings), Cancel, Save |
| Devices | Devices | - | - | Yes | Catalogue, New models (how many) | - |
| A device | The model | Devices | - | Yes | - | - |
| Explorer, simple | Explorer | - | - | Yes | - | Simple or Advanced |
| Explorer, advanced | Explorer | - | - | Yes | Build, Templates, My queries (how many): `?part=` | Simple or Advanced |
| Network planning | Network planning | - | - | Yes | The six of today: `?tab=` | "GSMA version 12", as text |
| Risk signals | Risk signals | - | - | Yes | The five of today: `?tab=` | - |
| Import Center | Import Center | - | - | - | - | - |
| An import | The file | Import Center | Its status, In effect | - | - | Cancel, or Import again |
| Data quality | Data quality | - | - | Yes | - | - |
| Monitoring | Monitoring | - | - | - | The five of today, by their routes | Updated at, how often, Refresh. On the Audit log, Refresh alone |
| Settings | The page's: Users, Roles … | - | - | - | - | Users: New user. Roles: Permission matrix, New role. API clients: Register a system. Device images: Proposed or Current |
| A user | The person | Users | Deactivated, Locked | - | - | Unlock, Reset password, Sign out everywhere, Reset two-step sign-in, Deactivate or Reactivate |
| A role | The role | Roles | Built-in | - | - | Rename, Delete |
| Permission matrix | Permission matrix | Roles | - | - | - | - |
| Help, until W10 | The guide | - | - | - | - | - |
| Help, from W10 | Help Center, or the article | Help Center, on an article | - | - | - | - |

`Simple or Advanced` and `Proposed or Current` stay a `SegmentedControl`. "GSMA version 12" is 12 px secondary text.

### Filters (W7)

| Page | In the bar | Under More filters | In the table's heading | Not in the address |
|---|---|---|---|---|
| Operational logs | Search, Time range, Severity, Route | Kind, Method, HTTP status, 1 second or longer, Current API run only | Order, Export | - |
| Audit log | Search, Period, Outcome, Area | Username, Account ID, Action, IP address, Request ID | Export | Search, Username, Account ID, IP address |
| Network planning | Delivery, Vendor, Model, Device type | - | - | - |
| Risk lists | Rule, More than, Device type, Show | - | Show the analysis, Export | More than |
| Devices | Search, Manufacturer, Device type, Operating system | - | The headings sort, as today | Search |
| New models | Period (of data), Brand, Device type, Known models only | - | - | - |
| Import Center | File name, Source, Status | - | - | - |
| Users | Search, Role, State | - | Order | Search |
| Device images, proposed | Status, Brand, Source, Warnings, On the network only | - | Order | - |
| Device images, current | Which images | - | - | - |
| Performance analytics | Period, Metric, Current API run only | - | Export, on the chart's card | - |
| System inventory | Search | - | - | - |
| Dashboards | The view line: Count by, Range, Unknown devices, the filters that are on | - | - | - |

- **Risk lists.** "Randomisation" has a second number (TACs) beside **More than**. The list of numbers has no device type.
  **Show** (risk, or data quality) is switched off with its reason for the two all-time rules, as today.
- **New models.** Month or week belongs to the chart and stands on it.
- **Network planning.** Delivery becomes `?run=`. A run the server does not know opens the newest.
- **Dashboards.** The view line shows only what changes something on that dashboard, as today. It has no box round it.
- **Data quality, Health monitor, Profile and the other settings pages** have no filters.

---

## 7. The packages

Each brief says what to build and how it is known to be right. Section 3 holds for all of them. A path without a first folder is
under `frontend/src/`. Line numbers are those of commit `8a445ad`: where one has moved, the name beside it counts.

Three packages touch the backend: W1b, W3 and W9. Only W1b changes a database.

### W1. Planning figures

**Built 2026-12-14** ([#124](https://github.com/MahdiSiamaki/Quadrasense/pull/124)). The trend has one point for each delivery,
and the delivery list one entry (F1, F2).

---

### W1b. The eSIM trend

**Built 2026-12-19** ([#128](https://github.com/MahdiSiamaki/Quadrasense/pull/128)).

**Goal.** The trends on **eSIM** and **2G/3G sunset** say where the counting changed, and never show a rise that only the counting
made. A legend of two lines stands above its chart and not on it. **From:** F10 version A, F12.

**Needs** nothing. It is built in today's page. The header, the tabs and the filters around it change later (W5, W7).

**Picture.** `view=trend`, pages `esim`, `sunset`, `first` (one delivery after a change) and `older` (an older delivery is
chosen). The chart is drawn in `parts/RuleTrend.vue`.

**Read.** ADR-020. `docs/architecture/19-network-planning.md`, "One delivery's state". F10 in `proposals.md`, for what was
measured.

**Build**

1. **Each run records its method.** `PlanningOptions.CountingMethod = 2` stands beside `DefinitionVersion`
   (`backend/src/Sqm.Application/Planning/PlanningOptions.cs`): 1 until ADR-020, 2 since. It goes up only when the same delivery
   would get other numbers in a class. `DefinitionVersion` cannot say this, because its versions 2 and 3 added measures and moved
   no number. A later change of the counting raises both: `DefinitionVersion` is part of the fingerprint, so the worker then plans
   the newest delivery again, and that is what counts one delivery both ways. This package raises neither.
2. **Migration** `db/analytics/migrations/037_<name>.sql` adds one column to `planning_run`:
   `method UInt8 DEFAULT if(run_id < 1793926048000, 1, 2)`. A `run_id` is the moment a run was planned, and this moment is that of
   the commit which changed the counting. It was tried in a ClickHouse of its own: every existing run reads its right method, and
   nothing is rewritten.
3. **Both inserts into `planning_run` write the column** (`ClickHouseIngestionStore.Planning.cs`, lines 160 and 812). The one that
   plans a run writes `CountingMethod`. The one that copies the row when its state changes copies the value: left out there, the
   default answers, and a run of a later method silently becomes method 2.
4. **The trend** (`ClickHousePlanningReader.TrendAsync`, line 1328) takes the newest published run of each delivery *and method*:
   `GROUP BY as_of_seq, method`. `PlanningTrendPoint` and `PlanningRunInfo` (`PlanningContracts.cs`) carry the method.
5. **The chart** (`features/planning/PlanningTrendChart.vue`, `trend.ts`) has a line for each class and method, so no line joins
   two methods. Both lines of a class share its name and colour, and one click in the legend hides both. Points of an older method
   are rings (1.5 px edge, filled with the card's colour), those of the newest are dots. A class that a run counted as none
   stays 0. A delivery that a method did not count is empty.
6. **The mark** is a dashed line in `--c-text-muted` on the first delivery the new method counted, named "New counting method". It
   stands on a line of its own, so that hiding a class does not hide it. Near an edge its name turns inward. Each change has its
   mark.
7. **The tooltip** names the older method beside the date. On the delivery of the change it gives both counts of every class that
   differs.
8. **The note** under the chart gives the date, the size, and the class that rises most, all from the data. It speaks of the
   newest change and is one whole message with three named places. Where no delivery was counted both ways, because a new one
   arrived together with the change, a second message gives no size: "Compare only deliveries on the same side of the mark."
9. **An older delivery.** When the chosen run did not use the newest method, a line stands under the tabs and above the figures,
   on 2G/3G sunset and eSIM only: "The figures of this delivery follow the counting method used before Nov 12, 2026. Do not
   compare them with later deliveries." The date is that of the first delivery the next method counted. The other four tabs count
   by the model or by the handset, which the method does not touch: there the line would be false.
10. **"How these are counted"** gets one sentence on each of the two tabs. It says where the older method put a number that has an
    empty row beside a real handset: on eSIM it was "Not stated", and on 2G/3G sunset it was in no class.
11. **The legend has its own room.** The plot begins under it, however many lines it takes, with the mark's name between them. The
    height comes from the empty strip under the axis: the plot measures 176 px where it has 179 today, 195 where the legend fits
    one line, and 168 instead of 177 at the largest text. `lib/chart-legend.ts` breaks the lines itself, because ECharts begins a
    broken Persian legend with its last class and breaks a line that would have fitted. The Satellite tab uses the same chart and
    gets the same room.
12. **The chart beside it** fills its card, so both cards end together.
13. With one method in the data there is no mark, no ring, no note, and no line about an older delivery.

**Words.** The picture's, in both languages, each a whole message. "Counting method" is «روش شمارش», as in "How these are
counted".

**Leave alone.** Every figure and every run, the delivery list, and the other four tabs but for the legend on Satellite.

**Accepted when**

1. On the laptop's data "No eSIM-capable handset" has three points: 54,836,527 (10 October, older method), 55,259,286 (31 October,
   older) and 59,370,637 (31 October, new). No line joins the second and the third. In all seven classes the last point equals its
   card. If a later delivery has been planned since, it is one point more, and the last.
2. The note says 4.1 million on eSIM and 74 thousand on 2G/3G sunset.
3. With 10 October chosen, the line about the older method shows on these two tabs and on none of the other four.
4. Hiding a class hides both its lines, and the mark stays.
5. With runs of one method only, both tabs look as they do today, but for the legend's room.
6. `tools/design-audit/chart-words.js` finds no word over another on 2G/3G sunset, eSIM and Satellite, at the normal and the
   largest text size. Theme, language, typeface and text size redraw both charts.

**Tests**

| Test | The fault to put back |
|---|---|
| Database: two runs of one delivery by the older method, one by the newer, and one of another delivery give one point for each delivery and method, from the newest run | Today's `GROUP BY as_of_seq` |
| Database: a run keeps its method when its state changes. It is written with method 3, which the default would not give: with 2 the test passes while the fault is in | The second insert without the column |
| Page: no line holds points of two methods | One line for each class |
| Page: the note's size comes from the data, and one method shows no mark, ring, note or line | A fixed size |
| `chart-legend`: four long Persian names take two lines, and the first class stands first | The lines broken by ECharts |

**Documents.** `19-network-planning.md`: the end of "One delivery's state" says that this waits. `16-ui-design-system.md`,
"Charts": a series whose counting changed is two lines, and a legend has its own room. The glossary gets "counting method".

---

### W2. Corrections that need no new part

**Built 2026-12-19** ([#129](https://github.com/MahdiSiamaki/Quadrasense/pull/129)).

**Goal.** Eleven faults that today's pages can lose as they are. **From:** F5, F6 (first step), F7, F8, F9, F11, S1, S2, S3, S5,
S7.

**Needs** nothing. **Picture.** None: this brief is the specification.

**Build**

- **Figures that are hard to read (F5).**
  - Words on a composition bar (`design-system/CompositionBar.vue:52`) are black or white, whichever has more contrast with the
    bar under them. That is never less than 4.58:1. One function in `lib/chart-colors.ts` decides, again on each
    `useChartRevision`, and the shadow goes.
  - Figures that take a chart's colour (`design-system/VendorMovementChart.vue:157-166`,
    `features/devices/DeviceDetailPage.vue:311` and `:328`) take `--c-success-text` and `--c-danger-text`. The bars keep their
    colours.
  - Quiet text on a tinted row of the Audit log (`AuditLogPage.vue:205`, `:230`, `:234`, `:237`) takes `--c-text-secondary`.
- **A red message before anything is wrong (F6, first step).** In `features/monitoring/LogDownload.vue:43` the limit is quiet text
  and no alert. Only a download that was refused or failed is said in red, as an alert. W7 moves the limit into the Export panel.
- **Dates in several spellings (F7).** In English `plainDay`, `plainRange` and `axisDay` (`lib/format.ts:421-439`) write what
  `formatDate` and `formatDateRange` write: "Dec 9, 2026". Persian stays as it is, and so does the Gregorian date on a Persian
  hover. GSMA's allocation date (`DeviceDetailPage.vue:66`) comes as `29-Aug-2023` or `29-AUG-2023`: it is read into a date and
  shown by `DateText`. Text that is no such date is shown as it came.
- **"Import again" starts a full import on one click (F8).** `features/imports/ImportDetailPage.vue:80` asks first, in a dialog
  like the one that cancels an import:

  | | English | Persian |
  |---|---|---|
  | Title | Import this file again? | این فایل دوباره وارد شود؟ |
  | Always | The file is loaded again as a new import, and this one stays in the history. | فایل در قالب یک ورود جدید دوباره بارگذاری می‌شود و این ورود در تاریخچه می‌ماند. |
  | When an import of that day is in effect | The data of {date} is removed first, so that day is empty until the new import finishes. | ابتدا دادهٔ {date} حذف می‌شود و آن روز تا پایان ورود جدید خالی است. |
  | When the last one finished | The last one took {duration}. | ورود قبلی {duration} طول کشید. |
  | Buttons | Cancel, **Import again** | انصراف، **ورود دوباره** |

- **Persian text in the wrong order beside Latin words (F9).** One rule where the Persian messages are loaded (`i18n/index.ts`):
  the mark U+200F before a message that begins with a Latin word, and after a Latin word before "،", "؛" or ":", also in lists. In
  a plural message each choice (`|`) begins by itself. Text that leaves the page has no such mark: recovery codes, file names, the
  system report, copied text. The titles in `Card.vue` and `WidgetFrame.vue` take a second line before they are cut, or "۳۰ روز"
  and "۷ روز", which tell two rules apart, are lost.
- **Pages jump sideways when their scrollbar arrives (F11).** `scrollbar-gutter: stable` on `html`, in the base styles of
  `tokens.css`. A page shorter than the window then has an empty strip of 10 px at its right edge.
- **Permission overrides (S1).** In `features/admin/users/UserPermissionsPanel.vue` each row shows its three choices as a
  `SegmentedControl`: **From the role** (طبق نقش), **Grant** (اعطا), **Deny** (منع). Allowed or Blocked stays beside them. The
  sentence that explained the clicking goes, and its second half stays: "Use overrides for exceptions. If several people need the
  same set, make a role instead."
- **Where the focus starts (S2).** Request a campaign list starts in its text box. A dialog without a field starts on Cancel, the
  button that changes nothing. No dialog starts on its close button.
- **An empty band, and Cancel in two looks (S3).** `Modal.vue` draws no body when it has none, as in Reset two-step sign-in.
  Cancel is a `ghost` button in every dialog, also in `ConfirmDialog.vue`.
- **One `id` twice on every page (S5).** The mask in `BrandMark.vue` takes its name from `useId()`.
- **A badge wider than its card (S7).** "Held by feed defects" takes a second line.

**Leave alone.** Who may download, override or import. What an import does. Every Persian message as it is written in the file.

**Accepted when**

1. Every pair named under F5 measures at least 4.5:1, in both themes.
2. Operational logs, Performance analytics and the Audit log show no red text before a download was asked for.
3. No English page, chart or tooltip shows a date as `2026-12-09`. Identifiers, file names and the hover of a Persian date may.
4. "Import again" sends nothing until its dialog's main button is pressed.
5. `measure-page.js` finds no Persian text in the wrong order on the 44 pages of the audit.
6. From a long page to a short one and back, the sidebar and the content move 0 px, in both languages at 1440 and 1920 px.
7. One click sets an override to the wanted state, and saving sends the request it sends today.
8. Every dialog opens with the focus on its first field, or on Cancel. None has an empty band.
9. No `id` is there twice on any page. At the largest text size no badge on the Risk overview leaves its card, in Persian too.

**Tests**

| Test | The fault to put back |
|---|---|
| `accentContrast.spec.ts` covers every colour a composition bar can have, in both themes, and the pairs above | White on every bar |
| `monitoring.spec.ts`: more than 10,000 events, and no alert until a download fails | Today's condition |
| `dateText.spec.ts` covers axes and tooltips; a GSMA date in both spellings, and one that is no date | `axisDay` as it is |
| An import page test: the dialog, its sentences with and without an effective day, and nothing sent by Cancel or Escape | The direct call |
| `messages.spec.ts`: every Persian message that begins with a Latin word is marked, and the files we write are not | The rule taken away |
| `UserPermissionsPanel`: each choice gives the same draft and request as today's clicks | - |
| `Modal`: where the focus starts, with and without a field, and no body without content | The focus on the close button |

**Documents.** `16-ui-design-system.md`: "Dialogs" (focus, Cancel), "Figures and words" (dates on an axis), "Colour for words"
(words on a bar). `22-internationalization.md`: the rule of F9.

---

### W3. Persian sentences

**Built 2026-12-19** ([#130](https://github.com/MahdiSiamaki/Quadrasense/pull/130)).

**Goal.** A Persian page holds no English sentence of the product's own, and no sentence in either language is put together from
pieces. **From:** F3, F4.

**Needs** nothing. It comes before the pages that show these sentences are rebuilt. **Picture.** None.

**Read.** `22-internationalization.md`, the glossary, `i18n/service.ts` and `tests/unit/i18n/serviceSources.spec.ts`.

**Build: no English sentence**

- **A sentence the API writes when it is asked** gets a code and its values beside the text. The page writes the sentence from its
  messages. The text stays in the answer, because other readers use it.
- **A sentence that is stored** stays as it is stored. The page knows it by its pattern, as `i18n/service.ts` does today, and
  `serviceSources.spec.ts` keeps the two in step.
- **What is neither** is shown as it came. Nothing is hidden because it could not be translated.

| Where | What is English today |
|---|---|
| Users, Roles, Permission matrix | Names and descriptions of the built-in roles. A role somebody made keeps its name |
| Imports | "Active" and "Superseded", the messages of an import, the file log |
| Administrators' notices | The alerts |
| Device images | The evidence beside a proposed image |
| Any page | "An error occurred while processing your request." |
| Risk signals | The warning that the levels are from an earlier day (`ClickHouseRiskReader.cs:95-101`), and the heading "Device type" (`features/risk/RiskListView.vue:308`) |
| Network planning | The outcomes on Lifecycle, "IoT / M2M", and the values on Satellite |

**Build: no pieces**

- One whole message for each sentence, with a named place for each value. Where a place holds a date, a link or an identifier,
  `<I18nT>` puts it there.
- Counts use plural forms.
- `screens.*` comes first: about 160 messages stop in the middle of a sentence or begin with punctuation, such as
  `screens.planning.ofNumbers` beside a figure.
- A unit that stands alone after a figure ("bindings") is a whole message.

**Leave alone.** What each sentence means. GSMA's device types, maker and model names, and the words the glossary keeps in Latin
letters.

**Accepted when**

1. A pass over the 44 pages of the audit in Persian, with their dialogs and their loading, empty, refused and failed states, finds
   no English sentence of the product's own.
2. The test's list of pieces is empty, but for pieces of a text that a later package takes off its page. Each of those has that
   package's name beside it.
3. The English text of every page is the same before and after, but for sentences that are now correct.
4. Every field of every API answer is still there with the same value.

**Tests**

| Test | The fault to put back |
|---|---|
| `serviceSources.spec.ts` knows every sentence the server can write | A new sentence in the server, and none in the messages |
| A new test fails on a message that starts or ends as a piece, and on two messages side by side in one sentence of a template | One message split in two |
| Backend: the code and the values stand beside the text for each kind of sentence | - |

**Documents.** `22-internationalization.md`: codes beside text, whole messages. New words in the glossary.

---

### W4. Shared parts and tokens

**Built 2026-12-19** ([#131](https://github.com/MahdiSiamaki/Quadrasense/pull/131)).

**Goal.** The parts that every later package is made of exist, each with its tests, and Monitoring uses them. **From:** proposal
9, and the two help parts of proposal 5.

**Needs** W3, which changes messages these parts carry.

**Picture.** `view=parts` for every part in every state. `view=filters` for a table with rows that open. `view=help`, page
`context`, for the tip and the side panel.

**Build**

1. **Tokens:** those of section 5, and the utility `control`, which gives every field, list and search its height, edge and
   states.
2. **Parts:** every part that section 5 gives to W4, with hover, focus, pressed, disabled, loading and error where they apply.
3. **`DataTable`:** one padding, figures at the end, sorting by heading with `aria-sort`, rows that open (R34), a place for its
   heading and its foot, and the states loading, empty and failed (R43, R44). Headings in two lines, as `ColumnHeading` splits
   them, stay possible.
4. **Help:** `HelpTip`, `HelpPanel`, and the articles behind them. The first article is the one on Monitoring, which Operational
   logs uses. A good place is `features/help/articles/`, one English and one Persian file with the same ids, loaded when help
   first opens. The rule of F9 holds for them too. An article has its address from the start, `/help/<id>`, in today's frame of
   Help: **Open in the Help Center** and a tip in a dialog (R32) lead there. W10 gives it its page. The "i" on a `KpiCard` becomes
   a `HelpTip` and keeps the exact figure.
5. **Parts that change:** section 5 names them.
6. **Monitoring** uses the parts on its five pages. Its header, tabs, dates and filters stay as they are until W5, W6 and W7.
7. **The list of texts** (R25): a script in `tools/design-audit/` writes `docs/design/help-texts.md` from `en.json`, with each
   key, its words, its page and an empty mark. There were 665 of 12 words or more on 2026-12-13. The texts this package touches
   get their mark.
8. **Guards:** `sharedParts.spec.ts` counts the hand-written lists, fields, buttons, page names, tables, labels and banners of
   each file, and the same for `title=`. Today's counts are the baseline, and they only go down. `logicalDirection.spec.ts`
   already works this way.
9. **`reka-ui`** leaves `package.json` and the lock file, because nothing imports it.

**Leave alone.** What any page does. Pages outside Monitoring change only through the parts they already use: their buttons and
choices take the new heights, so some rows become 2 to 6 px taller.

**Accepted when**

1. Each part measures as its picture, in both languages and themes, at the three densities, at the normal and the largest text
   size.
2. The five pages of Monitoring hold no field, list, check box, table, label or banner written by hand, but for the choice of a
   period, which W6 replaces. They do what they did before.
3. Controls side by side have one height, and their edges have at least 3:1 on every surface they stand on.
4. A tip, the side panel and a table's rows can be opened, read and closed with the keyboard, and the focus comes back.
5. An open tip is wholly inside the window at 1280 x 720 px in both directions, and stands above an open dialog.
6. `sharedParts.spec.ts` fails when a list is written by hand on a page that has none.

**Tests.** One file for each part. Faults to put back: a control whose height comes from `--spacing`, inside a form at the
comfortable density; a label without its control; Escape that closes the dialog under an open tip; a row that opens when a link in
it is clicked; a tip that opens under a pointer alone.

**Documents.** `16-ui-design-system.md`: "Foundations" (`reka-ui`), "Controls", "Tables", and a new section on explanations (R23
to R26). `resources.md`: `reka-ui`.

---

### W5. Header, tabs and New models

**Built 2026-12-19** ([#132](https://github.com/MahdiSiamaki/Quadrasense/pull/132)).

**Goal.** Every page says once, in one line, where one is, and its parts are links. **From:** proposals 1, 2 and 6 in version A;
S4; and the row "Scroll position across pages" of `docs/backlog.md`.

**Needs** W4.

**Picture.** `view=header`: `events`, `risk`, `device`, `status` (a running upload and missing days), `own` and `edit` (a
dashboard). `view=devices`. `view=help`, page `context`, for Network planning.

**Read.** ADR-034. R1 to R12. The table of headers in section 6.

**Build**

1. **`PageHeader`** replaces `features/shell/AppTopBar.vue` and the header each page writes for itself. What must be true: one
   header element across the full width, on every signed-in page, also beside the side menu of Settings and Help. A good way: an
   empty element at the top of `<main>` in `App.vue`, into which each page's `PageHeader` is sent with `<Teleport defer>`. Another
   way is as good if the criteria hold. The content under it keeps `max-w-[1600px] px-5`, with 20 px above and 32 px below.
2. **Its ground is a layer of its own** behind its content: 90% of `--c-surface` with a blur, and a line under it. A blur on the
   header itself would hold every fixed panel opened from it inside the header.
3. **Below 1024 px** it holds the menu button and the mark, as the bar does now. Nothing else is designed for that size.
4. **The sidebar's first row** (the mark) is 56 px high when the sidebar stands beside the page, so its line meets the header's.
5. **The date of the data** comes from `useFreshness`, as in the bar now. New whole messages, with and without missing days, and
   for data older than 45 days.
6. **The description under a page's name** goes into the tip beside the name, in one or two sentences. What R23 keeps on the page
   stays there: on Risk signals, "Observed, not proven…" is a notice under the header of the Overview. On a dashboard the tip
   holds the description its owner wrote, and the definition of a binding only where a card of that dashboard counts bindings.
7. **Actions that do not fit** move into **⋯** at their end, last ones first, measured and not guessed by the window's width.
8. **`Tabs`** (R10 to R12), on Risk signals, Network planning, Devices, Monitoring and Explorer's advanced mode. The result in
   Explorer's simple mode uses its `local` form: buttons with the keyboard of a tab list, and panels that keep their state.
   - Risk signals: `?tab=overview`, `imei`, `sim`, `number`, `rules`. "Open list" on a card of the Overview adds the rule:
     `?tab=imei&rule=…`.
   - Network planning: today's values of `?tab=`.
   - Explorer: `?mode=advanced&part=build`, `templates`, `saved`.
   - An unknown value opens the first tab. Choosing a tab keeps the filters that the next tab also has.
9. **New models** is a tab of Devices. Both addresses stay. Its number is the list's own total for its default period, asked for
   when the page is idle, and left out while it is unknown or zero. Its breadcrumb and its back link go.
10. **What repeats goes:** the name of the open tab above its content on Monitoring (`AnalysisPage.vue:36`, `EventsPage.vue:78`,
    `SnapshotPanel.vue:16`), the chip with the date of the data in Explorer's advanced mode, the second name on Campaign lists.
    The three chips of Risk signals go: the date is in the header, "as of" is said by the notice when it is another day, and the
    version of the rules moves to the page's last line. The title of the side menu in Settings and Help is no longer a heading of
    the page. Risk lists go from `h1` to `h2`.
11. **Facts under a name stay on the page:** a file's source, day, size and sender; a person's username, title, e-mail and kind of
    account; a model's maker, type, system and TAC.
12. **Scroll position** (R8). The router's `scrollBehavior` waits for the rows before it returns to a place, for one second at
    most. A change of the query alone does not scroll, unless it is the tab. `HelpLayout.vue` no longer scrolls by itself.
13. **Offsets** (R7): `SplitView.vue:28`, `DeviceImageReviewPage.vue:372` and `:423`, `ApiReference.vue:207`,
    `ImportCenterPage.vue:259`, the side menus of Settings and Help. `scroll-padding-top` on `html` is the header's height and 16
    px more.
14. **Links that end a sentence** on Devices, New models and the pages whose header changes the link (R29).
15. **Words that name the bar:** Help says "The top bar says data through …" (`ReadingNumbersGuide.vue:62`).

**Leave alone.** Addresses, names and order in the sidebar, permissions, a dashboard's functions, the title of the browser's tab.

**Accepted when**

1. The first block, a notice included, starts at most 80 px down on a page without tabs and 120 px with them. Today it is between
   112 and 563.
2. The page's name is written once above the content, there is one `h1`, and no heading level is skipped.
3. A device opened from page 3 of a filtered list: **Devices** in the header shows page 3 again, with the same filters and scroll
   position. So does Back.
4. Every old link and bookmark opens the same page.
5. With the keyboard, nothing that receives the focus is hidden under the header (WCAG 2.2, 2.4.11).
6. A name of 60 characters is cut at its own end in both languages, and no action leaves the window at 1280 px and the largest
   text size.
7. Each tab opens in a new browser tab, survives a reload, and can be sent as a link. Back from the third tab shows the second. A
   person without a permission never sees its tab.
8. New models is one click from Devices, and both tabs keep their own filters.

**Tests**

| Test | The fault to put back |
|---|---|
| `PageHeader.spec.ts`: the name once, a parent only where there is one, a running upload, missing days in words, actions moved into ⋯ | Missing days as a colour |
| `pageTitles.spec.ts`: no `<h1>` outside `PageHeader` but for the two places of R3 | An `h1` on a page |
| `Tabs.spec.ts`: `aria-current`, a muted tab that opens, the local form's keys in both directions | A tab that is switched off |
| Router: criterion 3; Back through tabs on Risk signals and Network planning; filters that do not scroll | Today's `replace` on Network planning |
| No `tabs` property is left on `SegmentedControl` | - |
| Devices and New models: the tabs and the number | The number 0 |

**Documents.** `16-ui-design-system.md`: "Page frame", "Section menus", "SplitView", "Stacking", and the sentence that a heading's
name is never cut. `docs/backlog.md`: the row on scroll position goes. ADR-036, which replaces the slim bar of ADR-034, is Claude
Code's.

---

### W6. Dates and periods

**Built 2026-12-19** ([#133](https://github.com/MahdiSiamaki/Quadrasense/pull/133)).

**Goal.** One way to choose a day and one to choose a period, in both calendars. **From:** proposal 4 in version A. English weeks
start on **Monday**, as the weekly figures do; Persian weeks on Saturday.

**Needs** W4. **Picture.** `view=dates`. **Read.** ADR-033, Decisions 6 and 8; `lib/jalali.ts`; `DateField.vue` and its test.

**Build**

1. **`lib/calendars.ts`** holds everything in which the two calendars differ: months and their lengths, leap years, digits, the
   first day of the week, names, reading direction. Everywhere else the product keeps Gregorian ISO dates, so the API and the
   addresses do not change.
2. **`DatePanel`**, the grid of days. The month and the year open from its heading, inside the panel, and no list covers the days.
   Days outside the limits cannot be chosen, and say why.
3. **`DateInput`**, for one day: a field to type in, in the page's calendar and digits, and a button of 24 px that opens the
   panel. It names the mistake: not a date, or past the newest day there is. It keeps the contract of `DateField`:
   - The value is `2026-10-06` or nothing. While someone types, the page hears only whole dates. Leaving the field settles it.
   - Latin digits and a pasted Gregorian date are read.
   - What is no date counts as none. That, or a day outside the limits, keeps its form from being sent and is said under the
     field.
   - The panel works in a dialog, follows its field, and closes when the field leaves the window.
4. **`PeriodField`**, for a period: one button that always shows the chosen period in words. It opens the ready periods, two
   months side by side and, where a page needs them, times.
   - A ready period acts at once. A custom one acts on **Apply**. The two are never both marked.
   - A ready period shows the days and times it means now.
   - Words are not repeated: "Dec 1 – 13, 2026", «۱۰ تا ۲۲ آذر ۱۴۰۵» (`Intl.DateTimeFormat.formatRange`).
   - Times are 24-hour, in the page's digits.
5. **Keyboard.** The panel takes the focus, on the chosen ready period or the chosen day. Up and Down go along the ready periods.
   Among the days the arrows follow the eye, so left is the next day in Persian. Page Up and Page Down move a month, with Shift a
   year. Home and End go to the ends of the week. The cursor stops at the first and last day that may be chosen. Enter chooses.
   Escape closes and returns to the field.
6. **Screen reader.** A grid with the full date of each day in the page's language, and the month read out when it changes.
7. **Where.** `DateInput` stands in the 18 places of `DateField`. `PeriodField` takes the place of `PeriodPicker` on Operational
   logs and Performance analytics, of `LogDates` on the Audit log, and of the ready periods and dates on New models, whose periods
   count back from the last day in the data (R22). Every ready period a page has today stays. They stand where the old ones stood
   until W7 lays out the bars.
8. `DateField`, `JalaliCalendar`, `PeriodPicker` and `LogDates` are deleted.

**Leave alone.** What each page asks the API for. "Current API run only" keeps its check box.

**Accepted when**

1. Both calendars pass one list of tests: every month of 1400 to 1410 and of 2021 to 2031, both kinds of leap year, the first and
   last day of each month, and a round trip between the calendars for every day.
2. The whole picker works without a mouse in both languages, and the focus returns to its button.
3. The chosen period is the same moment in both languages, also across a change of clock.
4. The panel opens wholly inside the window at 1280 x 720 px, in both directions, also from a dialog.
5. Every form with a date refuses and accepts the same days as before.

**Tests.** `calendars.spec.ts` for criterion 1, `DatePanel.spec.ts` for the keys in both directions, `PeriodField.spec.ts` for
periods and limits. The cases of `DateField.spec.ts` go on against `DateInput`. Faults to put back: a leap year of the wrong kind,
arrows that follow the calendar and not the eye, a day past the limit that can be chosen, an English week that starts on Sunday.

**Documents.** `16-ui-design-system.md`, "Figures and words" (`DateField`). `22-internationalization.md`. The amendment to
ADR-033, Decision 8, is Claude Code's.

---

### W7. Filters

**Built 2026-12-19** ([#134](https://github.com/MahdiSiamaki/Quadrasense/pull/134)).

**Goal.** Filters look and act the same on every page, and a shared link shows the same rows. **From:** proposal 3 in version A,
S6, and the last step of F6.

**Needs** W5 and W6.

**Picture.** `view=filters`, with `page=more` and the states loading, empty and error. `view=list` for the bar of the risk lists.
`view=help`, page `context`, for Network planning. `view=dashboard` for the view line.

**Read.** R13 to R22. The table of filters in section 6.

**Build**

1. **`FilterBar`:** the fields, **More filters** with its number, the chips, **Clear all**. One composable reads the filters from
   the address and writes them there, for every page. Its names are those of the API's parameters. A value the page does not know
   is left out.
2. **Measure first.** The slowest query of each page's filters, on the real stack. Where it takes more than a second, free text
   waits for Enter too.
3. **Operational logs**, as drawn. The count, errors, slow and P95 stand in the table's heading. Sources show as routes:
   `/api/v1/imports/{id}`, without the constraint the server writes into it. The filter still sends the source as the server knows
   it, and an opened row shows it as "Route as registered". The state of the recorder is the last line of the table. When it is
   trying again or has lost events, that is a `Notice` above the table.
4. **The Export panel** (R30) on the three pages of Monitoring that have one: the format, how many rows, and above 10,000 the
   sentence that asks to narrow, with both buttons switched off. The server's limit stays.
5. **Audit log:** **Apply** goes. A click on a value in a row still filters by it. The banner on the integrity of the trail stays
   above the filters. The rows on the page and the download use the same filters.
6. **Network planning:** **Apply** goes. Vendor offers the names of the catalogue (`GET /api/v1/devices/facets`) and Model those
   of the device search, in the browser's own suggestions (`<datalist>`), to people who may open Devices. Without that permission
   both stay free text. The API compares whole names, as today. The line about an older delivery (W1b) becomes a `Notice` between
   the filters and the figures.
7. **Risk lists:** the threshold acts on Enter or when its field is left. Its limits stand beside it: "Counts under 6 are not
   stored" when a person asks for less. "Back to 283" returns to the configured value. The order of the rows and what is recorded
   of a request do not change.
8. **Devices, New models, Users, Device images, System inventory, Performance analytics:** by the table. On Devices the search
   goes on finding numbers, SIMs and IMEIs, with its audit record, and never falls back to a text search.
9. **Import Center:** the file filter gets its label (S6), and the history's filters come into the address.
10. **The dashboards' view line:** `ViewBar` replaces `LensBar`, with the same options, the same conditions and the same address.
    "Unknown devices" is a check box. The dashboard's own filters have no remove button. A choice that is slow keeps its note.
11. **Monitoring** is compared with its pictures at the end, because only now does it have all its parts.

**Leave alone.** The API's parameters and limits. Default values. What is recorded in the audit trail. Who may export.

**Accepted when**

1. On every page with filters a label stands 6 px above its control, and all controls on a row have one height.
2. Every control has a visible label, or the name R21 asks for. Placeholders only give examples or say "Any".
3. A reload and a shared link show the same rows. No address holds a number, a name, a person or an IP address.
4. Typing quickly ends with the rows of the last text, also when answers arrive in the wrong order.
5. An export holds every matching row, with today's limit, and the rows are those on the page.
6. The new count is read out once for each change, and the rows before it stay until it arrives.
7. With the keyboard alone a person can set, remove and clear every filter.
8. Operational logs is like its pictures in all four states.

**Tests**

| Test | The fault to put back |
|---|---|
| `FilterBar.spec.ts`: the number on More filters, the chips, clearing, nothing for what always has a value | - |
| A race: two answers in the wrong order | No cancelling |
| Addresses: each page's filters there and back; the fields of R16 never | The Devices search in the address |
| A wrong threshold and a wrong IP address send nothing | Sending while typing |
| Each page: the same parameters reach the API as before | - |
| Export waits while rows are older than the filters | The draft's filters |

**Documents.** `16-ui-design-system.md`: a section on filters. `17-dashboard-builder.md`: `ViewBar`.

---

### W8. Dashboards

**Built 2026-12-19** ([#135](https://github.com/MahdiSiamaki/Quadrasense/pull/135)).

**Goal.** Cards of one row end together, no card scrolls inside itself, and nothing jumps while a dashboard loads. **From:**
proposal 7 in version A.

**Needs** W5 (the header with the dashboard's actions) and W7 (the view line).

**Picture.** `view=dashboard`, in all four states.

**Read.** ADR-016, ADR-017, `17-dashboard-builder.md`, `features/dashboard/composables/layout.ts`, `DashboardGrid.vue`.

**Build**

1. **Every widget type says how it grows**, in its definition (`types/widget.ts:144`), in place of `height`:

   | Grows as | What it needs at least | When its row is taller | Types |
   |---|---|---|---|
   | Chart | 240 px of plot | The plot fills the card | `change.daily`, `change.simHandset`, `change.vendorMovement`, `device.modelArrivals`, `population.trend`, `quality.feedTrend`, `risk.distribution`, `risk.simChangeEvidence` (shown as a table, it is a list) |
   | List | Its heading, five rows and its foot | It shows as many whole rows as fit, then **Show all (n)**, which opens the rest in place | `device.top`, `device.distribution`, `device.newModels`, `ops.recentImports`, `ops.blockages`, `quality.flaggedDays`, `quality.signals`, `risk.status`, `risk.overview`, `risk.deviceTypes`, `risk.evidenceQuality`, `risk.list`, `tools.explorerAggregate` |
   | Figures | All of its content | The content stays at the top | `change.periodComparison`, `device.classMix`, `device.capabilities`, `ops.freshness`, `ops.importStatus`, `ops.workerHealth`, `ops.tacVersion`, `metric.kpi`, `metric.kpiSummary`, `quality.enrichment`, `tools.quickLookup`, `tools.modelNetworkAge` |

2. **The height of a row.** A row is what stands between two level lines that cut no card. A card is at least as tall as it needs
   and as it was saved. The saved height does not count for the 11 types that take the height of their content today, as it does
   not count now. Cards under a card that grew move down, and the last card in each column ends with the row. `rowHeights` does a
   part of this today.
3. **Saved dashboards** open with every card in the same place and at the same width. Nothing stored is rewritten. A save stores
   what a person changed, as today. After a resize the row ends together again.
4. **No card scrolls inside**, up or sideways. A table that does not fit shows fewer columns, and the card's menu leads to the
   page that has them all.
5. **Loading** keeps each card's last height in this browser, by dashboard, card and width. Without one it uses the usual height
   of its type.
6. **One warning.** When two or more cards would carry the same warning (`widgets/risk/RiskNotice.vue` stands in seven), it stands
   once under the header and the cards leave it out. A card that is alone with it, and a card exported by itself, keep it.
7. **The card** as drawn: a heading of at least 44 px with the title in two lines at most, its help, the rule's window as dates
   (R28), its menu of 28 px; a foot of 40 px. A card that fails says: "This card could not be loaded. The rest of the dashboard is
   not affected."
8. **The templates.** Security & Risk starts with the overview and becomes version 2:

   | Card | Place (x, y, width, height) |
   |---|---|
   | Overview | 0, 0, 12, 8 |
   | Readiness (`risk.status`) | 0, 8, 6, 7 |
   | Evidence quality | 6, 8, 6, 7 |
   | Evidence of SIM changes | 0, 15, 12, 9 |
   | Distribution | 0, 24, 6, 9 |
   | Device types | 6, 24, 6, 9 |
   | The two lists it has today | 0, 33, 6, 10 and 6, 33, 6, 10 |

   Where another template puts figures beside a card that is more than 48 px taller, the cards change places until each stands
   beside one of its size. It keeps its cards and gets a new version. A copy somebody made of an older version stays as it is.
9. **Exports.** A PNG and a print hold the rows the card shows, and say how many more there are. The CSV holds every row. The
   definition of a binding is printed only where a card counts bindings (`ReportView.vue:96`).
10. **Articles:** dashboards, and what a binding is.

**Leave alone.** The builder: adding, moving, resizing, undo, redo, conflicts, sharing, importing. What each widget counts, and
its options.

**Accepted when**

1. On the main dashboard and the four templates no hole is taller than 48 px, inside a card or under it, and no card scrolls
   inside itself. Today there are holes of 840 and 310 px, and 12 boxes that scroll.
2. The layout shift while loading is under 0.1 on every dashboard. Today it is 0.26 on the four templates.
3. A dashboard saved before the change opens with every card in the same place and at the same width, and what is stored of it has
   not changed.
4. PNG, print and CSV hold the same data as before, and a short list says how many rows it left out.
5. Edit mode works as before, with a card that grows when Edit starts and stays in its place.

**Tests**

| Test | The fault to put back |
|---|---|
| `layout.spec.ts`: rows that end together, with cards of every kind, columns of different lengths, a card over the full width | Rows found by their top alone |
| `layout.spec.ts`: saved layouts of every widget type open and save unchanged | - |
| Every type in the registry says how it grows | A type without it |
| `WidgetHost`: whole rows only, "Show all (n)", and the number in an export | A cut row |
| One warning for two cards, and the card's own when it is alone or exported | A warning in each card |
| Real exports: a PNG and a printed PDF of each template, looked at | - |

**Documents.** `17-dashboard-builder.md`. `16-ui-design-system.md`: rule 2 under "Side-by-side panels", which says that a long
list beside a chart scrolls inside. `docs/backlog.md`: look again at "A long table cut in a PNG export". The amendment to ADR-016
is Claude Code's.

---

### W9. Risk lists and the Imports table

**Built 2026-12-19** ([#136](https://github.com/MahdiSiamaki/Quadrasense/pull/136)).

**Goal.** A risk list and the list of imports fit their page, and a row's details are one click away. **From:** proposal 8 in
version A.

**Needs** W7, which gives the lists their filters, and `DataTable` from W4.

**Picture.** `view=list`, in all four states.

**Read.** ADR-014. `features/risk/RiskListView.vue`. `backend/src/Sqm.Api/Endpoints/RiskEndpoints.cs`.
`backend/src/Sqm.Infrastructure/ClickHouse/ClickHouseRiskReader.cs`.

**Build**

1. **The columns** stand after the arrow. The rule's own measure comes first among the figures, and the list is sorted by it.

   | List | Columns |
   |---|---|
   | Shared IMEIs, in 30 days | Level, IMEI, Device (its type under it), SIMs added, Numbers added, Most in one day, Days with adds ("29 of 30") |
   | Shared IMEIs, all time | Level, IMEI, Device, SIMs ever, Numbers ever, Not yet removed, Only in the first dump |
   | SIMs on many IMEIs | Level, SIM, the rule's count of IMEIs, TACs in 20 days, Most IMEIs in one day (its date under it), Days with adds |
   | SIM changes | Level, Number, Days with a SIM change, Before screens, Last SIM change |

   "Show: data quality" keeps its own first column and its sentence, and gets a column for the count before screens, because the
   list is sorted by it. While the card of an identifier stands beside the list, the last two columns go into the opened row.
2. **An opened row** holds why it is listed (the reasons, in sentences), every other measure, and two actions: **Open its
   history** and **Copy the IMEI** (or the SIM, or the number). A row with a masked identifier opens too, without the actions.
3. **The table's heading:** how many there are, the rule's window as dates, what the flagged days do to the level ("30 of 30 days
   flagged: Anomaly at most") with its help, **Show the analysis**, **Export**.
4. **The analysis** (the distribution, the device types, and for numbers the changes by day) is closed until it is asked for. This
   browser remembers the choice. A click on a device type still filters the list.
5. **The table's foot:** the pages, 50, 100 or 500 rows, "the first 10,000 can be reached" where there are more, "Observed, not
   proven." and the version of the rules.
6. **The API.** The answer for a page of a list gets what the server already reads and does not send: `maxSimsOneDay30`,
   `maxDay30` and `addDays30` for IMEIs, `addDays30` for SIMs. It also gets the IMEI's device type, read in the statement that
   reads its maker and model (`CompleteImeisAsync`). The CSV, the route of one identifier and the integration API share those
   columns in the code (`RiskEndpoints.Columns`) and **keep what they have today**.
7. **The Imports table:** File, Day, Status, Imported (under it the quarantined rows in warning text, when there are any), Took,
   Finished. Opened: rows in the file, quarantined rows, source, size, revision, attempt, when it was uploaded, and a link to the
   import.
8. **Articles:** risk signals, evidence levels, thresholds.

**Leave alone.** The rules, the levels, the thresholds and their order. What is recorded of a request. The Rules tab. The limits
of 500 rows to a page and 10,000 in reach.

**Accepted when**

1. No risk list and no list of imports scrolls sideways at 1280, 1440 or 1920 px, in either language. Today four columns are
   hidden in English and six in Persian.
2. A closed row is at most 48 px high. Today the median is 116.
3. At 1440 x 900 px at least six whole rows are on the first screen. Today there are two.
4. Every figure that was on the page can still be read there. The exported file is the same, byte for byte, for the same list. So
   are the answers for one identifier and of the integration API.
5. Rows open with the keyboard, several at once, and the button says which row it opens.

**Tests**

| Test | The fault to put back |
|---|---|
| `RiskTable.spec.ts`: the columns of each list and of both views, opening by keyboard and by click, several open | A link in a row that also opens it |
| `RiskEndpointTests`: the new fields on a page of a list, and the headings of the CSV as they are today | The new fields in `RiskEndpoints.Columns` |
| `IntegrationApiTests`: the risk facts of one identifier as today | The same |
| `ImportHistoryTable.spec.ts`: the columns, and the opened row | - |

**Documents.** `16-ui-design-system.md`, "Tables" (rows that open in place of columns that hide). The API's description of the
list. ADR-014 says nothing of the page's columns and stays.

---

### W9b. Every page and dialog that is left

**Built 2026-12-19** ([#137](https://github.com/MahdiSiamaki/Quadrasense/pull/137)).

**Goal.** No page writes a part by hand that the product has. **From:** proposal 9, "Accepted when", for the pages no other
package rebuilds.

**Needs** W8 and W9. **Picture.** `view=parts`.

**Build**

1. **The pages:** Explorer with its condition editor, plan summary and saved queries; Data quality; a device's page; Profile; the
   Settings pages; the API reference; the fields of the pages before sign-in, inside their own frame and colours.
2. **The dialogs:** all that `Modal` opens, with `Field`, `Select`, `Checkbox` and the rules of R42.
3. **Links that end a sentence** (R29), and notes that show only under a pointer (R26), wherever they are left.
4. **What stays by hand** is named in `sharedParts.spec.ts` with its reason: the captcha and its keyboard, the permission matrix,
   the timeline, and whatever else is one of its kind.

**Leave alone.** What each page does. The order of its blocks. The sign-in pages' frame, colours and captcha (ADR-026).

**Accepted when** the baseline of `sharedParts.spec.ts` holds only the named exceptions, `title=` is used only as R26 says, every
form sends what it sent before, and no control on any page differs in height from its neighbours.

**Tests.** The pages' own tests go on. Fault to put back: a list written by hand.

**Documents.** `inventory.md`: counted again with `tools/design-audit/inventory.py`.

---

### W10. Help Center

**Built 2026-12-20** ([#138](https://github.com/MahdiSiamaki/Quadrasense/pull/138)).

**Goal.** Method, definitions and how to use a page are one click away in every place, and no longer stand between a person and
the work. **From:** proposal 5 in version A.

**Needs** W9b: every page has its final words and places for help.

**Picture.** `view=help`, pages `center` and `context`. Nine example articles are in `prototypes/src/articles.ts`.

**Read.** R23 to R27. The glossary. Today's guides in `features/help/`. `docs/design/help-texts.md`.

**Build**

1. **The start**, at `/help`, which leads to a guide today: the search, the twelve topics, what is easily misread, and the word
   list.
2. **Twelve topics:** reading the counts, dashboards, devices, Explorer, Network planning, Risk signals, the Import Center, Data
   quality, Monitoring, the integration API, your account, administration.
3. **A topic has the same five parts**, each with its own anchor: what it shows, how to use it, how it is worked out, its limits,
   what is easily misread. A smaller article, such as "Thresholds", belongs to a topic and has the parts it needs.
4. **Today's three guides** (importing files, reading the numbers, connecting a system) become articles and keep their words and
   addresses. The API reference, the fourth page of Help, stays a page of its own inside it.
5. **The search** works in both languages. It treats as the same: Persian and Arabic letters, Persian, Arabic and Latin digits, a
   half-space, a space and nothing, and capital and small letters.
6. **The word list** follows the glossary: each term with one sentence in the page's language, and the other language's word
   beside it.
7. **The texts.** Every mark of `help-texts.md` is carried out, and every text that moves leaves its page in this package. The
   list is then complete.
8. **Open to everyone signed in**, as today. The link from an article to its page shows only to people who may open that page.

**Leave alone.** What R23 keeps on the page. What the articles say about counting and risk must be what the product does (ADR-014,
ADR-020, the counting rules in `CLAUDE.md`): where an article and the code disagree, the code is right, and the report says so.

**Accepted when**

1. Every module in the sidebar has a topic with all five parts, in both languages.
2. Every **?** leads to an article that exists. Every article can be found by the search and from its module.
3. No text marked *stays* is behind a click, and no text is without a mark.
4. A person who uses only the keyboard can read everything that a person with a mouse can.
5. The Persian search finds "آستانه" with and without half-spaces, and written with Arabic letters.
6. Every old address under `/help` opens what it opened.

**Tests.** `articles.spec.ts`: both languages, all parts, every reference, every module. The search, with criterion 5. Faults to
put back: a topic without one part in Persian; a **?** whose article is gone; a search that does not know half-spaces.

**Documents.** `16-ui-design-system.md`, the section on explanations. `README.md`, where it names the guides.

---

### W11. The audit again

**Built 2026-12-20** ([#138](https://github.com/MahdiSiamaki/Quadrasense/pull/138)): the results are in [the audit](audit.md#the-audit-again-w11).

**Claude Code's.** The scripts of the first audit run again on the same pages, widths, languages and themes. The new figures stand
beside the old ones in `audit.md`. What was not reached is a new row in `docs/backlog.md`, or a proposal if a person would notice
it.

---

## 8. Settled conflicts

Each proposal was drawn and approved by itself. Where two of them disagreed, or one disagreed with the product, this is the
answer. The pictures already follow it.

| Where they disagreed | The answer | Rule or package |
|---|---|---|
| Some pictures had 16 px between blocks, the product has 20 | 20 px, and 12 px inside groups of small tiles | R6 |
| One picture of the header ended at the page's content, another crossed the window | The full width beside the sidebar, its content as wide as the page's | R1, W5 |
| The header replaces the bar, but the bar also held the menu button, the mark and running uploads | The header holds them | R2, W5 |
| A page with tabs had two names: the module's and the tab's | The header names the page, the tab names the part | R3 |
| "A heading's name is never cut" against a header of one line | Cut at its own end, and readable in full on the page or in the switcher | R3, W5 |
| The date of the data: on every page, in every page's own chip, or in the header | In the header of the pages that count data, with missing days in words | R5 |
| Notices stood above the filters, under them, or inside cards | One order under the header | R6 |
| "Back returns to your place" against a router that never scrolls | A scroll rule for the whole product, which takes over the row in the backlog | R8, W5 |
| Tabs with an address against identifiers that may never be in one | Explorer's simple result has buttons that look like tabs | R10 |
| Today a tab without data is switched off, and a switched-off control explains itself only to a mouse | It opens and says why it is empty | R11 |
| "Filters act at once" against lookups that are recorded, and queries that are slow | Four ways to act, by the kind of filter | R13 |
| "The address holds the filters" against personal data in an address | What people type names, numbers or addresses into stays out | R16 |
| Filters that replace a step of Back against a dashboard, where a click on a card adds one | Both stay: the dashboard's two cases add a step | R17 |
| Order and rows to a page stood among the filters, in the heading, or at the foot | The order in the heading, the rows to a page at the foot | R19 |
| Chips for every filter against filters that cannot be off | No chip for what always has a value | R20 |
| "Last 30 days" meant from now, and from the last day in the data | Each says which | R22 |
| Two marks for help, "i" on figures and "?" on pages | One, the ? | R24, W4 |
| Help opens from packages that come before the Help Center | The first article comes with W4, others with the pages that need them, the rest with W10. **Read more** shows only where its article exists | R24, W4, W8, W9, W10 |
| "The owner reads the list of texts before anything is deleted" against no more separate approvals | The list is in the repository with its marks, and Claude Code reviews it | R25 |
| Estimated figures were marked with "~" in one picture and with a word in others | The word, in both languages | R27 |
| A panel over the page against a panel that keeps Tab inside | Three kinds of panel | R30 |
| A side panel of help behind an open dialog | From a dialog the article opens in a new browser tab | R32 |
| Two ways to open a row, with two arrows on two grounds | One | R34 |
| Cards of one row share the height of their headings, against cards that people place themselves | Only in grids made of one part | R35 |
| Heights from `--control-h`, against a density that changes `--spacing` in forms | Heights never come from `--spacing` | R38 |
| Loading as bars that pulse, or that shimmer | They pulse | R43 |
| Shared parts first, "and Monitoring uses them all", but four of its parts belong to later proposals | Monitoring is compared with its pictures at the end of W7 | W4, W7 |
| The trend (F10) is built before the page around it changes | It is built in today's page, and its line about an older delivery becomes a `Notice` in W7 | W1b, W7 |
| An export promised "the newest 10,000", and the server refuses more than 10,000 | The panel asks to narrow, and its buttons are off | W7 |
| The risk list draws measures that the API does not send, and the export must not change | They are added to the page's list only | W9 |
| Columns drawn for one risk list, and four kinds of list | Each kind has its columns | W9 |
| Masked rows cannot be opened today, and the other measures are in the opened row | They open, without the two actions | W9 |
| Security & Risk drawn with lists that its template does not have | It keeps its own two lists | W8 |
| A saved height is the least height, and 11 types ignore theirs | They go on ignoring it | W8 |
| Pages that no proposal names | A package of their own before the Help Center | W9b |
| "One loading shimmer" in `resources.md` | Corrected: no shimmer, and no part of `reka-ui` | R43, W4 |

---

## 9. Risks

| Risk | What keeps it small |
|---|---|
| A shared part changes many pages at once | One package at a time, the sizes measured before and after, the guard tests |
| People look for the bar above the page, or for **Apply** | A release changes every page together, and each release says what moved |
| A figure changes by accident while its page is rebuilt | The same figures compared before and after on the real data, and the pages' tests with the same parameters to the API |
| Filters that act at once ask the databases more often | 300 ms, cancelling, Enter for what is slow or recorded, and each page's slowest query measured first |
| A personal dashboard looks different | Places and widths stay, nothing stored is rewritten, and saved layouts of every type are a test |
| Text that mattered is gone from a page | The list of texts with a mark for each, and what always stays (R23) |
| Persian is checked last | Every criterion is measured in both languages in its own package |
| Two agents work on one file | One package at a time, each from the reviewed `main` |
| A package has to be taken back | Each is one pull request that can be reverted. None rewrites what people saved. Only W1b changes a database, by one column that older code ignores |
