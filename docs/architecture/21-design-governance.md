# Design governance: who decides, how interface work is done, what is approved

**Status:** adopted 2026-12-02 from the product owner's UI/UX brief, and extended 2026-12-13 with a second brief, on
system-wide governance. Both are permanent project rules and not one-off tasks.

**This page is the one rulebook for interface work, for Claude Code and for Codex.** `CLAUDE.md` and `AGENTS.md`
point here and repeat only the short form. Conventions for building (spacing, charts, motion, how a fix is proven)
are in [`16-ui-design-system.md`](16-ui-design-system.md). Evidence, decisions and prototypes are in
[`docs/design/`](../design/README.md). **What is approved and waits to be built is in one document,
[`docs/design/roadmap.md`](../design/roadmap.md).**

## The aim

A premium product with its own identity: modern, professional, distinctive, accessible, responsive,
consistent across every page, and equally at home in English and Persian. Not a generic dashboard that
imitates a design system. Every change should leave the product more cohesive and more refined, and none
may make it less capable or less distinctive for the sake of uniformity.

## Who does what

| | Decides | Does |
|---|---|---|
| **The owner** | Every change to the production interface, before it is built | Reviews prototypes, approves, refuses or changes a proposal |
| **Claude Code** | Nothing in the owner's place. It leads the design: it keeps this page, the audit and the proposals | Audits, proposes, builds prototypes, writes specifications, reviews and merges Codex's work |
| **Codex** | Nothing beyond the approved roadmap | Builds, tests and commits it on a local branch, one package at a time. Where the roadmap is silent or cannot be met, it leaves that place as it is, finishes the rest, and asks in its report |

A change that works is not yet acceptable. One that brings a second look, a second behaviour or a needless copy into the
product goes back, however correct its code is.

## Priorities

When two good things conflict, the higher one wins (the owner, 2026-12-13). MCI's security red lines stand above the list.

1. Correct function, security and the integrity of data.
2. Accessibility (WCAG 2.2 AA) and usability.
3. The principles approved for the whole product.
4. Visual and behavioural consistency.
5. Maintainability, responsiveness and performance.
6. Outside components, libraries and skills.

## The order of authority among references

For look and patterns, inside those priorities, the higher one wins:

1. **The product's own strengths and identity** (the inventory below). Preserve what works; refine before
   replacing.
2. **Nili Design System** (`AysanZ/Nili-Design-System`): the primary external reference for visual language,
   layout, navigation, components, Persian UI and RTL.
3. **Stageshow** (a Claude skill): design quality, framing, restraint and motion craft.
4. **Magic UI** (an MCP server): occasional components, micro-interactions and effects.

Persian, RTL, accessibility, correctness, usability and consistency cut across all four. MCI's security red
lines still outrank everything (`CLAUDE.md`).

**All three external references are React; this application is Vue 3.** None of their components can be
used as they are, and React is never added to the application to make one fit. They are read as patterns and
rebuilt in Vue on our tokens (`frontend/src/design-system/`), under our motion and contrast rules. A
pattern whose only implementation is a dependency we would have to add is a decision with an ADR, not a
copy.

### What each is good for here

| Reference | Use it for | Do not use it for |
|---|---|---|
| **Nili** | Sidebar and its collapsed rail, tabs, breadcrumbs, alerts, badges, dropdowns, empty and loading states, tables, pagination; Persian typography (Vazirmatn with Inter), numerals as a formatting decision per value, logical properties throughout, Jalali and Gregorian date pickers | Its palette and type scale wholesale: ours are personal settings (ADR-023), and a reskin would erase them |
| **Stageshow** | Illustrations and short product demos (Help guides, README, empty states, design previews); its review discipline: one focal point, real words only where the story is, every motion has a cause, a still that tells the story under reduced motion | Product controls: it builds faux UI, not working UI |
| **Magic UI** | A rare effect with a purpose: a skeleton-to-content reveal, a progress that reports work | Decoration. Most of its catalogue (tickers, marquees, glows) is motion on things seen many times a day, which our motion rules exclude (`16-ui-design-system.md`, Motion) |

**Emil Kowalski's skills** help review motion and finish, inside our motion rules. **Security skills**, Cloudflare's among them, check
code beside MCI's red lines, and have no say in how anything looks. No outside source brings a second design system into the product.

