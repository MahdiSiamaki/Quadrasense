# Interface audit, decisions and roadmap

> **State, 2026-12-14.** The owner approved every proposal of the first audit, in version A wherever there was a choice, and every
> correction. W1, the planning figures, is built. Everything else waits to be built, in the order of [`roadmap.md`](roadmap.md), and
> needs no further approval.

The rules for interface work, who decides what, and everything already settled are on one page:
[`21-design-governance.md`](../architecture/21-design-governance.md). This folder holds the evidence, the decisions and what to build.

| Read | For |
|---|---|
| [`roadmap.md`](roadmap.md) | **What to build, and the only place that says it**: the order, the rules for every page, the shared parts, and a brief for each package with its criteria and tests |
| [`codex-handoff.md`](codex-handoff.md) | The message that starts Codex, ready to copy |
| [`prototypes/`](prototypes/README.md) | The approved design as working pages, beside the pages as they were |
| [`proposals.md`](proposals.md) | The record of the decisions: what was wrong, what was chosen, why, what it costs, and what is not decided |
| [`audit.md`](audit.md) | What was found on the 44 pages: 38 issues by priority and what was added later, with their causes, the measurements behind them, and a table of every page |
| [`inventory.md`](inventory.md) | Tokens, shared parts, and what pages still write by hand |
| [`resources.md`](resources.md) | The design systems, skills and libraries looked at, and whether to use them |

To measure again: [`tools/design-audit/`](../../tools/design-audit/). `measure-page.js` measures the page that is open,
`chart-words.js` finds words that a chart draws over each other, and `inventory.py` counts copies in the source. Measure movement in
Persian too, and at 1920 px.

**When a package is built**, its line in the roadmap gets its date and pull request, the pattern moves in the register of
`21-design-governance.md` from "approved" to "as the product has them", the conventions go to
[`16-ui-design-system.md`](../architecture/16-ui-design-system.md), and its picture is deleted: from then on the product is the
reference. `audit.md` stays as it was measured, and a later audit gets a page of its own.

**When a later proposal is decided**, the version, the date and the commit of its prototype are written in the table of
`proposals.md`, and its specification goes into the roadmap.
