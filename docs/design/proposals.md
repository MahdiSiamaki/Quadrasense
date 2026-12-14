# Proposals and specifications

> **PROPOSED. Nothing here may be built until its row in the table says Approved.** Approving one proposal approves that
> proposal and nothing else. The owner decides; Claude Code records the decision here and in the register in
> [`21-design-governance.md`](../architecture/21-design-governance.md).

The evidence is in [`audit.md`](audit.md), by the issue numbers used below. The working pictures are in
[`prototypes/`](prototypes/): today's page and each version, in both languages and themes. The order of work and the handoff
to Codex are in [`roadmap.md`](roadmap.md).

| # | Proposal | Versions | Recommended | Decision |
|---|---|---|---|---|
| 1 | One page header | A one header, B one line, C keep the bar | A | Waiting |
| 2 | One kind of tab | A | A | Waiting |
| 3 | Filters and fields | A | A | Waiting |
| 4 | One date and period picker | A | A | Waiting. Also: do English weeks start on Monday or Sunday? |
| 5 | Explanations on request, and a Help Center | A | A | Waiting |
| 6 | A place for New models | A tab, B button, C sidebar line | A | Waiting |
| 7 | Dashboards without holes | A rows end together, B cards move up, C one card to a row | A | Waiting |
| 8 | Risk lists that fit | A a row opens, B a panel beside the list | A | Waiting |
| 9 | Shared parts | A | A | Waiting |
| 10 | Faults to correct | - | Correct them | **F1 and F2: Built**, approved 2026-12-14. F3 to F9, F11 and F12: Waiting |
| F10 | The eSIM trend's false rise | A counted both ways, B a gap, C the new method only | A | Waiting. Any version includes F12 |
| 11 | Smaller corrections | - | Make them | Waiting |

**For every proposal.** It works in English and Persian, light and dark, at 1280, 1440 and 1920 px, at the largest text size, by
keyboard and with reduced motion. Values below are the prototypes' values. Where this page and the approved prototype disagree, ask.

---

## 1. One page header

**Issues:** H2, M1, M15, L1. **Prototype:** `view=header`. **Changes an approved decision:** the slim bar of ADR-034.

**Specification**

- A new `design-system/PageHeader.vue` replaces `AppTopBar.vue` and the header each page writes for itself. One line of
  56 px: parent page, name, help, badge; at the far end the date of the data and the page's actions. Tabs stand on a second
  line of 40 px. It stays in view while the page scrolls.
- **The parent page** is written only where there is one: Device (Devices), Import (Imports), User (Users), Role and
  Permission matrix (Roles). It is a link with an arrow after it, inside `<nav aria-label="Breadcrumb">`. It returns to the
  list as the person left it: filters, order, page and scroll position. From a shared link it opens the plain list.
- **The name** is written once, in the page's only `h1`. The description under it moves to help (proposal 5).
- **The date of the data** shows on pages that count data: Dashboard, Devices, New models, Device, Explorer, Network
  planning, Risk signals, Data quality. When days are missing or the data is late, words say so beside the date. Today a dot
  changes colour and the words wait for a mouse pointer.
- **Running uploads** show in the header of every page, as they do in the bar now.
- **Below 1024 px** the header keeps the bar's menu button and mark. Nothing else is designed for that size.
- Section titles (`h2`) never repeat the chosen tab.

**Versions.** B puts the tabs beside the name and is 40 px shorter. It fits every page on a quiet day, at every text size. While a file
uploads, the upload's own line takes the room: at 1440 px Monitoring's last tab loses 32 px at normal text size and 162 px at the
largest, and a reader has to scroll the tabs to reach it. A never hides a tab. C keeps the bar and only removes the lines that repeat
it, which leaves the name twice and the work lower on the page.

**What would be lost.** The bar as approved on 2026-12-02. The date of the data on pages that count nothing.

**Accepted when**

1. The first block, a notice included, starts at most 80 px down on a page without tabs and 120 px with them, in both languages
   at the three widths. Today it starts between 112 and 563 px down.
2. The page's name is written once above the content, there is one `h1`, and no heading level is skipped.
3. Opening a device from page 3 of a filtered list and following **Devices** shows page 3 with the same filters and scroll
   position. Back does the same as today.
