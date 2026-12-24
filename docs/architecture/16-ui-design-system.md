# UI design system — layout, charts, responsiveness, and how a UI fix is proven

**Status:** Written 2026-10-07, after the product-wide layout review (PR #28). Extended 2026-10-08 with
Phases 1-3 of the design audit (below), motion included.
**Read after:** `06-repository-structure.md`.

---

## Why it exists

The product owner reported three layout bugs with screenshots on 2026-10-06 — timeline dates drawn
over each other, a large empty area beside the Explorer's entity panel, the Risk page's tab bar
touching the cards — and asked for a fix that holds "in every part of the system". Each of the three
had a cause in a shared component, not in the page it showed on, and the same causes produced
defects nobody had reported yet: device photographs squashed to a 110×25 strip, chart axis names
drawn over labels, pages that scrolled sideways on a phone.

This document is the set of conventions those fixes established, so that the next page is built to
them rather than rediscovering them.

## Foundations

- **Stack.** Vue 3 + TypeScript, Tailwind CSS v4, ECharts 6, TanStack Query. The shared controls use native browser elements. W4 removed the unused `reka-ui` dependency.
- **Direction, references, approvals.** `21-design-governance.md` is the rulebook for interface work: who
  decides, the steps, the review, the inventory that is never changed without the owner, and the register of
  what is settled. Every visible change needs the owner's approval first; what is approved and waits to be built is in
  [`docs/design/roadmap.md`](../design/roadmap.md). `22-internationalization.md` sets the rules for Persian and right to left: logical
  properties, identifiers isolated left to right, every visible change checked in both directions.
- **Tokens.** `frontend/src/design-system/tokens.css` holds colours, radii, shadows and motion (two
  curves, five durations, the indeterminate sweep), light and
  dark. Use them; never literal colours.
- **Three Tailwind/ECharts traps** (from `CLAUDE.md`, all still live):
  - zrender cannot parse `oklch()` — resolve every chart colour through `lib/chart-colors.ts`;
  - Preflight's `margin: 0` breaks `<dialog>` centring — `Modal.vue` restores it with `m-auto`;
  - `text-[var(--text-xs)]` compiles to a *colour* and `font-[var(--font-mono)]` to a *weight*.
    Sizes and faces use the theme utilities (`text-2xs` … `text-2xl`, `font-mono`).
- **Three more, found by the design audit (2026-10-07):**
  - **An unlayered rule beats every utility.** Tailwind's utilities live in `@layer utilities`;
    a plain rule in `tokens.css` outranks them whatever its specificity. `* { border-color }` at
    top level painted 74 of 76 coloured borders grey on five pages, and `:focus-visible`'s radius
    squared every round control while focused. A default a utility may override goes in
    `@layer base`.
  - **Vue renames keyframes in `<style scoped>`** (`indeterminate` became
    `indeterminate-af83c61a`), so a utility class that names them animates nothing. Keyframes
    that utilities use are `@theme` tokens (`--animate-<name>` plus its `@keyframes`) in
    `tokens.css`.
  - **ECharts' tooltip ignores `animation: false`.** It defaults `transitionDuration` to 0.4s
    and throttles repositioning to 50ms; `tooltipBounds` sets it to 0.

### What is about to change

This page describes the product as it is. The owner approved the changes below on 2026-12-14
([`docs/design/roadmap.md`](../design/roadmap.md)). Each package corrects its part of this page when it is built. New work in one of these
places follows the roadmap, and does not add to what is about to go.

| Here | What comes in its place | Package |
|---|---|---|
| Page frame: each page writes its own `h1` and subtitle under the slim bar | `PageHeader`: one line of 56 px with the name once, and tabs on a second line | W5 |
| Section menus: the menu's title is a heading, and Help scrolls by itself | The header names the page, and the router keeps scroll positions | W5 |
| SplitView and sticky toolbars: `top-16`, `top-20`, `100dvh-6rem` | The header's measured height, `--header-h` | W5 |
| Tables that scroll sideways | `DataTable`: fewer columns, and a row that opens. Only tables whose columns come from the data or the person still scroll (R33) | W4, W9 |
| Controls: `SegmentedControl` as a tab row (`tabs`) | `Tabs`, which are links | W5 |
| Dialogs: Cancel with an edge or without, and focus where no field is | Cancel is a `ghost` button, and the focus starts on it | W2 |
| "A heading's name is never cut" | In the page header it is cut at its own end | W5 |

## Page frame and spacing rhythm

- A signed-in page sends one `PageHeader` to the sticky host in `main`, across the full width beside
  the sidebar. The name occupies the only `h1`. Account entry screens and `ReportView` supply their
  own heading. Settings and Help name the open page.
- The row is 56 px high. A second row of links brings the total to 96 px. Put an optional parent
  first, then the name, help and badges. Upload progress, a permitted data date and commands follow.
  Give each action its own slot child. The last actions that do not fit move into the overflow menu.
- The page body and header rows share `max-w-[1600px] px-5`. Give the body 20 px above and 32 px
  below. Keep 20 px between page blocks. Cap a narrower form on the form itself.
- The router opens a new page or tab at its top and leaves filter changes in place. Back and Forward
  restore the saved position as soon as the content is tall enough, for up to one second. A parent
  link returns to the preceding list entry when it matches, otherwise it opens the plain list.

### Section menus: Settings and Help

The menu keeps its navigation label and its groups beside the current page. It sticks 16 px below
the measured header. Below the large breakpoint it stays above the content. All guides use the same
router scroll behavior as the rest of the application.

### AsyncBoundary lays out what it loads

`AsyncBoundary` renders the four async states. Its root is a flex column with a `gap` prop
(`none | sm | md | lg`, default `lg` = 20px), because content rendered through one
`<template v-if>` arrives as several sibling blocks and **the page's own `gap` stops at the
boundary**. That is how the Risk page's warning banner, tab bar and card grid came to touch
(measured 0px; now 20px), and the user and role pages with them.

- Use `gap="none"` where blocks are meant to be flush: a table and its `Pagination` footer (the
  pager has its own `border-t`), or content that spaces itself with margins.
- The skeleton's `min-height` applies only while loading/empty/error; loaded content sets its own
  height (a reserved height left a blank band under short content).

## Cards

`design-system/Card.vue`:

- The header **wraps**. The title keeps at least `10rem` (`flex-[1_1_10rem]`); actions that do not
  fit beside it move to their own line, still right-aligned (`ml-auto`). Before, actions were
  `shrink-0` in a row that could not wrap: at 390px the Vendors card's controls ran 55px past the
  card, the page scrolled sideways and the title was 0px wide. (16rem was tried and made the
  Explorer panel's Back/close buttons wrap inside its 24rem aside — hence 10rem.)
- The body is `flex-1`; `flush` removes its padding for tables and charts.
- **What acts on the whole card stands in its header**, at the end: the switch that changes what it shows, then
  *Export CSV*, both small so that they are level. On Lifecycle the four exports had a row of their own inside the
  cards, until 2026-12-24. Only a control that belongs to a part of the body stays in the body. When several buttons
  share one request, only the one that was pressed shows that it is waiting.

## Side-by-side panels: never leave dead space

A grid row stretches its items to the tallest. A card whose content cannot grow then shows the
difference as blank space — 930px of it under the dashboard's churn chart when the Vendors list
beside it showed 20 rows. The rules:

1. **Pair like with like.** Two charts, two tables of the same row count (Operating systems now
   lists 10 rows, as Device types beside it does).
2. **Dashboard cards in a row end together.** Give the plot at least 240 px and the list
   room for its heading, five whole rows and its footer. Fill the space with whole rows.
   **Show all (n)** opens the rest in place. A narrow table can hide secondary columns
   when the card menu leads to the full page. Keep scrolling on the page.
3. **When the two do not belong side by side, stack them** (Data quality: sequences above the
   period-length chart, instead of a 127px-blank card beside it).
4. **As many columns as there can be cards** (Relationships showed three columns for at most two).
5. **An expanding detail opens below the grid, not inside a grid item** (Explorer templates: the
   parameter form opened inside one card and stretched its neighbours).

### SplitView: a list and the thing opened from it

`design-system/SplitView.vue` is the layout for "a list, and the detail panel beside it" — the
Explorer's results and entity panel, the Risk page's lists and entity card.

- **Everything about the selection stacks in the main column**, the timeline included. Placed after
  the two columns, the timeline landed full-width under the taller one and left the space beside
  short results empty (the reported Explorer bug).
- The aside sticks at `calc(var(--header-h) + 1rem)` from the extra-large breakpoint and has a
  maximum height of `calc(100dvh - var(--header-h) - 2rem)`. Its contents can scroll.
- The Explorer keeps its last result on screen while the next page or sort runs (it used to unmount
  and empty the column), clears it when a run is refused, and ignores paging/sorting of the old grid
  while a new run is pending.

## The page keeps the wheel

A page that scrolls owns the mouse wheel. Something inside it may scroll too, but it hands the wheel
back at its end, and something with nothing to scroll never takes it.

- **`overscroll-contain` is for overlays**: dialogs, menus and popovers, where the page behind must
  not move. Since Chrome 144 it holds the wheel on any scroll container, overflowing or not. Every
  dashboard card had it, and at 1280px one of the 26 scroll containers in the cards overflowed, so
  the page stopped under the pointer on all twelve. `tests/unit/lib/wheelTraps.spec.ts` fails on it
  anywhere else.
- **A chart zooms on Ctrl + wheel**, or a touchpad's pinch, which the browser sends as the same
  event. ECharts' inside zoom cancels every wheel event over the plot, and `zoomOnMouseWheel: 'ctrl'`
  does not help: in 6.1 the roam controller runs with every behaviour on and cancels the event before
  it reads the option. So `leaveWheelToPage` (`lib/chart-zoom.ts`) stops a plain wheel on its way
  down, before it reaches the chart. Dragging still pans, and sliders stay.
- **A list that overflows scrolls first.** It runs to its end, and the next turn of the wheel moves
  the page. That is the browser's own behaviour. Taking the wheel from such a list until it is
  clicked was considered and not built: a scrollable list that ignores the wheel is a surprise of
  its own, and one card in twelve overflowed.

Measured on the real dashboard on 2026-11-05, Chromium 152 at 1280x800, real wheel events:

| Pointer over | Before | After |
|---|---:|---:|
| Top vendors: a bar chart with nothing to scroll | page moved 0 px | 300 px |
| Daily change: a chart with an inside zoom | page moved 0 px | 300 px, chart not zoomed |

With `overscroll-behavior` switched to `auto` by hand and nothing else changed, the first row went
from 0 to 300 px, which is what names the cause. Ctrl + wheel on Daily change moved the zoom from 62.6
to 58.8 and left the page where it was. On Enrichment breakdown, 38 px of overflow, the first wheel
took the list to its end with the page still, and the second moved the page.

## Charts (ECharts 6)

- **A change in counting breaks the line.** The planning trends draw a separate line per class and method, with
  one colour and one legend entry per class. Older points are rings and the latest are dots. A missing class on
  a counted delivery is zero. A delivery the method never counted leaves a gap. Each dashed mark is independent
  of the class lines so it survives a click in the legend.
- **The legend has its own room.** Planning uses `legendLines` in `lib/chart-legend.ts` to fit names in reading
  order at the selected typeface and size. It reverses each Persian row separately. The plot starts below the
  last row and the label of any change in counting. Measure again when the chart's width or appearance changes.
- Every chart sets `animation: false`.
- **No `grid.containLabel`.** Under ECharts 6, without the legacy plugin, it keeps only axis
  *labels* inside the canvas; axis *names* were laid out at a fixed gap and drawn over rotated
  labels. The default outer-bounds layout contains both.
- **Tooltips** spread `tooltipBounds` from `lib/chart-tooltip.ts`: confined to the chart, wrapping
  at 20rem (a nowrap flagged-day tooltip ran off the window), and `transitionDuration: 0`, so the
  tooltip follows the pointer instead of trailing it for 400ms.
- **Time axes** align their first and last labels to the plot's edges
  (`alignMinLabel: 'left'`, `alignMaxLabel: 'right'`) — centred on the end tick, the last date ran
  16px off the canvas.
- Colours only through `lib/chart-colors.ts`.
- **A self-sizing bar chart is not in a shrinkable box.** `BarChart height="auto"` gives every bar
  30px and sets its own height; its wrapper and the `AsyncBoundary` around it are `shrink-0` in bar
  mode, so a container of fixed height (a narrow screen) scrolls instead of
  squeezing the box and drawing the chart over the note below it. Measured before the fix: the note
  started 107px inside the chart; after, 12px below it, in all six bar-chart widgets.
- **The Add widget preview is as tall as its card would be** (2026-12-20). It starts at the widget's
  default height and grows to what the content needs, by the grid's own measure (`neededBoxHeight` in
  `features/dashboard/composables/fitContent.ts`), because a plot that measures itself - Vendor
  movement's ranked bars - sits in a box that may shrink, and only a card that grows keeps it off the
  note. At the fixed height alone, 10 of the 51 previews drew text over other text in each language,
  measured on real data at 1440px; after, none did. (The measure also matches the lines of one wrapped
  sentence in four previews, the same before and after, checked by eye.) While a preview loads, its
  skeleton fills it, as at the fixed height: the content is measured, never the skeleton.

## Filters

Use `FilterBar` with labelled `Field` controls, up to four fields and a checkbox. The label gap is
`--field-gap` (6 px). Put extra controls in the `more` slot and mark their removable choices with
`more: true`. The button counts only these active choices. Each chip clears one applied value.
Clear all leaves permanent choices such as the rule, delivery or threshold alone. The heading owns
the sort and export controls. A page-size list stands beside pagination. Name these controls for
screen readers.

- Declare public parameters with `useFilterAddress`. Restore the page after the filters. An edit
  replaces the current entry and returns to page one. A tab change leaves the previous list alone.
  Keep personal searches, the audit actor, account ID, IP address and risk thresholds local. Devices
  keeps its search in tab memory until sign-out. The audit request link still uses `request`.
- Choices apply immediately. `useFilterText` waits 300 ms for ordinary searches. The slowest requests
  measured for New models, import history and planning exceeded one second, so their text filters
  wait for Enter or blur. An exact choice from a planning suggestion also commits. The same explicit
  submission protects audited lookups and whole-value fields. Reject an invalid value locally.
  Apply inside the picker commits a custom period.
- Send the abort signal with the request. Retain the previous response during a change and dim the
  rows. `FilterResults` announces a returned count once. Hold exports until the response and applied
  filters agree. For monitoring, the CSV and JSON buttons both stop above 10,000 rows. A local
  inventory search exports the groups and rows on screen. An unfiltered inventory keeps its original
  full JSON snapshot.
- Operational routes omit parameter constraints on screen. Match the exact registered source
  and keep it available in the expanded row. Recorder retries and dropped events belong above
  the table. The regular recording state belongs below the rows.

## Tables

- **Use `DataTable` for new tables.** Monitoring uses its heading and foot slots, 16 px inline cell padding,
  12 px medium column headings and rows of 40 px or 48 px for two lines. Use the same padding for headings
  and cells. Set `numeric` to align the heading and values at the inline end. A sortable column reports
  `aria-sort` and emits the proposed direction so the page can apply the correct order.
- **Open details in place.** Give the arrow an accessible name specific to its row. Enter or Space toggles
  it and keeps focus there. A click on a cell also opens the row unless it targets an interactive element or
  selects text. Several rows can stay open. Rows have stable keys. Changing a filter can clear the open set.
- **Keep status in the table.** Loading uses pulsing row placeholders. An empty table gives the reason and
  can offer an action. A failed request uses `AsyncBoundary` with a retry inside the affected block.
- When columns do not fit, put secondary facts in the details. Only the permission matrix, advanced Explorer
  results, uploaded-file preview and binding timeline have data-dependent columns that allow horizontal scrolling.
- **Keep every measure reachable.** The risk list and import history use the compact table with 8 px
  inline padding in both headings and cells. Give the name column space to shrink and show the full
  name in the opened row. Move secondary values into that row before columns would go off screen.
  In a split risk view the last two measures join the other details. A masked identifier still has
  details, but no identifier actions. Its visible text is unsafe as a key because two masks can match.
- **Show the server's order.** Pass the actual sort to the table even when the heading is read-only.
  The list puts the measure that decided the order first. The data quality view uses the count before
  screens where the reader has one. Page headings and disclosure fields do not set export headings.
- **A table that scrolls sideways has a positioned scroll box** (`relative overflow-x-auto`). A
  visually hidden "Actions" header is `sr-only`, which is `position: absolute`, and an overflow box
  clips an absolutely positioned element only when the box is its containing block. Unpositioned,
  the label was laid out past the table's end and the page grew to reach it: at 375px, Campaign
  lists was 483px wide, the API clients page 456px, and saved queries 505px once a query had a long
  unbroken name - 375px with a short one, so it hid behind the data (2026-11-12). Paint containment
  (`contain-paint`, the permission matrix) bounds it as well. `tests/unit/lib/scrollBoxes.spec.ts`
  fails on a box that is neither.

## The binding timeline's axis

`features/timeline/TimelineChart.vue` is HTML, not ECharts. Its axis observes its own width
(`ResizeObserver`), measures each label in the scale's font (canvas `measureText`), and places
labels only where they fit: the axis's first day in the label column against the origin, its last
day at the right end, Januaries (which carry the year) first, then other months, each skipped — its
tick kept — when it would touch a neighbour or the edge. Percent positioning alone drew
"Dec 27, 2025" over "Jan 2026" (42×9px) at every width.

## Device images

`features/devices/DeviceImage.vue` fills its tile edge to edge (`object-contain`, white plate). Its
placeholder (silhouette + initials) renders only when there is no photo: a `v-else` bound to the
"unverified" badge drew it over every verified photo and squashed the photo to 110×25. Catalogue
images are normalised to the verified images' standard — 800×800, the device's long side 752px —
see ADR-011's amendment.

## Controls

- **Heights follow density.** In compact, normal and comfortable layouts, `--control-h` gives 28, 32 and
  36 px at normal text size. `--control-h-sm` gives 24, 28 and 32 px. Both grow with the text preference.
  Adjacent controls take the same size. `Button` has primary, secondary, danger, ghost and link variants.
  A link-style button performs an action. Use a real link for navigation.
- **Fields share a label.** `Field` gives its slotted control the label's id, the current description and
  invalid state. The hint and the alert are mutually exclusive. Both gaps measure 6 px. `TextField`,
  the native `Select` and `Search` use the `control` utility with 14 px text and a 1 px `--c-control` edge.
  Search has a named clear button. A checkbox has a 16 px mark and a 24 px target. The switch has a
  24 px target around its 20 px track. Name every `IconButton` and use `Icon` for the shared drawings.
- **A state has words and a dot.** `StatusBadge` takes one of five tones. Set `dot` to false for a category.
  `Notice` has room for one action. Information and warnings use `status`, danger uses `alert`.
- **A disabled control does not answer the pointer.** Hover backgrounds are `enabled:hover:`
  (Button, the pager), or `not-aria-disabled:hover:` where a control is disabled through
  `aria-disabled` so that its reason still shows on hover (`SegmentedControl`).
- **A label that names a control operates it.** `Toggle`'s label is `for` the switch, so the
  words toggle it, not only the 36×20px track.
- **Use `SegmentedControl` for a choice** within a form or view. Its radio group has one Tab stop.
  Arrows, Home and End focus and choose an enabled option. Explorer keeps a draft for each dataset.
- **Use `Tabs` for parts of a page**. Links have addresses, an `aria-current` marker on the selected
  part and separate history entries. Omit links that need a permission the reader lacks. A tab with
  no data opens and explains why. Simple Explorer results alone use local buttons to keep identifiers
  out of addresses. Arrows move focus in reading order. Enter or Space opens the focused panel.
- **A menu of links, buttons and choices is a disclosure**, not `role="menu"` (the account menu):
  `aria-expanded` and `aria-controls`; Escape closes it and returns focus to its button; tabbing
  past the last item closes it. A menu role promises arrow keys and roving focus. A choice inside it
  keeps its own keyboard: the account menu's theme and language are segmented controls.
- **Dialogs.** A form dialog's primary button is `type="submit"` and the dialog listens for
  `submit`, so Enter submits; a destructive confirmation does not listen, so it needs its button.
  `Modal` starts focus on the first enabled field, including a text area or the selected radio option.
  With no field, put the safe action first in the footer. Cancel uses the `ghost` variant. A read-only
  dialog with neither starts on its heading. Omit the body slot if the description says enough.
- **A password field can be revealed** (`TextField`'s `revealable`): a real button in the tab order
  that says what it will do, back to hidden as soon as the field is cleared.
- **A field for Latin letters says so** (`TextField`'s `latin`: a username, a key), so that on a Persian page it is
  left to right before anything is typed, like the password beside it.
- **Charts draw in the person's typeface**, which they did not before: with no `fontFamily` set, ECharts used
  a generic sans-serif whatever the page was in.
- **A field that arrives with the next step takes focus on mount** (`autofocus` on `TextField`). The
  attribute alone works once per document, so the second step of a form left focus on the body.
- **A refused form puts the keyboard back** (`features/auth/refocus.ts`): in the field that is wrong, or an empty one,
  or the first. Fields are off while a request runs, and a browser takes the focus from a field that is turned off,
  so on three forms the next key went nowhere until 2026-12-03. happy-dom leaves the focus there:
  `refocus.spec.ts` says how a test stands in for a browser.
- **A focus ring inside a clipping frame is drawn inside** (`focus-visible:-outline-offset-2`):
  segmented controls, the account menu's items.

## Explanations

The page keeps the data date, units, counted entity, estimates, risk qualification, warnings, flagged days,
omissions and reasons for empty results or refusals. Record each decision on longer messages in the
[register](../design/help-texts.md) before shortening or moving it. Add the destination text in the same change.

Use `HelpTip` beside a label, figure or heading. `Card` and `WidgetFrame` offer the `help` slot. A click, Enter
or Space opens the short explanation. Hovering alone has no effect. `KpiCard` includes the precise number.
Browser `title` is reserved for an alternate calendar date and the full form of a clipped name.

`usePopover` keeps the tip 6 px from its trigger where space permits and 8 px inside the window. It positions
the panel within the closest open native dialog. Tab stays in the active popover. Escape closes that layer
and restores focus. When an article exists, **Read more** opens the nonmodal `HelpPanel` at the page's inline
end. The article has its own address under `/help/`. Inside a dialog it opens in another tab to keep the
dialog and its fields intact. English and Persian articles share topic and section ids and load on demand.

The Help Center (`/help`, W10) holds 53 articles in each language: a topic for every module of the sidebar in five
parts - what it is, how to use it, how it is worked out, its limits and how it is misread - one article for each of
the 33 dashboard widgets, and the terms and guides they share. They live in `features/help/articles/`, one JSON file
per language with the same ids, parts and block shapes. `articles.spec.ts` fails on a part missing in one language,
a `?` or link to an article or part that does not exist, a widget type or module without its article, a Persian line
that opens with a Latin word, a quantity in Latin digits, and a message of twelve words or more without its mark in
the register. Search reads Persian as it is typed: Arabic and Persian letters, a half-space, a space or nothing, and
Persian, Arabic and Latin digits are the same. An example takes one named day's real figures rounded to three
significant digits, public vendor and model names, made-up identifiers of the right shape, and no group under 1,000
(the owner, 2026-12-19). A new widget type brings its article in the same change.

## What a person can change

Language, theme, typeface, text size and weight, line spacing, density of tables and forms, accent, corners
and animation, at `/settings/appearance`. The two changed from anywhere - theme and language - are also in
the account menu under Preferences, as the same choices (ADR-034). ADR-023 has the reasoning; what a new
page needs to know is short.

- **Use the tokens and it follows.** Each setting is an attribute on `<html>` that changes tokens
  (`appearance.css`), so nothing in a component mentions them. A size written as a literal does not grow
  with the setting, and `appearanceReach.spec.ts` fails on one.
- **A chart sets its option through `setThemedOption`** and redraws on `useChartRevision`. A canvas is out of
  CSS's reach: the typeface, the sizes and the corners are handed to it there. Sizes in a chart's option
  stay plain numbers, written for the default.
- **`motion-safe:` and `motion-reduce:` are ours** (`tokens.css`): they read `data-motion`, which already
  holds the person's setting and the system's preference, and nothing else may read
  `prefers-reduced-motion`.
- **Density reaches `table`, `form` and fields, through `--spacing`.** Padding in one of those has to come
  from a spacing utility to follow it.
- **An accent is six fixed colours, none red, amber or green.** A new one needs both its blocks, and
  `accentContrast.spec.ts` computes its contrast from the stylesheet.

## The pages before sign-in

`AuthShell.vue` is their frame: a night-blue brand panel and a form, in one card, which folds to a band
above the form below `md`. The panel's colours are tokens of their own, `--brand-night-*`, the same in
both themes, as the README's banner is. Nothing on it moves: this page is seen daily, and it says what
this is and nothing else.

The second step replaces the form rather than being a route, because there is nothing to link to and
its ticket must not outlive the page. Recovery is a route, `/recover`, and its wording is deliberate:
the server answers the same whether or not the account exists, so the page says what is true for
everyone and shows no masked address.

**The captcha** (`CaptchaField.vue`, ADR-026) was the first Persian element of the product, set right to
left whatever the page's language: the picture with a "New picture" button, the answer box (`dir="rtl"`, `lang="fa"`), and an
on-screen keyboard of exactly the characters the server says a captcha may hold. Its face is the
`--font-persian` token, Vazirmatn, the only web font the page loads for it - restricted by `unicode-range`
to Arabic script, so no other page downloads it. It appears only once the server asks, and stays for the
rest of the visit; the words around it are in the page's language.

**A refusal is told in the page's words**, in both languages: the page takes the reason from the API's code or
field and the words from its own messages (ADR-033, Decision 9).

## Colour for words

On a composition bar, `barLabelColor` in `lib/chart-colors.ts` chooses the higher contrast of black and
white against the resolved segment colour. Recalculate on `useChartRevision` because both theme and palette
can change a fill. Gains and losses use the success and danger text tokens. Quiet words on a tinted audit
row use `--c-text-secondary`.

Status colours are light enough for a dot, a bar or a border, not for a word at 11-12px: warning
text measured 2.42:1 on its own subtle ground, success 3.57:1, danger 4.40:1, under WCAG AA's
4.5:1. So each has a text token at a reading weight, the same hue:

| Token | Light | Dark |
|---|---|---|
| `--c-warning-text` | 52% — 5.00:1 on warning-subtle | = `--c-warning` — 7.22:1 |
| `--c-success-text` | 50% — 4.98:1 on success-subtle | = `--c-success` — 6.09:1 |
| `--c-danger-text` | 52% — 5.23:1 on danger-subtle | 70% — 5.37:1 |
| `--c-text-muted` | 53% — 5.27:1 on white, ≥4.53:1 on every subtle ground | 65% — 5.48:1, ≥4.53:1 |

**Words use the `-text` tokens; marks - dots, bars, tracks, borders - keep the plain ones**, so a
status dot is the same colour in every component. A tone map that colours both keeps two keys,
`fg` and `dot` (StatusBadge, PlanSummary, RiskLevelBadge). An icon that identifies a control needs
3:1 (the light-theme sun uses `--c-warning-text`). Contrast is computed, not judged: OKLCH →
linear sRGB → WCAG luminance, against every ground the text is placed on. Never dim a row with
`opacity` to de-emphasise it - it takes the row's status text below AA; quieten its name instead.

## Figures and words

- **A date on an English axis or tooltip follows the page** (`Dec 9, 2026`). Use `axisDay` on a scale
  and `plainDay` or `plainRange` in plain text. The Persian axis keeps its compact Jalali form and the
  tooltip gives both calendars. A valid GSMA allocation day goes through `allocationDay` and `DateText`.
  Leave unrecognised catalogue text as supplied.

- **Every number goes through `lib/format.ts`**, fixed `en-US`. Never `toLocaleString()`: it uses
  the browser's locale, and a fa-IR browser printed Persian digits in the pager. On a Persian page the same
  functions write Jalali dates and Persian digits, and keep identifiers in Latin digits
  (`22-internationalization.md`).
- **A date on a page is `DateText`, an identifier `IdentifierText`** (ADR-033, Decision 6): the first carries the
  Gregorian date or the exact moment on hover, the second keeps a number from being drawn back to front in Persian.
  **Use DateInput for one day and PeriodField for a period.** Both open the same DatePanel, with a Monday
  start in English and Saturday in Persian. Its heading opens months, then years, inside the panel.
  The calendar button is 24 px. Escape returns focus to the button. The panel follows the field inside
  the nearest open dialog or on the page and closes when its field leaves the window.
  Ready periods take effect immediately. In a custom period the two endpoints and optional 24-hour times
  stay together until Apply. State which periods end on the last day in the data.
- **A name cut to fit its box is `truncate-name` on a `<bdi>`** (`tokens.css`), so it is cut at its own end in
  either language. `truncate` cuts at the end of the page's line: on a Persian page that is where an English name
  begins, and "Top vendors by movement" showed as "…by movement". `truncate` stays right for words in the page's own
  language. The page heading can be cut at the name's own end. Keep the whole name available
  when cut and show it in the dashboard switcher.
- **A grid that gets its columns at a breakpoint starts with `grid-cols-1`** where it holds a table. Without it the one
  column of a phone grows to the table's width: the device page scrolled 140 px sideways until 2026-12-03.
- **Signed decimals** use `formatSignedDecimal` (grouped, never "-0.00"); their colour is chosen
  from the value as shown, not the raw one.
- **A share above zero never reads 0.** `formatPercent` prints "<0.1%" (or "<0.01%") when a
  positive value would round to zero.
- **A count appears once it is known.** "0 total" during the first load read as "no users".
- **One and many.** "1 model", "1 IMEI", "1 of 30 days has data".
- **A missing value is left out, not drawn as an orphaned dash** ("TAC · 200.0 MB", not
  "TAC · — · 200.0 MB"), and a figure that cannot exist is said in words ("New since the first
  delivery"), never shown as 0.

## Motion

Functional only: ~150ms typical, 300ms at most for anything that answers the reader (ADR-005 and
its 2026-10-08 amendment). Three deliberate exceptions run longer because they report work, not a
response: the determinate progress fill (500ms, smoothing between 1.5s polls), the indeterminate
sweep (a 1.4s loop) and the pulse of a loading skeleton or a "running" dot. The question before
any motion is how often it is seen: what happens tens or hundreds of times a day gets none - the
press is the one exception, because it is the feedback that the click registered.

**Curves** (`tokens.css`), which replace Tailwind's softer ones, so the `ease-out` and
`ease-in-out` utilities use them too: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for what
arrives, presses or retargets - entrances, the press, the bars; `--ease-in-out: cubic-bezier(0.77,
0, 0.175, 1)` for what moves or morphs in place - the gear, the theme icon, the switch knob. Never
`ease-in` on UI. **Durations** by what moves:

| Token | Value | Used for |
|---|---|---|
| `--duration-press` | 120ms | a button giving under the pointer, and its colour change |
| `--duration-popover` | 150ms | the user menu, the KPI popover |
| `--duration-dialog` | 200ms | a dialog and its backdrop |
| `--duration-turn` | 250ms | the settings gear's 45deg turn |
| `--duration-morph` | 300ms | the theme icon, sun to moon, and its colour |

**What moves, and how** - all measured in the browser (`getAnimations()`, transition events):

- **Press**: `motion-safe:enabled:active:scale-[0.97]`, transition on `scale` (in Tailwind v4,
  `scale-*` sets the `scale` property, not `transform`). `Button`, `Pagination`, the dialog's close
  button, the Explorer's icon buttons. Hand-built buttons were moved onto `Button` and `Pagination`
  (the import history's pager, the import page's Cancel and Import again, the Search buttons, the
  device-image form, the TAC activation) so every button presses alike; `Button` gained `lg`, the
  38px of a full-size field beside it. Not rows, nav links or segmented controls.
- **Popover and menu entrance**: `@starting-style` via `starting:opacity-0
  motion-safe:starting:scale-[0.97]`, `origin-top-right` (the corner under the trigger), 150ms.
  No exit animation: the reader is already looking elsewhere.
- **Dialog entrance**: `Modal.vue`'s scoped style - `dialog[open]` transitions opacity and scale
  from `@starting-style`, `::backdrop` its opacity, 200ms from the centre (a dialog is not
  anchored to its trigger). No exit.
- **Bars move by `translate`, never `width`** (width is layout on every frame): a full-width fill
  slid left by what is still to do, clipped by its track - the progress bar, the capability bars.
- **Hovering a chart, a table row or a nav link changes at once**: tooltip `transitionDuration: 0`;
  rows, nav links and DOM-drawn chart bars carry no transition. Colour on pressable controls changes
  in `--duration-press`, on the theme icon (`ThemeIcon`, the sun that becomes a moon) in
  `--duration-morph`, on other controls in Tailwind's default 150ms.
- **Hover motion only where a pointer hovers**: Tailwind gates `hover:`; hand-written `:hover`
  rules sit in a media query - `(hover: hover) and (pointer: fine)` for the gear, which moves - or a
  tap leaves them stuck.

**Reduced motion is less motion, not none.** Nothing moves, scales or turns; fades stay. Movement
is opt-in where it is written - `motion-safe:` on presses and entrances, `motion-reduce:` on the
switch knob, the bars and the sweep - because a global rule cannot tell a fade from a slide (the
old one, which cut everything to 0.01ms, removed both). Opacity loops keep running: the loading
skeleton, a running import's dot, the busy-worker dot, an image loading - they say "working", and
the product owner chose to keep them. The pending spinner pulses instead of turning, because a
still ring with a gap reads as stalled.

**Theme switching changes everything in one frame.** `lib/appearance.ts` sets `data-theme-switching`,
applies the theme, forces a style pass, removes the attribute and forces another, all
synchronously; `tokens.css` disables every transition under the attribute. Measured on the Users
page: switching with the attribute left out started 57 transitions, mostly colours on controls;
with it, 5 - all the theme icon's own (its colour, three transforms, the rays' fade). **The first paint
is already in the reader's theme**: `public/theme-init.js` runs from `<head>` before the bundle,
a file rather than inline script because the security model allows no `unsafe-inline`; it must
follow `lib/appearance.ts`'s key and rule.

**The indeterminate sweep** (`ProgressBar`, an import stage that cannot be counted) is the
`--animate-indeterminate` token: translate −100% → 300% of a bar a third of the track, 1.4s.
Under reduced motion it is a faint full-width band, because a still third would read as 33%.

## Responsive targets

- **No horizontal page scroll at 1920, 390 or 320px** (320px is the WCAG reflow width). Checked on
  all 20 pages on 2026-10-07.
- Selects and inputs are `max-w-full` (a select is as wide as its longest option — "Device for the
  Automatic Processing of Data (APD)" pushed a 320px page sideways); minimum widths are
  `min-w-[min(18rem,100%)]`, never a bare `min-w-[18rem]`.
- Wide tables scroll inside their own wrapper; the permission matrix's wrapper also needs
  `contain-paint` (without it the role headers widened a 390px page by 80px even with
  `overflow-x: auto`).
- **The phone's drawer is sized for a finger** (ADR-034): 44px rows and buttons, 52px for the account, 36px
  choices. A row added to it takes `h-11`; `shell.spec.ts` fails on a smaller one.
- **A menu fits the window it opens in**: a greatest height, and it scrolls inside. Measured on a phone on
  its side (667x375): the account menu's top was 60px above the window without it, 8px inside with it. And its
  width: a menu that would cross the window's edge on its own side opens toward the other, and keeps 8px inside
  when it fits neither (`ActionMenu`) - the dashboard's More menu opened 144px past a 390px window.

## Stacking

- The sidebar is `z-40`, above any in-page sticky layer, and does not clip: the account menu opens past its
  edge. What could spill while its width changes clips itself (the brand row, the account button) or
  truncates (every label) - measured, nothing drawn past the edge in any frame of the widening.
- A table with sticky cells gets `isolate` on its scroll wrapper, so its `z-10` ranks only within the
  table (the permission matrix's first column slid over the top bar).
- The header host uses `z-30`. A separate 90% surface layer behind its contents holds the blur so
  fixed panels stay positioned against the viewport. The header measures itself into `--header-h`.
  The image selection bar sticks at that offset. Document scroll padding adds another 16 px for focus.

## How a UI fix is proven here

Screenshots of the browser pane at an emulated 1920px are slow and come back scaled and cropped, so
layout claims are proven by **measurement**, and by the same rule as backend fixes — reintroduce the
bug and watch the check fail:

- **DOM sweep** (run in the page): framed siblings closer than 4px (touching), framed grid items
  whose content ends more than 60px above their bottom (dead space), grid columns ending more than
  150px above their row (short column), intersecting text boxes (overlap),
  `scrollWidth − clientWidth` (horizontal overflow). Navigate with the app's router so the helper
  survives; run long loops detached.
- **Canvas charts:** import the dev build's ECharts module, `getInstanceByDom`, and walk
  `getZr().storage.getDisplayList()` text elements for anything outside the canvas or overlapping.
- **Prove the fix:** restore the old file (`git show HEAD:<file> > <file>`), let Vite reload,
  measure the defect, restore the fix.

## Design audit, 2026-10-07

The product owner asked for the design to be measured with Emil Kowalski's design-engineering
skills. Four reviewers read the frontend, one per skill — motion (`improve-animations`),
realistic worst-case data (`break-ui`), component polish (`emil-design-eng`) and phones
(`mobile-native`) — and four separate verifiers then tried to refute each of the 56 findings at
its file:line. None was refuted: 37 confirmed, 9 confirmed with a corrected location or
severity, 10 needing a real device. Final severity: 3 high, 14 medium, 39 low; 13 proposed fixes
were corrected on the way (in Tailwind v4 `scale-*` sets the `scale` property, which a
transition on `transform` does not ease, for one).

The owner chose to take the work in phases, asked before each:

| Phase | Scope | State |
|---|---|---|
| 1 | Defects with no taste decision: the cascade, the frozen sweep, wrong device figures, tooltip glide, import pages, figures and words, controls | **Done** on `feature/design-audit-fixes`; the cascade change approved from before/after screenshots |
| 2 | Accessibility and keyboard: user menu name and keyboard model, Enter in dialogs and initial focus, segmented-control focus ring and arrow keys, light-theme status-text contrast (warning text 2.42:1) | **Done** on `feature/design-audit-phase2`; the owner chose a disclosure for the user menu, one `SegmentedControl`, the text tokens with darker muted text, an "i" button on KPI cards, and one parked query per Explorer dataset |
| 3 | Motion system: tokens, press feedback, menu and dialog entry, theme switching, gear and theme-icon timings, reduced motion | **Done** on `feature/design-audit-phase3`; the owner chose short functional entrances, press feedback on buttons (hand-built ones moved onto `Button`), the gear's turn kept but shortened to 250ms (from 400) and the icon's morph to 300ms (from 500), fades-only reduced motion with the "working" loops kept, and nav links that snap like rows. The two hand-written hovers were gated here, not in Phase 4 |
| 4 | Phones: 16px fields on touch screens (iOS zooms on focus), charts that trap vertical scrolling, `dvh`, `theme-color`, `select-none` on control chrome | Waiting; half need a real device |
| 5 | Data decisions: GSMA's "Not Known" brand sentinel (moves approved image keys), length limits on user names | Waiting; the owner's call |

## Change record

| Date | Change | Commits (PR #28) |
|---|---|---|
| 2026-10-06 | AsyncBoundary gap and load-only min-height | 740db1a |
| 2026-10-06 | SplitView for Explorer and Risk; timeline in the main column | 20f0ca1 |
| 2026-10-06 | Timeline axis labels by measured width | 1bf8e1a |
| 2026-10-06 | DeviceImage placeholder no longer over photos | 3a4142b |
| 2026-10-06 | Card header wraps; chart tooltips confined | 5900648 |
| 2026-10-06 | Dashboard pairs line up | 4f4e5f7 |
| 2026-10-06 | Lookup frame, top bar z-40, sticky settings menu | dd9f972 |
| 2026-10-07 | Charts without containLabel; end labels aligned | 8dc217e |
| 2026-10-07 | Relationships two columns; risk analysis cap | b6c7938 |
| 2026-10-07 | Data quality stacking; template form under the cards | 8fb346b, 97c3944 |
| 2026-10-07 | Matrix contain-paint; 320px fits | b6320de, 373bbe2 |
| 2026-10-07 | Review fixes: pagers flush, panel header, no stale grid | 4c067b3 |

Design audit, Phase 1 (`feature/design-audit-fixes`):

| Date | Change | Commit |
|---|---|---|
| 2026-10-08 | Device page: no percentage change for a model new since the first delivery | e0c0da5 |
| 2026-10-08 | Indeterminate sweep moves (keyframes as a theme token) | 74481a3 |
| 2026-10-08 | Chart tooltips without glide | 2dfd0a3 |
| 2026-10-08 | Import pages: "Not finished", a wide preview scrolls in its card | 292754b |
| 2026-10-08 | Figures and words: en-US counts, plurals, "<0.01%", counts once loaded | 4a65eae |
| 2026-10-08 | Controls: no hover while disabled, switch label, Try again is a Button | 21ef991 |
| 2026-10-08 | Base defaults in `@layer base`: coloured borders and round focus rings show | a7541c2 |
| 2026-10-08 | Every button variant the same height | 9da4ae6 |

Design audit, Phase 2 (`feature/design-audit-phase2`):

| Date | Change | Commit |
|---|---|---|
| 2026-10-08 | Status and muted text pass WCAG AA in both themes | fe6a7fd |
| 2026-10-08 | `SegmentedControl`: one component, the radio and tabs keyboard contracts | c2115bd |
| 2026-10-08 | Explorer parks each dataset's query | cea2ff1 |
| 2026-10-08 | User menu as a disclosure, named on phones | 93e5b31 |
| 2026-10-08 | Dialogs: Enter submits, focus starts on the first field | 3ff2755 |
| 2026-10-08 | KPI definition behind a focusable "i" button | 17431bf |
| 2026-10-08 | Focus after a failed sign-in, theme cards, upload input | 00f4c49 |

Design audit, Phase 3 (`feature/design-audit-phase3`):

| Date | Change | Commit |
|---|---|---|
| 2026-10-08 | Motion tokens; reduced motion removes movement, keeps fades; bars slide by translate | 804eecf |
| 2026-10-08 | Press feedback; hand-built buttons onto `Button` and `Pagination`; `Button` size `lg` | ce17e01 |
| 2026-10-08 | Menus, popovers and dialogs arrive (150 / 200ms) | acf338e |
| 2026-10-08 | Theme switch in one frame; first paint in the reader's theme; gear and icon timings | b7d7c0e |
| 2026-10-08 | Rows, nav links and chart bars change at once; busy dims fade | 1a2f537 |
| 2026-10-08 | Drop zone no longer flickers under a dragged file | db0c70a |
| 2026-11-05 | The page keeps the wheel: containment on overlays only, charts zoom on Ctrl + wheel | see git log |
| 2026-11-26 | Help: guides and the API reference; its guides wrap above the page on a phone; a Help page opens at its top | see git log |
| 2026-11-27 | The Persian captcha on sign-in and recovery: right to left, Vazirmatn, an on-screen keyboard | see git log |
| 2026-12-02 | The sidebar in place of the top bar; theme and language in the account menu (ADR-034) | PR #105 |
| 2026-12-03 | The sign-in pages in Persian; a refused form puts the keyboard back; every tab named in the page's language | PR #108 |