## The product's strengths: the inventory to preserve

None of these is replaced, removed, simplified or restyled without the owner's explicit approval, even when
an external reference does it differently.

| Strength | Where |
|---|---|
| **Personal appearance**: theme, typeface, text size and weight, line spacing, density, accent, corners, motion, in one contract shared with the API | ADR-023, `lib/appearance.ts`, `appearance-contract.json` |
| **Motion discipline**: functional motion only, two curves, five durations, press feedback, one `data-motion` switch; the settings gear's 45° turn (kept by the owner, shortened to 250 ms) and the theme icon's morph | `tokens.css`, `16-ui-design-system.md` Motion, `App.vue` |
| **Always-visible status**: "data through" freshness, and the upload indicator that follows the person across pages | `App.vue`, `UploadIndicator.vue` |
| **The brand mark**, with the engineered gap between ring and bar | `BrandMark.vue` |
| **Charts that follow the person**: themed through `setThemedOption`, colours resolved for zrender, report mode for exports, no tooltip glide, the wheel left to the page | `lib/chart-*.ts`, `16-ui-design-system.md` Charts |
| **The dashboard builder**: templates, widgets, filtered views, PNG, print and CSV exports | ADR-016, ADR-017 |
| **The Explorer**: simple and advanced modes, the condition tree, the relationship graph, saved queries, the plan summary | ADR-012, `18-explorer-modes.md` |
| **List and detail side by side** (`SplitView`), `AsyncBoundary` layouts, section menus for Settings and Help | `16-ui-design-system.md` |
| **Contrast that is computed, not judged**: `-text` tokens per status, ≥4.5:1 measured | `16-ui-design-system.md` Colour for words |
| **Figures and words**: one formatter, "<0.1%", one and many, *estimated* on every `uniq()` count | `lib/format.ts`, `CLAUDE.md` Counting rules |
| **The traps that cost time once**, most of them with a test that fails | `CLAUDE.md` UI |
| **The sign-in pages**: the Persian captcha with its on-screen keyboard, recovery that says nothing about whether an account exists | ADR-022, ADR-026 |

## The workflow

Interface work goes through six steps (the owner, 2026-12-13). Nothing in the production interface, its navigation, its
behaviour or its shared parts changes before step 4.

1. **Audit** the running application, not only its code.
2. **Recommend**: the issue, its root cause, the pages and parts affected, its severity, the solution, the alternatives,
   the trade-offs, and whether one cause lies behind many pages or the fault is one page's own.
3. **Prototype** in a browser, apart from the product: today beside proposed, English and Persian, the desktop widths, and the
   states (hover, focus, pressed, loading, empty, error, disabled). A choice that matters is shown in more than one version,
   with the recommended one named. Words alone are not enough where a picture is possible.
4. **Approval** by the owner, for each proposal. Approving one does not approve another, nor anything else found on the way.
5. **Build** by Codex, or by Claude Code, from a written specification with criteria and tests: the packages of
   [`roadmap.md`](../design/roadmap.md).
6. **Verify** by Claude Code against the approved prototype, independently of whoever built it.

**After every large feature**, and at least once for each release of the roadmap, the audit is repeated with the scripts in
`tools/design-audit/` and compared with the last one.

## The review

Claude Code checks each interface change against this list before merging it, and Codex checks it before handing over.

- [ ] Approved, and nothing beyond what was approved has changed.
- [ ] The rules of [`roadmap.md`](../design/roadmap.md), section 4, that hold from this package on.
- [ ] Each criterion of its specification, measured again by the reviewer.
- [ ] Beside its prototype: English and Persian, light and dark, 1280, 1440 and 1920 px.
- [ ] Hover, focus, pressed, disabled, loading, empty and error. Long names, large numbers, no rows.
- [ ] Keyboard only, and reduced motion. Nothing is told by colour alone or by hover alone.
- [ ] Type, colour, spacing, alignment and wording follow the tokens, the shared parts and the glossary.
- [ ] Shared parts are used, no new copy was written, and the baselines of the tests went down or stayed.
- [ ] Figures, permissions, addresses, exports and API requests are the same as before, unless the change is about them.
- [ ] `tools/design-audit/measure-page.js` on every changed page: no new target under 24 px, no text under 4.5:1, no new
  scroll box inside a page, layout shift under 0.1.