4. No address changes. Every old link and bookmark opens the same page.
5. With the keyboard, nothing that receives focus is hidden under the header (WCAG 2.2, 2.4.11).
6. A name of 60 characters is cut at its own end, in both languages, and no action leaves the window at 1280 px.

**Tests.** `PageHeader.spec.ts`: name once, parent only where given, uploads, late data in words. `pageTitles.spec.ts`: no `<h1>`
outside `PageHeader` and the sign-in pages. A router test for criterion 3.
**On approval:** ADR-036, which replaces that part of ADR-034; `16-ui-design-system.md`, "Page frame".

---

## 2. One kind of tab

**Issues:** M2. **Prototype:** `view=header`, pages *risk* and *events*; `view=help`, page *context*.

**Specification**

- A new `design-system/Tabs.vue`: links in a `<nav>`, the chosen one with `aria-current="page"`, underlined by a 2 px line that
  moves to it in 200 ms. Under reduced motion it changes at once. A row longer than its place scrolls and fades at the edge.
- **Tabs** are for the parts of a page. **`SegmentedControl`** is for the same data seen another way (bindings or handsets) and for
  choosing what to type (number, SIM or handset). This is the rule that decides which one a page uses.
- Risk signals gets `?tab=`. Network planning keeps its `?tab=`. The parts of Explorer's advanced mode get an address. Monitoring
  and Devices use their routes.
- Choosing a tab adds one step to Back, as Monitoring does today. On Planning it replaces the step today.

**What would be lost.** Nothing is removed.

**Accepted when**

1. Each tab opens in a new browser tab, survives a reload, and can be sent as a link.
2. Back from the third tab shows the second, and a person without a permission never sees that tab.
3. Figures, filters and permissions on the pages are the same as before.

**Tests.** `Tabs.spec.ts`; one router test for Risk and one for Planning; a check that `SegmentedControl` has no `tabs` left once
the last page has moved, and its `tabs` property goes with it.

---

## 3. Filters and fields

**Issues:** H3, M3, L2, L3, L6, L10. **Prototype:** `view=filters`.

**Specification**

- Four shared parts, specified in proposal 9: `Field`, `Select`, `Search`, `Checkbox`. A new `FilterBar.vue` lays them out.
- At most four filters stay in view, with search first. **More filters** opens the rest below and shows how many of them are on.
- **Filters act at once on every page.** Typed text waits 300 ms. The previous request is cancelled. The old rows stay,
  dimmed, until the new ones arrive, and the new count is read out (`role="status"`). On a page whose slowest query takes more
  than a second on the real stack, typed text waits for Enter or for the field to be left. Network planning is measured first.
- What is on shows as labels above the table, each with a remove button, and **Clear all** after them.
- **What belongs to the table moves to the table:** order, rows per page, Export.
- The limit of an export is said inside **Export**, when it is passed. Today it is a red sentence that is always there.
- Sources are shown as routes (`/api/v1/imports/{id}`) and never as regular expressions.

**What would be lost.** The **Apply** buttons on Audit log, Network planning and Risk. Rare filters are one click further away.

**Accepted when**

1. On every page with filters, a label sits 6 px above its control and all controls on a row have one height.
2. Every control has a visible label. Placeholders only give examples.
3. The address holds the filters, so a reload and a shared link show the same rows.
4. Typing quickly ends with the rows of the last text, also when answers arrive out of order.
5. Export still writes every matching row, with today's limit.

**Tests.** `FilterBar.spec.ts` for the count, the labels and clearing. A race test with two answers in the wrong order. The pages' own
tests keep passing with the same parameters sent to the API.

---

## 4. One date and period picker

**Issues:** M4, L4. **Prototype:** `view=dates`. **Changes an earlier decision:** ADR-033, Decision 8 (the browser's own field in
English).

**Specification**

- One `DatePanel.vue` for both calendars. What differs stands in an adapter (`lib/calendars.ts`): months and their lengths, leap
  years, digits, the first day of the week, month and day names, reading direction. The product keeps Gregorian ISO dates
  everywhere else, so the API and the addresses do not change.
- **One day:** a field to type in, in the page's calendar and digits, and a button that opens the panel. The field also takes
  Latin digits. It names the mistake: not a date, or past the newest day there is.
