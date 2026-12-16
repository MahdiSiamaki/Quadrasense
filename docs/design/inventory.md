# Design system and component inventory

**Measured** 2026-12-13 on `main` at `9ba7624`, the version the department VM was running. It covers the 202 `.vue`
files of `frontend/src`. Count again with:

```bash
python tools/design-audit/inventory.py frontend/src
```

This page says what existed that day. What takes its place is approved and stands in [`roadmap.md`](roadmap.md), section 5. Package W9b
counts again.

A **recipe** below is one set of height, padding, text size and corner classes written on an element. Width, margin and
position are left out, so two copies count as different only where they look different.

## In short

- The foundation is sound: one token file, one appearance contract, 28 shared components and a test for each trap that
  has cost time.
- The shared components stop before **fields, lists, check boxes, search, tables, headings, status labels, warnings and
  help**. Pages write those by hand, and each copy has drifted.
- Almost every visual inconsistency in the audit comes from that gap. The pages themselves are not the cause.

## Tokens

`frontend/src/design-system/tokens.css` and `appearance.css`.

| Group | Tokens | State |
|---|---|---|
| Surfaces, text, borders, accent | `--c-canvas`, `--c-surface*`, `--c-text*`, `--c-border*`, `--c-accent*` | Keep |
| Status | `--c-success*`, `--c-warning*`, `--c-danger*`, each with `-subtle` and `-text` | Keep |
| Charts | `--viz-1` … `--viz-8`, `--viz-base-*`, `--viz-null` | Keep |
| Brand | `--brand-*` | Keep |
| Type | `text-2xs` … `text-3xl`, with scale, weight and leading from the person's settings | Keep. `text-2xs` (11 px) carries 28% of all pieces of text, which is too much |
| Corners, shadows | 4 radii, 3 shadows | Keep |
| Motion | 2 curves, 5 durations: press 120, popover 150, dialog 200, turn 250, morph 300 ms | Keep |
| Spacing | `--spacing`, which density changes | Keep |
| **Control height** | None | **Missing.** Controls on one row measure 26 to 38 px |
| **Gap from label to control** | None | **Missing.** 0, 4, 5.5 and 6 px are in use |
| **Edge of a control** | None: fields use `--c-border`, 1.29:1 in light and 1.26:1 in dark | **Missing.** WCAG 2.2 (1.4.11) asks for 3:1 |

## Shared components

Uses and files are counted in templates.

| Component | Uses | Files | State |
|---|---:|---:|---|
| `Button` | 218 | 74 | Keep. It needs the small sizes that the 81 hand-made buttons were written for |
| `DateText`, `IdentifierText` | 166, 33 | 78, 15 | Keep |
| `Card` | 109 | 41 | Keep. Add a help slot beside the title |
| `AsyncBoundary` | 69 | 63 | Keep. Let it keep the height of what is coming |
| `TextField` | 50 | 20 | Keep, and build it on the proposed `Field` |
| `SegmentedControl` | 36 | 23 | Keep for showing the same data another way. Four pages use it as tabs |
| `Modal` | 31 | 24 | Keep |
| `DateField`, `JalaliCalendar` | 18, 1 | 11, 1 | Two pickers: the browser's in English, ours in Persian. Proposal 4 makes them one |
| `Pagination` | 14 | 13 | Keep |
| `NavIcon` | 9 | 3 | Keep. Icons inside pages are drawn by hand or typed as characters |
| `BarChart`, and six charts used once each | 14 | - | Keep |
| `Toggle` | 6 | 5 | Keep. Its target is 20 px high, so it needs 4 px more |
| `DimensionTable`, `KpiCard` | 5, 5 | 5, 3 | Keep |
| `StatusBadge` | 3 | 3 | Extend: 26 status labels are written by hand beside it |
| `SplitView`, `ProgressBar`, `DayRuns`, `BrandMark`, `ThemeIcon` | 12 | - | Keep |

`reka-ui` (2.10) is in `package.json` and no file imports it. It goes with package W4.

## Written by hand

| What | Count | Files | Recipes | Shared part that is missing |
|---|---:|---:|---:|---|
| Lists (`select`) | 47 | 19 | 12 | `Select` |
| Fields (`input`) | 58 | 39 | 16 | `Field`, `Search`, `Checkbox` |
| Text boxes (`textarea`) | 7 | 7 | 4 | `Field` |
| Labels | 98 | - | 30 have no gap class | `Field` |
| Buttons | 81 | 43 | 35 | `Button`, small and icon sizes |
| Page titles (`h1`) | 25 | - | 5 | `PageHeader` |
| Section titles (`h2`, `h3`, `h4`) | 62 | - | 14 | `Card`, `Section` |
| Tables | 46 | - | 22 cell paddings | `DataTable` |
| Status labels | 26 | 19 | - | `StatusBadge` |
| Warnings | 14 | 13 | - | `Notice` |
| Notes that show only under a mouse pointer (`title=`) | 225 | 94 | - | `HelpTip` |
| Boxes that scroll inside a page | 80 | 67 | - | See proposals 7 and 8 |
| Links inside a sentence | 16 | 14 | - | See proposal 6 |

## One job, several patterns

| Job | How it is done today |
|---|---|
| Move between the parts of a page | Monitoring: underlined links with an address. Planning: a segmented control with `?tab=`. Risk: a segmented control with no address (`RiskPage.vue:43`). Settings and Help: a side menu. Explorer: a segmented control for its modes |
| Filter a list | Operational logs: at once. Audit log: **Apply filters**. Planning: **Apply**, with vendor and model typed freely. Risk: at once, except the threshold, which has its own **Apply** |
| Choose a period | Monitoring: a row of presets and a custom range. Dashboards: a list. Audit log: two date fields. Planning: a list of deliveries |
| Say where you are | The bar above the page, the page's title, a second breadcrumb on Device, User, Role and Permission matrix, and a back link on New models and Import |
| Say how old the data is | The bar, and again in the page on Risk, New models and Data quality |
| Explain a term | Text under the title, text under the chart, a "How these are counted" box, `title=`, an "i" button on KPI cards |
| Warn | A banner across the page, a box inside a card, a coloured label, or red text |

## Recent work, reviewed against these rules

The Monitoring module (#116 to #119) is the newest and the most complete in function: long history, comparison, export and
both languages. It also has the most departures, because the parts it needed did not exist: labels that touch their fields
(0 px on all 15), a check box out of line, a red sentence before anything is wrong, page names written three times, and
route patterns shown as regular expressions. These are faults of the missing parts more than of that work. They show why
the shared parts should come first.