- [ ] Nothing is more complex than its need, and nothing is slower.
- [ ] Changes to sign-in, permissions, exports or uploads also get a security review.

## What may be done without asking, and what may not

**Without asking:** routine translation and terminology choices, tests, documentation, and code that changes nothing a person can
see or do. Until 2026-12-13 small refinements were on this list. They now need a yes as well, and several may share one question.

**What [`roadmap.md`](../design/roadmap.md) specifies is approved** and needs no second yes, package by package or at the end. Anything
beyond it does.

**Only with the owner's explicit approval**, proposed first with the current state, the problem, the
recommendation and why, the benefits, the areas affected, the risks, what might be lost, the alternatives,
and a before/after preview where practical:

- any visible or behavioural change to the production interface, small refinements included;
- new dependencies, and installing or updating a skill or a tool;
- navigation changes and global layout restructuring;
- significant changes to the visual identity, the typography or the palette;
- replacing core components across the platform, or a large-scale redesign;
- changes that alter established workflows, and significant frontend architecture;
- removing or replacing functionality;
- changing anything in the inventory above, or simplifying an advanced feature.

When in doubt, ask, and carry on meanwhile with work that does not depend on the answer.

## The register

What has been settled, so that it is neither asked again nor undone by accident. A new entry is made in the change that
settles it. Every proposal with its decision, its reason and the versions not chosen is in
[`docs/design/proposals.md`](../design/proposals.md). One that waits for a decision is only there.

**Approved patterns, as the product has them**

| Pattern | Where it is specified |
|---|---|
| Sidebar of 264 px, rail of 72 px below 1440 px; theme and language in the account menu | ADR-034 |
| Breadcrumb and status in a slim bar above the page | ADR-034 |
| 20 px between the blocks of a page; `SplitView` for a list and its detail; `AsyncBoundary` for the four states | [`16-ui-design-system.md`](16-ui-design-system.md) |
| `SegmentedControl` for a choice of two to five, `Toggle` for on and off, `Modal` for dialogs, with their keyboard | [`16-ui-design-system.md`](16-ui-design-system.md), Controls |
| Dates through `DateText`, identifiers through `IdentifierText`, names cut with `truncate-name` | ADR-033 |
| The browser's date field in English, a Jalali one in Persian | ADR-033, Decision 8 |
| Motion: two curves, five durations, one switch | [`16-ui-design-system.md`](16-ui-design-system.md), Motion |
| Personal appearance: nine settings in one contract | ADR-023 |
| A bell in every page's header, with a panel of what happened in the last 30 days, and a choice of what to be told | [`first-and-second-group.md`](../design/first-and-second-group.md), 7 |
| A day with a note: a thin line with a flag on every chart by day, its words in the tooltip, *Notes* in the chart's menu | The same, 14 |
| Certainty in words beside the figure: *Known* and *Likely* for a pair, *Certain*, *Likely* and *Not clear* for a handset | The same, 1 and 8 |
| One dialog for every file that names a number, a SIM or a handset: a reason, and what is left of the day's allowance | The same, 15; ADR-038 |
| Dashboards, widgets, filtered views and exports | ADR-016, ADR-017 |

**Approved by the owner on 2026-12-14, and not built yet.** Until its package is merged, the table above says what is true. Then the row
moves there, and what it replaces goes.

| Pattern | It replaces | Package |
|---|---|---|
| Two lines for a class whose counting changed, a mark, and a note with the size of the step | One line across both methods | W1b |
| One set of shared parts: field, list, search, check box, table, label, notice, help; a test that counts copies | What pages write by hand, and `title=` notes | W4, W9b |
| One page header of 56 px, or 96 with tabs: the name once, its help, the date of the data, the actions | The slim bar with breadcrumbs (ADR-034) | W5 |
| Tabs are links under a moving line. `SegmentedControl` is for the same data seen another way | `SegmentedControl` as tabs | W5 |
| New models as a tab of Devices | A link at the end of a sentence | W5 |
| One picker for days and periods in both calendars. English weeks start on Monday, Persian on Saturday | The browser's date field in English (ADR-033, Decision 8), and two period pickers | W6 |
| Filters that act at once, at most four in view, the rest under **More filters**, what is on as chips | **Apply**, and five layouts | W7 |
| Dashboard cards of one row end together, and none scrolls inside | Fixed heights, and a long list that scrolls in its card | W8 |
| A risk row and an import open in place, under seven columns at most | 15 columns that scroll sideways | W9 |
| Explanations in three steps: a tip, the article beside the page, the Help Center | Method and definitions printed on the page | W4, W10 |