- **A period:** one button that always shows the chosen period in words. It opens the ready periods, two months side by side and,
  where a page needs them, times. A ready period and a custom one are never both marked. A ready period shows the days and times it
  means now. Words are not repeated: "Dec 1 – 13, 2026", «۱۰ تا ۲۲ آذر ۱۴۰۵» (`Intl.DateTimeFormat.formatRange`).
- **Times** are 24-hour, in the page's digits.
- **Month and year** open from the heading, inside the panel. No list covers the days.
- **Keyboard:** the panel takes the focus when it opens, on the chosen ready period or on the chosen day, and Tab goes round inside it.
  Up and Down go along the ready periods. Among the days, arrows follow the eye, so left is the next day in Persian. Page Up and Page
  Down move a month, with Shift a year. Home and End move to the ends of the week. The cursor stops at the first and last day that
  may be chosen. Enter chooses. Escape closes and returns to the field.
- **Screen reader:** a grid with the full date of each day in the page's language, and the month read out when it changes.
- Days outside the limits cannot be chosen and say why.

It replaces `DateField` (18 uses in 11 files), `JalaliCalendar`, `PeriodPicker` and `LogDates`.

**What would be lost.** The browser's date field in English.

**Question for the owner.** Do weeks start on Monday in English, as the weekly figures do, or on Sunday? Persian weeks start on
Saturday.

**Accepted when**

1. Both calendars pass the same test list: every month of 1400 to 1410 and 2021 to 2031, both kinds of leap year, first and last day
   of each month, and a round trip between the calendars for every day.
2. The whole picker works without a mouse in both languages, and focus returns to its button.
3. The chosen period is the same moment in both languages, also across a change of clock.
4. The panel opens fully inside the window at 1280 x 720 px, in both directions.

**Tests.** `calendars.spec.ts` for criterion 1, `DatePanel.spec.ts` for the keys in both directions, `PeriodField.spec.ts` for periods and
limits. **On approval:** an amendment to ADR-033.

---

## 5. Explanations on request, and a Help Center

**Issues:** H5, M5, M6. **Prototype:** `view=help`, pages *context* and *center*.

**Specification**

- **Three steps.** A **?** beside a word opens one or two sentences. **Read more** opens the article beside the page, which stays
  usable. **Open in Help** opens the same article at its own address.
- **`HelpTip`** is a button of 24 px. It opens by click, Enter or Space, closes with Escape or a click elsewhere, and never by hover
  alone. It replaces the 225 `title=` notes that carry meaning. A `title=` that only repeats a cut name stays.
- **The Help Center** at `/help` has a search in both languages (Persian and Arabic letters and all digits are treated as the same),
  one part per module, a word list, and a list of what is easily misread. Today's four guides become articles in it and keep
  their addresses.
- **An article** has the same parts every time: what it is, how to use it, how it is calculated, its limits, what is easily misread.
  Each has an id, such as `risk.threshold`, in both languages. The word list follows `23-persian-glossary.md`.
- **What always stays on the page:** the date of the data; "Observed, not proven"; *estimated*; units, and what is counted;
  warnings and flagged days; what is missing or left out; why something is empty, refused or failed.
- **What leaves:** method, definitions, history of the feature, and how to use a control.

**How the texts are moved.** 665 texts have 12 words or more. Each one gets one of four marks in a list that the owner can read before
anything is deleted: stays, shortened, moved to an article, removed because another text says it. Nothing is dropped without a mark.

**What would be lost.** Someone new has to open help to read the method that is printed on the page now.

**Accepted when**

1. Every module in the sidebar has an article with all five parts, in both languages.
2. Every **?** leads to an article that exists, and every article can be reached by search and from its module.
3. No text that was marked "stays" has moved behind a click.
4. A person who uses only a keyboard can read everything a person with a mouse can.
5. The Persian search finds "آستانه" with or without half-spaces and with Arabic letters.

**Tests.** `articles.spec.ts`: both languages, all parts, every reference exists. `HelpTip.spec.ts`: keys and focus. A count of `title=` that
only shrinks. **On approval:** `16-ui-design-system.md` gets a section on explanations.

---

## 6. A place for New models

**Issues:** M7. **Prototype:** `view=devices`.

**Specification**

