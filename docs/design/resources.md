# The named skills and libraries

**Read** 2026-12-13, from each one's own repository or site. Nothing was installed or updated, and none of their scripts
was run. The rule they are judged by is in
[`21-design-governance.md`](../architecture/21-design-governance.md): the product comes first, Nili is the reference for
patterns, everything is rebuilt in Vue on our tokens, and React is never added.

## In short

| Resource | Installed | Use it for | Recommendation |
|---|---|---|---|
| Nili Design System, with its Tabs | Cannot be: it is React, and has no licence to copy | Patterns: tabs, header, tables, dates, Persian type | Keep as the reference. Copy no code |
| Emil Kowalski's skills | 14 of 22, for the owner's Windows account only, all behind the current version | Reviewing motion and finish; breaking a design with bad data | Keep, update, and add one (`fix-layout-shift`) |
| Stageshow | Yes, pinned for this project, current | Review of hierarchy and spacing; pictures for Help and the README | Keep |
| Cloudflare's security audit skill | No | A security review of changes to sign-in, permissions or exports | Add it, for single changes. The full audit runs only when the owner asks |
| microinteractions.dev | Not a library | Ideas for small feedback, with the reasons | Read it, install nothing |
| Magic UI | Yes, as a tool for Claude Code | A rare effect with a purpose | Keep. Nothing in these proposals uses it |
| `reka-ui` | Yes, in `package.json`, and no file uses it | Unstyled Vue parts: lists, dialogs, calendars | **It goes**, with package W4 (the owner, 2026-12-14); measured below |

Updating and adding are installations. The approval of 2026-12-14 did not name them, so they still wait for the owner
(`docs/backlog.md`).

## Nili Design System and Nili Tabs

- **What it is.** React 18/19 components on Tailwind 4, read at commit `8543ce3` (2026-11-08) and on its Tabs page.
- **Licence.** Its `package.json` says `UNLICENSED` and the repository has no licence file. Its ideas can be followed. Its
  code cannot be copied.
- **Compatibility.** None of its components run in Vue.
- **What the proposals take from it.** Underlined tabs for the parts of a page, kept apart from the segmented control; one
  date picker for both calendars; a header that holds name, actions and tabs; Vazirmatn with Inter, which we already have.
- **Where ours is stronger, and stays so.** No arrow-key handling was found in its calendar, and it reads English day names
  to a screen reader in Persian. The proposed picker has both right.

## Emil Kowalski's skills

- **What they are.** 22 written guides for Claude about motion and interface finish. MIT licence, read at commit `8660ace`
  (2026-12-13). They hold no code that reaches the product, so they carry no risk for it.
- **State here.** 14 are installed for one Windows account, so Codex and a fresh clone do not have them. All 14 are older
  than the current version.
- **Used in this work.** The duration and easing rules, which match the five durations the product already has; "break the
  design with bad data"; and the rule that a thing seen many times a day moves little or not at all.
- **Worth adding:** `fix-layout-shift`, which fits one finding of the audit exactly. **Not relevant here:** the React Native,
  Swift, phone and Sonner guides.

## Stageshow

- **What it is.** A skill for building product pictures and demos, with a strict review of hierarchy, framing and motion.
  MIT licence (Benji Taylor, 2026); its example app icons and brand marks are not covered by it.
- **State here.** Pinned in `skills-lock.json` at `299140f`, which is its current version.
- **Use.** Its review questions, and pictures for the Help Center. It builds pictures of an interface and not working
  controls, so no product component comes from it.

## Cloudflare's security audit skill

- **What it is.** Written instructions for a security review by several agents, with its own checks of their findings. MIT
  licence, read at commit `b76cf16` (2026-12-09), 615 files.
- **It is not a design authority.** It belongs beside MCI's security red lines, which still outrank it.
- **Cost.** Reviewing one change takes one agent and minutes. The full audit starts 120 to 150 agents and takes 6 to 9 hours.
- **Privacy.** Its dependency check sends the names of public packages to an outside service. It asks first, and the answer
  here is no unless the owner decides otherwise.
- **Recommendation.** Install it for the project, pinned like Stageshow, and run it on every pull request that touches
  sign-in, permissions, exports, uploads or the integration API. Consider the full audit once, before the OpenShift release.

## microinteractions.dev

- **What it is.** 14 studies of small interactions, with code, the reasoning and a reduced-motion version. MIT licence, read
  at commit `35a3a27` (2026-12-12).
- **Used in this work.** The moving line under a tab, the copied tick, and a button that says what it is waiting for.
- **Not used.** Anything that moves for its own sake: these pages are open all day.

## `reka-ui`, measured

It is the Vue counterpart of the parts Nili is drawn on, and the product already lists it (2.10.4, MIT), so it was tried
before our own parts were proposed. A test page outside the repository held its two-month range calendar, its list, popover,
tabs and check box.

| | `reka-ui` | The prototypes' own parts |
|---|---|---|
| Size of list, popover, tabs, check box and calendar, minified and compressed | **48.6 kB** | **6.7 kB** |
| Persian calendar, Persian digits, week starting Saturday | Yes | Yes |
| Arrow keys follow the reading direction | Yes | Yes |
| Page Up, Page Down, Home, End in the calendar | **No effect** | Yes |
| Choosing a year without stepping through months | Not in its calendar | Yes, from the heading |
| Words for a screen reader in Persian | "Event Date", "Previous page" until each is replaced | Persian |

**Decided** (the owner, 2026-12-14): we build the parts ourselves, on the browser's own list, popover and dialog, and `reka-ui`
leaves `package.json` with package W4. The one place that might have needed its `Combobox`, vendor and model on Network
planning, gets suggestions from the browser's own `<datalist>` (W7).

## What was decided from this

1. One design system: ours. The resources are read and their patterns rebuilt on our tokens.
2. None of the proposals needs a new package.
3. Motion follows the tokens we have. The one new movement is the line under a tab. Loading keeps today's pulse. Both stop
   under reduced motion.