**Refused or given up**

| What | Why |
|---|---|
| A top bar | Replaced by the sidebar (the owner, 2026-12-02) |
| React, or a package that brings it | The product is Vue. Patterns are rebuilt |
| Nili's palette and type sizes as a whole | Ours are personal settings, and a new skin would erase them |
| Copying Nili's code | It has no licence that allows it |
| Decoration that moves on things seen many times a day | The motion rules |
| A list that ignores the wheel until it is clicked | A surprise of its own, for one card in twelve |
| Choosing a device image automatically | It once chose a photograph of an office building (ADR-011) |
| The versions not chosen on 2026-12-14: tabs beside the page's name, New models as a button or a sidebar line, cards that move up, one card to a row, a panel beside the risk list, a gap in the trend or the new method only | Each reason is in [`proposals.md`](../design/proposals.md). The pictures stay at commit `0630f5a` |
| Raising older figures by the size of a change in counting | It would show figures that nobody counted |

**Shared parts:** the list, with how often each is used and what is still written by hand, is
[`docs/design/inventory.md`](../design/inventory.md).

**Known exceptions**

| Exception | Reason |
|---|---|
| The captcha is Persian and right to left on every page | Red lines, ADR-026 |
| Maker and model names and GSMA's device types stay in English on Persian pages | Values of the catalogue. Translating the device types is not decided, so they stay |
| The sign-in pages have a frame and colours of their own | Nothing of the application may show before sign-in |
| Settings and Help have a menu beside the page | Seven and four pages that people move between. From W5 the page header stands above both |
| From W5: Explorer's simple result has buttons that look like tabs | An identifier never goes into an address |
| From W4: the permission matrix, Explorer's advanced results, the preview of a file and the binding timeline scroll sideways in their own box | Their columns come from the data or from the person |
| The gear turns for 250 ms | Kept by the owner |

## Quality bar

The measure is WCAG 2.2 AA and the habits of dense enterprise tools: the work first, few clicks, nothing hidden that
changes what a figure means. The product is for desktop browsers only (owner, 2026-12-12). Run the type check, build and unit tests.
For visible changes, exercise **both languages and both directions** in a desktop browser, in light and
dark themes, including keyboard use. Check narrower and wider windows on both sides of the sidebar
breakpoint. The December pass used 1280, 1440 and 1920 px. Measure layout in the DOM as described in
`16-ui-design-system.md`. Mobile layouts are outside the acceptance criteria.

## The tools

| Tool | Installed | Notes |
|---|---|---|
| Stageshow skill | Project level, `.claude/skills/stageshow`, pinned in `skills-lock.json` (2026-12-02) | Restore on a fresh clone with `npx skills install`. Its files stay out of git; the lock file is the record. Read its `SKILL.md` before using it; its scripts are not run |
| Magic UI MCP | Claude Code's user configuration as `magicui`: `cmd /c npx -y @magicuidesign/mcp@2.1.1`, pinned (2026-12-02) | Tools `listRegistryItems`, `getRegistryItem`, `searchRegistryItems`. `npx @magicuidesign/cli install claude` was not used: it writes the Claude desktop app's chat configuration, which this app's Code tab does not read, and offers to restart Claude, which would end the session |
| Nili Design System | Studied at commit `8543ce3` (2026-11-08) | Its Storybook and website are the visual reference |

What each named skill or library is good for, its licence, its state and whether to install it:
[`docs/design/resources.md`](../design/resources.md).

## Decisions log