- Devices gets two tabs, **Catalogue** and **New models**. `/devices` and `/devices/new-models` keep their addresses.
- The number on the tab is the list's own total for its default period. It is asked for once the page is idle, and there is no
  number while it is unknown or zero.
- New models loses its breadcrumb and its back link, because it is no longer a page under Devices.
- **The other 15 links inside sentences** are changed with the page they are on. A link that leads to a part of the page becomes a tab,
  one that does something becomes a button, one that explains becomes help, and one that names a thing stays a link on that name.

**Versions.** B, a button in the header, looks like an action but changes the page. C, a line in the sidebar, is hidden while the sidebar
is narrow, which is its state below 1440 px.

**Accepted when** New models is reached in one click from Devices, both tabs keep their own filters, and no link ends a sentence on these
two pages.

**Tests.** The Devices and New models page tests, with the tabs and the number.

---

## 7. Dashboards without holes

**Issues:** H6, M6, M8, L11. **Prototype:** `view=dashboard`. **Touches the inventory:** the dashboard builder. Its functions do not change.

**Specification**

- **Cards of one row end together.** Today 11 of the 33 widget types take the height of their content and the rest are fixed
  (`rowHeights` in `features/dashboard/composables/layout.ts` changes only the first kind). Every type states how it grows:
  - a **chart** grows to fill the row, from a minimum of 240 px;
  - a **list or table** shows as many whole rows as fit, at least five, then **Show all (n)**, which opens the rest in place;
  - a **text or figure** card keeps its content at the top and is never given more than 48 px it cannot use: the template places it
    beside a card of its own size.
- **No card scrolls inside itself**, up or sideways. A table that does not fit shows fewer columns, and the card's menu leads to the
  full page.
- **Loading keeps the final height** of every card, from the last height this browser saw or the type's usual one.
- **One warning for the dashboard** when several cards carry the same one. A card that stands alone, in an export or on a personal
  dashboard, keeps its own.
- **"Fixed rule window" becomes the dates it means**, such as "Nov 13 to Dec 12, 2026".
- **Security & Risk starts with the overview**, then readiness and evidence.
- The definition of a binding leaves the dashboards that do not count bindings.

**Personal dashboards.** Places and widths stay as saved. A saved height becomes the least height, so a card may become taller to end with
its row. Nothing stored is rewritten.

**Versions.** B keeps every height and lets the next card move up, as in a wall of photographs. The order is then read down and not
across, and two cards of one subject can part. C gives every card the full width: 1,264 px longer than A, and as long as
today.

**What would be lost.** Lists start shorter. On a personal dashboard, a card's exact height.

**Accepted when**

1. On the main dashboard and the four templates, at the three widths and in both languages, no hole is taller than 48 px and no
   card scrolls inside itself. Today: holes of 840 and 310 px, and 12 boxes that scroll.
2. Layout shift while loading is below 0.1 on every dashboard. Today it is 0.26 on the four templates.
3. A dashboard saved before the change opens with every card in the same place and width.
4. PNG, print and CSV exports hold the same data as before. A shortened list says in the export how many rows it left out.
5. Edit mode works as before, including a card that grows at Edit and stays in place.

**Tests.** `layout.spec.ts` with saved layouts of every widget type; a test that every widget type states how it grows; real exports, as
`16-ui-design-system.md` asks. **On approval:** an ADR amendment to ADR-016's layout, and rule 2 under "Side-by-side panels" in
`16-ui-design-system.md`, which says the opposite today.

---

## 8. Risk lists that fit

**Issues:** H4, M16, L7. **Prototype:** `view=list`.

**Specification**

- **Seven columns:** level, identifier, device, the measure the rule counts, numbers added, most in one day, days with adds. They fit at
  1280 px in both languages. The measure the rule judges comes first and is the one sorted by.
- **A row opens** below itself to its reasons in sentences, every other measure, and the actions (open history, copy). Several rows can
  be open at once, to compare. The button has `aria-expanded`, and the whole row can be clicked as well.
- **What flagged days do to the level** is said once, in the table's heading, beside the count of listed rows.
- **The threshold** says its limits beside the field: from 6 up, because smaller counts are not stored.
- **Analysis** (the chart and the device types) is closed until it is asked for, so the first rows are on the first screen. The choice is
  remembered.
