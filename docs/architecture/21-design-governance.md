# Design governance: direction, references, what to keep, what needs approval

**Status:** adopted 2026-12-02 from the product owner's UI/UX brief. It is a standing, project-level
requirement, not a one-off task. `CLAUDE.md` carries the short form; this page is the long one, with the
decisions log at the end.

## The aim

A premium product with its own identity: modern, professional, distinctive, accessible, responsive,
consistent across every page, and equally at home in English and Persian. Not a generic dashboard that
imitates a design system. Every change should leave the product more cohesive and more refined, and none
may make it less capable or less distinctive for the sake of uniformity.

## The order of authority

When references disagree, the higher one wins:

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
| **Twelve traps, each with a test that fails** | `CLAUDE.md` UI |
| **The sign-in pages**: the Persian captcha with its on-screen keyboard, recovery that says nothing about whether an account exists | ADR-022, ADR-026 |

## What may be done without asking, and what may not

**Without asking:** minor refinements that keep the established patterns (spacing, alignment, states, copy,
a missing empty or loading state, an accessibility or contrast fix), routine translation and terminology
choices, and the localization infrastructure and RTL corrections the owner approved on 2026-12-02.

**Only with the owner's explicit approval**, proposed first with the current state, the problem, the
recommendation and why, the benefits, the areas affected, the risks, what might be lost, the alternatives,
and a before/after preview where practical:

- navigation changes and global layout restructuring;
- significant changes to the visual identity, the typography or the palette;
- replacing core components across the platform, or a large-scale redesign;
- changes that alter established workflows, and significant frontend architecture;
- removing or replacing functionality;
- changing anything in the inventory above, or simplifying an advanced feature.

When in doubt whether something is significant, ask, and carry on meanwhile with work that does not depend on
the answer.

## Quality bar

The product is for desktop browsers only (owner, 2026-12-12). Run the type check, build and unit tests.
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

## Decisions log

| Date | Decision | State |
|---|---|---|
| 2026-12-02 | These guidelines, the order of authority, and the inventory | Adopted (the owner's brief) |
| 2026-12-02 | **Replace the top bar with a sidebar** after Nili's: expanded 264 px and a 72 px rail, a drawer on phones, status and breadcrumbs in a slim bar above the page. A preview canvas (today against proposed, English and Persian, expanded and rail, light and dark, phone) was given to the owner | **Approved as proposed** (the owner, 2026-12-02), the rail below 1440 px |
| 2026-12-02 | Persian localization and RTL are an active, high-priority workstream | Approved (the owner); see `22-internationalization.md` |
| 2026-12-02 | The calendar and the digits in Persian, and the default language | **Decided** (the owner): Jalali with the Gregorian date on hover; Persian digits for quantities, Latin for identifiers; English the default |
| 2026-12-02 | **Theme and language move into the account menu**, under Preferences: System · Light · Dark, and English · فارسی, the Appearance page's own choices. The owner's comment on the canvas found the sidebar's foot inconsistent (a round theme button and a language pill among rows, the theme icon off the icons' column) and left the design to this work. The foot is now rows of one kind - Help, Settings, the account, Collapse - measured on one column; the menu opens beside the sidebar. The theme icon's morph is kept, beside the Theme label (ADR-034) | **Done** (canvas and PR #105); the owner was offered one-click footer rows instead |
| 2026-12-05 | **The sign-in pages offer the other language**: one quiet link at the form's top end, the other language by its own name and marked as that language, kept in this browser until sign-in (ADR-033, Decision 11) | **Approved** (the owner, on the preview of 2026-12-03); built 2026-12-05 |
