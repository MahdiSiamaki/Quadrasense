# ADR-036: One page header in place of the slim bar

- **Status:** Accepted
- **Date:** 2026-12-19
- **Decided by:** the product owner approved proposals 1 (version A) and 2 on 2026-12-14, with the whole first round
  (`docs/design/proposals.md`, `docs/architecture/21-design-governance.md`). `docs/design/roadmap.md` (R1-R12, package W5)
  is what was built from. This record replaces the slim bar of ADR-034, Decision 1; the sidebar, its rail and drawer, and
  the account menu of that record stand.

## Context

ADR-034 put a slim bar, 52 px tall, above every page: breadcrumbs on the reading side, the uploads and "data through" on
the far side. Each page then wrote its own heading under it, often a description, and on some pages tabs of their own. The
design audit of 2026-12 (`docs/design/audit.md`) measured what that cost:

- A page wrote its name two or three times above the work: in the bar, in its title and in its tab.
- The work began between 112 and 563 px down the page.
- Four pages had two breadcrumbs.
- Missing days changed only the colour of a dot, and their words waited for a mouse pointer.
- Monitoring had underlined tabs, while Planning, Risk signals and Explorer used a segmented button for the same job. On
  Risk signals the chosen part had no address, so Back left the page and no link could open a part.

## Decision 1: one header per page

Every signed-in page has one header (`frontend/src/design-system/PageHeader.vue`) across the full width beside the
sidebar, also a page with a menu at its side (Settings, Help). It is 56 px high, and 96 px with tabs, and stays at the top
while the page scrolls.

- **In it, in this order** (R2): the menu button and the mark below 1024 px, the parent page, the page's name, its help, and
  what it is (a badge, the dashboard's switcher and star); then a running upload, the date of the data and the page's
  actions. *(Since 2026-12-23 the bell of the notification centre stands last, on every page, and is never moved into the ⋯ menu: ADR-040.)*
- **The name is written once**, in the page's only `h1` (R3). With tabs, the header names the page and the tab names the
  part. With a parent, the header names the thing itself: the model, the file, the person. Two places keep an `h1` of their
  own: the pages of `features/auth/` and the report an export draws (`ReportView.vue`).
- **The parent link** (R4) is a `nav` named "Breadcrumb". It returns to the list as the person left it, with its filters,
  order, page and scroll position: through the history when the step before is that list, and to the plain list otherwise.
- **The date of the data** (R5) shows on the pages that count data, to people who may open Imports, and leads there.
  Missing days are said in words; past 45 days the age is said too.
- **Actions that do not fit** go into a **⋯** menu at their end, last ones first, measured rather than guessed from the
  window's width (`HeaderActions.vue`).
- **A page's description** goes into the tip beside its name, in one or two sentences.
- The header's height is measured and published as `--header-h`. Sticky tools, side menus and `scroll-padding-top` use it.

## Decision 2: one kind of tab

A part of a page with an address is a **tab that is a link** (`Tabs.vue`): Devices and New models, Monitoring, Explorer's
advanced mode, Network planning and Risk signals. Each opens in a new browser tab, survives a reload and can be sent. Back
from the third tab shows the second. A person without a permission never sees its tab. Explorer's result in its simple
mode keeps the `local` form: buttons with the keyboard of a tab list, and panels that keep their state.
`SegmentedControl` is kept for choices inside a view, and no longer offers tabs.

## Decision 3: the router keeps a person's place

`router/scroll.ts` opens a new page, or another tab of a page, at its top. A change of the query alone does not move the
page. Returning to a list waits for its rows, for one second at most, before it restores the scroll position. The Help
frame no longer scrolls by itself.

## Evidence

Measured by Codex on the laptop's real data at 1440 px with the normal text size, then reviewed (W5's report):

| Criterion (roadmap, W5) | English | Persian |
|---|---|---|
| First block, page without tabs / with tabs (at most 80 / 120 px) | 76 / 116 px | 76 / 116 px |
| One `h1`, no repeated name, no skipped level | 564 of 564 states | 564 of 564 states |
| Page 3 of a filtered device list, back by the parent link and by Back | 742 → 742 px, 40 rows | 802 → 802 px, 40 rows |
| Old addresses and tabs that survive a reload | 47 views, 21 tabs | 47 views, 21 tabs |
| Keyboard: focus hidden or cut by the header | 0 in 594 steps | 0 in 590 steps |
| A 60-character name at 1280 px and the largest text | cut at its own end | cut at its own end |

The tests are `PageHeader.spec.ts`, `HeaderActions.spec.ts`, `Tabs.spec.ts`, `pageTitles.spec.ts`, `scroll.spec.ts` and
`tabHistory.spec.ts`, with the parent links in `shell.spec.ts`.

## Consequences

- The bar approved on 2026-12-02 is gone, and the date of the data no longer shows on pages that count nothing, such as
  Settings and Help.
- Risk signals, Network planning and Explorer look different: their parts are tabs with addresses.
- A new page uses `PageHeader` and gets all of this, and `pageTitles.spec.ts` fails on an `h1` written anywhere else.

## Alternatives rejected

- **B, tabs on the header's own line only when there is room** (proposal 1). It is 40 px shorter and fits on a quiet day.
  While a file uploads, the upload's line takes the room: at 1440 px Monitoring's last tab lost 32 px at the normal text
  size and 162 px at the largest, and a reader had to scroll the tabs to reach it.
- **C, removing only the lines that repeat the bar.** The name stays twice, and the work stays lower on the page.