- **Export** keeps every measure, in the same columns and order as today.
- The rules' version (`f9a02c5e`) moves to help, with what it is for.
- Imports gets the same treatment: **Took** and **Finished** are past the edge today.

**Versions.** B shows the chosen row's reasons in a panel of 352 px beside the list. Arrow keys move through the rows. It is quicker for
reading one row after another, but the table has less room and two rows cannot be compared.

**What would be lost.** Eight measures have no column of their own on the page, so they cannot be compared down a column there.

**Accepted when**

1. No risk list scrolls sideways at 1280, 1440 or 1920 px, in either language. Today four columns are hidden in English and six in Persian.
2. A closed row is at most 48 px high: two lines, the model and its type. Today the median is 116 px.
3. At 1440 x 900 px at least six whole rows are on the first screen. With the same made-up data, today's page shows two.
4. Every figure that was on the page before can still be read there, and the exported file is the same, byte for byte, for the same list.

**Tests.** `RiskTable.spec.ts`: columns, opening by keyboard, several open. An export test that compares the headings with today's.

---

## 9. Shared parts

**Issues:** H3, H7, M8, M17, L12. **Prototype:** `view=parts`. **Comes first:** the other proposals are built from these.

**Tokens to add** (`tokens.css`, with the density and theme variants)

| Token | Compact | Normal | Comfortable |
|---|---|---|---|
| `--control-h` | 28 px | 32 px | 36 px |
| `--control-h-sm` | 24 px | 28 px | 32 px |
| `--field-gap` | 6 px | 6 px | 6 px |
| `--c-control` | Light `oklch(65% 0.015 255)`, dark `oklch(53% 0.015 255)`: at least 3:1 on every surface a control stands on |||

**Parts**

| Part | What it settles |
|---|---|
| `Field` | Label, help, control, hint or error, with their gaps and their `for` and `aria-describedby` |
| `Select` | The browser's own list, with our arrow, height and edge. Its list stays the browser's: it works with every reader and keyboard |
| `Search` | Icon, clear button, Escape clears |
| `Checkbox` | 16 px mark in a target of 24 px, on the line of the fields beside it |
| `Tabs`, `PageHeader`, `FilterBar` | Proposals 1 to 3 |
| `DateInput`, `PeriodField`, `DatePanel` | Proposal 4 |
| `HelpTip`, `HelpPanel` | Proposal 5 |
| `StatusBadge` (extended) | Five tones, with a dot and words. Replaces 26 hand-written labels |
| `Notice` | Information, warning, error, with one action. Replaces 14 banners |
| `DataTable` | One cell padding, number columns at the end, sorting, opening rows, loading, empty and error |
| `IconButton` | A 24, 28 or 32 px target with a required name |

**Rules**

- **Text.** 12 px or more for anything a person must read. 11 px only for marks such as a count on a tab.
- **Targets.** At least 24 x 24 px (WCAG 2.2, 2.5.8), or as much free space around them.
- **Titles.** A card's title takes a second line before it is cut, and the cards of one row share the height of their headings. Today
  "…, 30 days" and "…, 7 days" are cut where they differ.
- **`Toggle`** gets a target 24 px high. It is 20 today.
- **Panels** (dates, help, export) share one way to open: they take the focus, keep Tab inside, close with Escape or a click elsewhere,
  and give the focus back.
- **States.** Each part has hover, focus, pressed, disabled, loading and error where they apply, in `docs/design/prototypes`,
  `view=parts`.
- **Copies.** `sharedParts.spec.ts` counts the hand-written lists, fields, buttons, titles, tables, labels and banners of each file. The
  counts of today are its baseline, and they may only shrink. This is how `logicalDirection.spec.ts` already works.
- **`reka-ui`** leaves `package.json`, because nothing uses it (see [`resources.md`](resources.md)).

**What would be lost.** Some rows become 2 to 6 px taller.

**Accepted when** the parts exist with their tests, Monitoring uses them all, its screens match the prototypes, and no page has changed
in what it does.

---

## 10. Faults to correct

Wrong whatever is decided above. They change the product, so they wait for the owner's yes too. **F1 and F2 are corrected**: approved and
built on 2026-12-14 ([`roadmap.md`](roadmap.md), W1). F3 to F12 wait. F10 needs a choice between versions: its specification is under the table.

