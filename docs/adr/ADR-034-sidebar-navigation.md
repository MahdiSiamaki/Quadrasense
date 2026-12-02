# ADR-034: The sidebar in place of the top bar, with theme and language in the account menu

- **Status:** Accepted
- **Date:** 2026-12-02
- **Decided by:** the product owner approved the sidebar on 2026-12-02 as the preview canvas showed it, with
  the rail below 1440 px (`docs/architecture/21-design-governance.md`, decisions log). On the same canvas the
  owner then asked for the theme and language controls to be rethought, and left the design to this work. So
  the account menu is this work's choice, and the owner's to overturn.

## Context

The application had a single sticky top bar, 56 px tall. It held the brand, eight destinations, the uploads,
the "data through" date, the theme toggle, the settings gear and the user menu in one row. On a narrow
screen the links scrolled sideways inside the bar. The bar's own comment explained the choice: a sidebar
"would spend 240px of horizontal space to hold five links", and dense tables and wide charts need that
width.

The owner's UI brief of 2026-12-02 put sidebar navigation first, with the Nili Design System as the primary
reference. Persian was also made an active workstream that day, so the shell had to work right to left as
well as left to right.

## Decision 1: the sidebar

- **Docked from 1024 px** (Tailwind's `lg`). It is either 264 px wide with labels, or a 72 px rail of icons.
  On the rail each icon's name is still read to screen readers (`sr-only`) and shown on hover (`title`).
- **The width it picks for itself:** full from 1440 px, the rail below. This answers the old comment's
  objection. At 1920 px the full sidebar costs the page nothing, because the page stops at 1600 px anyway.
  Below 1440 px it takes 72 px, not 264.
  - A person's own choice, made with the Collapse row, is kept per device (`localStorage`, `sqm.sidebar`),
    not per account: the right width depends on the screen.
- **Below 1024 px it is a drawer**, a native `<dialog>` like `Modal`. `showModal()` traps focus, Escape
  closes it, and the page behind is inert. It sits at the inline start: the left in English, the right in
  Persian.
- **Two groups.** Insights holds Dashboard, Devices, Explorer, Planning and Risk signals. Data holds
  Imports and Data quality.
  - Each item shows only to someone who can open it, as before. Hiding is a usability choice: the route
    guard and the server still check every page.
  - The current page is marked three ways: its ground, an accent icon, and a bar on the inline-start edge.
- **The foot** holds Help, Settings (the gear keeps its 45° turn), the account, and Collapse.
- **A slim bar above the page**, sticky and 52 px tall. Breadcrumbs sit on the reading side; the uploads and
  "data through" sit on the far side. On a phone it also holds the button that opens the drawer.
- **A skip link** leads past the navigation to the content.

## Decision 2: theme and language in the account menu

The first build put a round theme button and a language pill in the sidebar's foot, among its rows. The
owner's comment on the canvas found this visually inconsistent: the theme icon sat off the column the other
icons share. The comment asked whether the controls should be redesigned, grouped differently or moved.

- **Both move into the account menu, under Preferences**, as the same choices the Appearance page offers.
  - Theme: System · Light · Dark.
  - Language: English · فارسی. Each language is named in itself, and its option carries that `lang`, so a
    screen reader pronounces it correctly.
  - Both are segmented controls: one click either way, and the current choice is visible before anyone acts.
- **The foot becomes rows of one kind**, sharing one icon column and one label column. Measured: icon
  centres 34 px and labels 56 px from the sidebar's inline start, in both directions.
- **The theme icon's morph is kept.** It is in the inventory (`21-design-governance.md`). It is now
  `ThemeIcon`, beside the Theme label, and shows the theme in force: with System chosen, whatever the system
  gives.
- **Where the menu opens.**
  - Beside the docked sidebar, expanded or rail, with its bottom level with the account row.
  - Upward inside the phone's drawer.
  - The sidebar no longer clips (`overflow-hidden` removed), so the menu can open past its edge. The parts
    that could spill while the width animates clip themselves (the brand row, the account button), or
    truncate (every label).
- **It stays a disclosure, not `role="menu"`** (`16-ui-design-system.md`). Each choice keeps its own
  keyboard as a radio group. Escape, clicking outside and tabbing past the end all close it.
- **The language before sign-in is unchanged.** The sign-in pages have no sidebar, and they use the language
  last chosen on the device (ADR-033).

## Rejected

| Option | Why not |
|---|---|
| Keep the top bar, with Persian added | The owner's brief chose the sidebar. The bar could not group its eight links, and on a narrow screen they scrolled inside it |
| The full sidebar at every width from 1024 px | At 1280 px it takes a fifth of the page (264 px); the rail takes 72 |
| The theme button and language pill in the foot (the first build) | Two different shapes among rows, and the theme icon off the icons' column. The owner found it inconsistent |
| One-click rows in the foot: a theme row that cycles, a language row that flips | Keeps both one click away. But a cycling row hides the other choices, and System becomes a third click. Offered to the owner as the alternative |
| Theme and language on the Appearance page only | Language is what someone needs to find when they cannot read the page. Three steps from any page is too far |
| A switch for the theme | A switch has two states, and System - the default - must stay a choice |
| The controls in the bar above the page | That bar carries location and status. Controls there would compete with the breadcrumbs, and on a phone there is no room |

## Consequences

- **The page's width**, measured at each window width against the old layout. Under the top bar the page
  had the window's full width up to 1600 px; the figures are less a 10 px scrollbar.

  | Window | Sidebar | Page, before | Page, now |
  |---|---|---|---|
  | 1280 px | 72 px rail | 1,270 px | 1,198 px |
  | 1440 px | 264 px | 1,430 px | 1,166 px |
  | 1920 px | 264 px | 1,600 px | 1,600 px |

  At 1440 px the full sidebar takes 264 px, as the owner approved; the person can collapse it to the rail.
- **Theme and language take two clicks, not one:** open the menu, then choose. In return the foot is
  consistent, and System and both languages are always visible.
- **The sidebar no longer clips.** Anything added to it must clip or truncate itself (`16-ui-design-system.md`,
  Stacking).
- **Not proved yet: the VM.** It deploys like any change, and nothing on the server depends on it.

## How it was proved

**Unit tests** (`tests/unit/features/shell/shell.spec.ts`, `tests/unit/design-system/SegmentedControl.spec.ts`).
Each fault below was put back on its own and its test failed. Restored, the whole suite passes: 562 tests,
and one skipped.

| Put back on purpose | Test that failed |
|---|---|
| The drawer's menu opens beside, like the docked one | `opens beside the docked sidebar, and upward inside the drawer` |
| The language options lose their `lang` | `holds the theme and the language, as the Appearance page offers them` |
| The permission count in Latin digits | `counts the permissions in Persian digits, a quantity` |
| A language control back in the foot | `leaves the sidebar's foot to rows of one kind` |
| The role names not isolated (`<span>`, not `<bdi>`) | `counts the permissions in Persian digits, a quantity` |
| The space before "·" outside its span, where the template drops it | `counts the permissions in Persian digits, a quantity` |
| The theme icon showing the choice, not the theme in force | `shows the theme in force beside its label` |
| A segmented control that ignores `block` | `sits inline at its own width unless asked to fill its container` |
| A segmented control that drops `lang` | `marks a label written in another language as that language` |

**In a real browser**, against the dev server with the API stubbed, in English and in Persian, at 320, 390,
1280, 1440 and 1920 px:

- No sideways scroll at any width in either language, with the menu open or closed.
- The sidebar is hidden below 1024 px, the rail at 1280 px, and full from 1440 px.
- The menu stays inside the window at every width, and inside the drawer on a phone.
- Its choices sit on one row, with no text cut off. The narrowest case is Persian at 320 px: theme segments of
  112, 50 and 50 px.
- The menu opens 7 px past the sidebar's edge in both directions, its bottom level with the account row.
- In Persian the role line reads right to left as it should: "Administrator", then "·", "۹", "مجوز", by the
  position of each piece.
- While the sidebar widens, nothing is drawn past its edge.
- Each choice was saved to the account (the stub recorded each save).
- The console showed only the existing `<Suspense>` warning.