| Date | Decision | State |
|---|---|---|
| 2026-12-02 | These guidelines, the order of authority, and the inventory | Adopted (the owner's brief) |
| 2026-12-02 | **Replace the top bar with a sidebar** after Nili's: expanded 264 px and a 72 px rail, a drawer on phones, status and breadcrumbs in a slim bar above the page. A preview canvas (today against proposed, English and Persian, expanded and rail, light and dark, phone) was given to the owner | **Approved as proposed** (the owner, 2026-12-02), the rail below 1440 px |
| 2026-12-02 | Persian localization and RTL are an active, high-priority workstream | Approved (the owner); see `22-internationalization.md` |
| 2026-12-02 | The calendar and the digits in Persian, and the default language | **Decided** (the owner): Jalali with the Gregorian date on hover; Persian digits for quantities, Latin for identifiers; English the default |
| 2026-12-02 | **Theme and language move into the account menu**, under Preferences: System · Light · Dark, and English · فارسی, the Appearance page's own choices. The owner's comment on the canvas found the sidebar's foot inconsistent (a round theme button and a language pill among rows, the theme icon off the icons' column) and left the design to this work. The foot is now rows of one kind - Help, Settings, the account, Collapse - measured on one column; the menu opens beside the sidebar. The theme icon's morph is kept, beside the Theme label (ADR-034) | **Done** (canvas and PR #105); the owner was offered one-click footer rows instead |
| 2026-12-05 | **The sign-in pages offer the other language**: one quiet link at the form's top end, the other language by its own name and marked as that language, kept in this browser until sign-in (ADR-033, Decision 11) | **Approved** (the owner, on the preview of 2026-12-03); built 2026-12-05 |
| 2026-12-13 | **System-wide governance**: Claude Code leads the design and reviews, Codex builds what is approved; the priorities, the six steps, the review and this register | Adopted (the owner's brief) |
| 2026-12-13 | The first audit of the whole interface, nine proposals and a list of faults, with prototypes ([`docs/design/`](../design/README.md)) | **Approved** 2026-12-14, all of it: the rows below |
| 2026-12-14 | **Correct the wrong figures on Network planning**: the trend that adds up every run of a delivery, and the Delivery list that repeats one (faults F1 and F2, package W1 in [`roadmap.md`](../design/roadmap.md)) | **Approved** (the owner) and built the same day: one point and one entry for each delivery, and the publishing time sent with its zone. On the laptop 31 October reads 64,882,939 numbers ready for LTE or 5G, not 259,531,718. Nothing else in `docs/design/` is approved by this; the next row approves it |
| 2026-12-14 | **Everything else in [`docs/design/`](../design/README.md)**: proposals 1 to 9 and F10, each in version A, faults F3 to F9, F11 and F12, and the smaller corrections. English weeks start on **Monday**. The proposals had been drawn one by one: 36 places where they disagreed with each other or with the product are settled in [`roadmap.md`](../design/roadmap.md), section 8 | **Approved** (the owner). The roadmap is the one document it is built from, package by package (W1b to W11), and no package needs another yes. GSMA's device types and the outside skills were not decided |
| 2026-12-19 | **A custom period keeps both ends, and an old link with one is mended** (W6): only a start reads as from that day to the latest, only an end as from the first recorded day to that one, on Audit log and New models, and the period field names the open end | **Decided** (the owner) |
| 2026-12-19 | **The Help Center's examples are rounded real figures**: one named day, three significant digits, GSMA's public vendor and model names, every MSISDN, IMSI, IMEI and ICCID made up in its own shape, and no group under 1,000 | **Decided** (the owner) |
| 2026-12-19 | **Device class mix stays a split of 100%**: counted by subscribers, the card says that one person with two classes is in each, and its article says why Distribution's shares run higher | **Decided** (the owner) |
| 2026-12-19 | **No range badge on an operations card**: it shows the system's state, not the data's days. Quick lookup keeps "Current population", and the Explorer card says "Days set by its query" | **Decided** (the owner) |
| 2026-12-23 | **Fifteen features as one** (proposal 10): the first two groups of the feature study, with five decisions: 10,000 rows of identifiers a person a day, who decides about a held file, who writes notes, iPhone pairs as *Likely*, and the swap check inside the product only | **Approved** (the owner), on a prototype that was the product itself on made-up data |
| 2026-12-21 | **A day with no delivered neighbour is drawn as a dot** on Active network population: before the population is first built only the latest KPI's day has a value, and the card showed an empty plot; a day between two gaps had been hidden the same way since 2026-10-09 | **Approved** (the owner) |