| Fault | Where | Correction | Proof |
|---|---|---|---|
| **F1. The planning trend adds up every run of one delivery.** *Corrected.* A delivery published four times shows four times its numbers | `ClickHousePlanningReader.TrendAsync` (line 1305) returns a row for each run. `trendPoints` in `PlanningPage.vue:102` adds them by delivery. The eSIM trend does the same | Take the newest published run of each delivery in the query | A database test with two runs of one delivery. Put the fault back and see it fail. On the real data, the chart's last point equals the card |
| **F2. One delivery is listed once for each run**, with the same words. *Corrected* | The Delivery list on Network planning | The newest run of each delivery. An older run is named by when it was published | The same test data: one entry for each delivery |
| **F3. English on Persian pages** | Role names and descriptions, import messages, file logs, alerts, image evidence, some error texts, the stale risk warning, lifecycle outcomes, some capability values, one table heading (`RiskListView.vue:308`) | The API sends a code and its values. The page writes the sentence from its messages | A Persian pass over the 44 pages finds no English sentence from the product |
| **F4. Words that run together**, and sentences put together from pieces | `screens.*`: about 160 messages stop in the middle of a sentence or start with punctuation | One whole message for each sentence, with named places for values | A test that fails on a message that starts or ends as a piece, with today's list as a baseline |
| **F5. Figures that are hard to read** | Percentages on composition bars (dark, 2.0:1), vendor movement figures (3.2:1), two texts on a device page | The text colour is chosen from the bar under it | The contrast test covers these pairs at 4.5:1 |
| **F6. A red message before anything is wrong** | `monitoring/EventsPage.vue` | See proposal 3 | Page test |
| **F7. Dates in several spellings** | GSMA dates as delivered (`29-Aug-2023`, `29-AUG-2023`), ISO dates on chart axes | The shared formatter everywhere | `dateText.spec.ts` covers axes too |
| **F8. "Import again" starts a full import on one click** | `ImportDetailPage.vue:81`. Cancelling an import does ask | Ask first, and say what it will do and how long the last one took | Page test |
| **F9. Persian text in the wrong order beside Latin words.** Three rule names on Risk signals begin at the wrong end, "IMEI، ۳۰ روز" shows 30 on the wrong side, and lists such as "IMSI، ICCID" read in reverse | A card isolates its title (`<bdi>`), and the browser takes a text that begins with a Latin word for a Latin one: 27 messages begin so. Numbers on 4 of the 44 pages, lists on 8 | One rule where the Persian messages are loaded: the mark U+200F before a message that begins with a Latin word, and after a Latin word before "،", "؛" or ":". Files we write leave it out. The title also takes two lines (proposal 9), or the "۳۰ روز" and "۷ روز" that tell two rules apart are cut off | `measure-page.js` finds none on the 44 pages. Take the rule away and see the test fail |
| **F10. The eSIM trend joins points that were counted by two rules.** On the VM "No eSIM-capable handset" rises from 56.2 million on 10 September to 59.4 on 31 October. Counted by one rule it falls, to 55.3 | Since ADR-020 a row with no handset decides nothing about a number. A delivery from before that rule cannot be counted again, and nothing beside its figures says which rule they follow | Each method has its own line, a mark names the change, and a note gives its size. Three versions are drawn: see below | Below |
| **F11. Pages jump sideways when their scrollbar arrives.** Going from one long page to another moves the whole Persian screen, sidebar included, 10 px and back. In English the content moves 5 px on wide windows | The scrollbar takes its room only when the content is longer than the window. A Persian page is held at the right edge, and a wide page is centred, so both move | Keep the room on every page: `scrollbar-gutter: stable` on `html`, one line in the base styles. A page shorter than the window then has an empty strip of 10 px at its right edge | A browser check in both languages at 1440 and 1920 px: the sidebar and the content keep their place from page to page. Tried: they do, and Devices goes from 1.00 to 0.05 |
| **F12. A legend of two lines stands on its chart.** Its second line covers the axis's top label | `PlanningTrendChart.vue` keeps 30 px above the plot. In Persian, at 1280 and 1440 px, the four classes of 2G/3G sunset need two lines. The eSIM charts need two as well and just fit | The plot begins under the legend, however many lines it takes. It comes with F10, whichever version is chosen | `tools/design-audit/chart-words.js` finds no word over another in either language at 1280, 1440 and 1920 px, at the largest text size too |

### F10. A rise that did not happen

**Issues:** H8, and L14 (F12). **Prototype:** `view=trend`, pages *esim*, *sunset*, *first* (the day after a change) and *older* (an older
delivery is chosen). **Versions:** A counted both ways, B a gap, C the new method only. **Recommended:** A.

**The facts.** Since 2026-11-06 a row that names no handset decides nothing about a number (ADR-020). Both machines had counted the
delivery of 31 October before the change, and counted it again after it. On the laptop, two runs twelve hours apart:

| Numbers, 31 October | Older method | New method | Difference |
|---|---:|---:|---:|
| eSIM: an eSIM-capable handset | 6,459,035 | 6,459,035 | 0 |
| eSIM: no eSIM-capable handset | 55,259,286 | 59,370,635 | +4,111,349 |
| eSIM: not stated | 12,864,877 | 8,819,744 | -4,045,133 |
| Sunset: ready, both classes | 64,898,130 | 64,898,130 | 0 |
| Sunset: exposed | 9,625,291 | 9,699,289 | +73,998 |
| Sunset: not assessable | 59,777 | 51,995 | -7,782 |
| In no class: the page shows them nowhere | 388,494 | 322,278 | -66,216 |

So the step in the chart is the counting. On the VM the same class reads 56.2 million on 10 September, 55.3 on 31 October by the older
method and 59.4 by the new one, and 60.1 on 28 November: the network fell, and then rose a little. An older delivery chosen from the list
has the same fault: its figures on these two tabs follow the older method, and nothing says so.

**Specification**

- **Each run records its method.** A constant `PlanningOptions.CountingMethod` stands beside `DefinitionVersion`: 1 until ADR-020, 2
  since. It goes up only when the same delivery would get other numbers in a class. `DefinitionVersion` cannot say this: its versions 2
  and 3 added measures and moved no number. When the counting changes again, both go up. `DefinitionVersion` is part of the fingerprint,
  so the worker then plans the newest delivery again, and that is what counts one delivery both ways.
- **Analytics migration 037** adds the column to `planning_run`: `method UInt8 DEFAULT if(run_id < 1793926048000, 1, 2)`. A `run_id` is
  the moment a run was planned, and that moment is the commit which changed the counting. It separates the runs of both machines
  correctly. Tried in a ClickHouse of its own: every existing run reads its right method, and nothing is rewritten.
- **Both inserts into `planning_run` write the column**: the one that plans a run, and the one that copies its row when the state changes.
  Where the second leaves it out the default answers, and a run of a later method silently becomes method 2. Tried too.
- **The trend** takes the newest published run of each delivery *and method*: `GROUP BY as_of_seq, method`. `PlanningTrendPoint` and
  `PlanningRunInfo` carry the method.
- **The chart.** A series for each class and method, so no line joins two methods. Both series of a class share its name and colour, and
  one click in the legend hides both. Points of an older method are rings (1.5 px edge, filled with the card's colour) and those of the
  newest are dots, so colour is not what tells them apart. A class that a run counted as none stays 0. A delivery that a method did not
  count is empty.
- **The mark**: a dashed line in `--c-text-muted` on the first delivery the new method counted, named "New counting method". It stands on
  a series of its own, or hiding a class would hide it. Near an edge its name turns inward. Each change has its mark.
- **The tooltip** names the older method beside the date. On the delivery of the change it gives both counts of every class that differs.
- **The note** under the chart has the date, the size and the class with the largest rise, all from the data. It speaks of the newest
  change. It is one whole message with three named places, and its words are the prototype's, in both languages. Where no delivery was
  counted both ways, because a new one arrived together with the change, a second message gives no size: "Compare only deliveries on the
  same side of the mark."
- **An older delivery** carries a line under the tabs and above its figures, on 2G/3G sunset and eSIM only, when its run did not use the
  newest method: "The figures of this delivery follow the counting method used before Nov 12, 2026. Do not compare them with later
  deliveries." The date is that of the first delivery the next method counted. Bands and 5G, Lifecycle, IoT fleet and Satellite count by
  the model or by the handset. The method does not touch them, so there the line would be false: on the laptop all 115 figures of Bands
  and 5G are the same in both runs.
- **"How these are counted"** gets one sentence on each of the two tabs. It says where the older method put a number that has an empty row
  beside a real handset: on eSIM it was "Not stated", and on 2G/3G sunset it was in no class at all (see the table).
- **The legend has its own room (F12).** The plot begins under it, however many lines it takes, with the mark's name between them. The
  height comes from the empty strip under the axis: the plot measures 176 px where it has 179 today, 195 where the legend fits one line,
  and 168 instead of 177 at the largest text. We break the legend's lines ourselves, in `lib/chart-legend.ts`. ECharts begins a broken
  Persian legend with its last class, and breaks a line that would have fitted. The Satellite tab uses the same chart and gets the same
  room.
- **The chart beside it** fills its card, so that both cards end together.
- With one method in the data there is no mark, no ring, no note and no line about an older delivery.
- **This package changes no figure and plans no run.** "Counting method" is «روش شمارش» in Persian, as "How these are counted" already is.
  The glossary gets its row.

**Versions.** B draws no point twice: the lines stop before the change and start again after it. It says nothing about the size of the
step, hides the fall, and breaks the eSIM-capable line, which did not change. C leaves the older deliveries out. It is the simplest, loses
six of the eight deliveries on the VM, and begins with a single point. The air quality agency of the San Francisco Bay Area also [draws a
change of method as a visible break](https://baaqmd.github.io/charting-annual-data/11-discontinuities.html) in its yearly series.

**Not proposed.** Raising the older points by the size of the step would show figures that nobody counted. Counting the older deliveries
again is not possible, because their state is not kept.

**What would be lost.** A single line from end to end. Two or three lines of text under the chart, for as long as it shows older
deliveries.

**Accepted when**

1. On the laptop's data "No eSIM-capable handset" has three points: 54,836,527 (10 October, older), 55,259,286 (31 October, older) and
   59,370,637 (31 October, new). No line joins the second and the third. In all seven classes the last point equals its card.
2. The note says 4.1 million on eSIM and 74 thousand on 2G/3G sunset.
3. With 10 October chosen, the line about the older method shows on these two tabs and on none of the other four.
4. Hiding a class hides both its lines, and the mark stays.
5. With runs of one method only, both tabs look as they do today, but for the legend's room.
6. `chart-words.js` finds no word over another on 2G/3G sunset, eSIM and Satellite, in both languages, at 1280, 1440 and 1920 px, at the
   normal and the largest text size. Theme, language, typeface and text size redraw both charts.

**Tests.** A database test with two runs of one delivery by the older method, one by the newer, and one of another delivery: one point for
each delivery and method, from the newest run. It fails with today's `GROUP BY as_of_seq`. A database test that a run keeps its method
when its state changes. The run is written with method 3, which the default would not give: with 2 the test would pass while the fault is
in. A page test that no series holds points of two methods, that the note's size comes from the data, and that one method shows neither
mark nor note.
**On approval:** the glossary, `16-ui-design-system.md` (a series whose counting changed is two lines), and the trend's paragraph in
`19-network-planning.md`.

## 11. Smaller corrections

One yes for all of them. Each is made with the part or page it belongs to.

| | |
|---|---|
| **S1** | **Permission overrides** change by clicking a row until the wanted state comes round. Show the three choices on each row: from the role, grant, deny |
| **S2** | Two dialogs open with the focus on the close button: Request a campaign list, and Reset two-step sign-in. `16-ui-design-system.md` says never |
| **S3** | Reset two-step sign-in shows an empty white band. Cancel has an edge in some dialogs and none in others |
| **S4** | Campaign lists has two `h1` titles, and the risk lists go from `h1` to `h3` |
| **S5** | Every page repeats one `id` (`qs-cut-28`), because the mark is drawn twice |
| **S6** | The Import Center's file filter has a placeholder and no label |
| **S7** | At the largest text size, the Risk overview's badge "held by feed defects" is wider than its card in Persian. It takes a second line |

**A question, not a fault.** GSMA's device types ("Smartphone", "Modem") and maker names stay in English on Persian pages, because they are
the catalogue's own values. Translating the nine or so device types would be possible. Maker and model names should stay as they are.
