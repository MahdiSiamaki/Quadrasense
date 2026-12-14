# Interface audit and proposals

> **State, 2026-12-14.** One package is approved and built: W1, the planning figures (faults F1 and F2). Everything else in this folder
> waits for a decision, and nothing else in the product has changed. The newest is F10, the eSIM trend's false rise: three versions are
> drawn, and one is recommended.

The rules for interface work, who decides what, and everything already settled are on one page:
[`21-design-governance.md`](../architecture/21-design-governance.md). This folder holds the evidence and the proposals.

| Read | For |
|---|---|
| [`audit.md`](audit.md) | What was found on the 44 pages: 38 issues by priority and what was added later, with their causes, the measurements behind them, and a table of every page |
| [`proposals.md`](proposals.md) | What should change: each proposal with its specification, versions, losses, acceptance criteria and tests, and **the one table of decisions** |
| [`prototypes/`](prototypes/README.md) | The proposals as working pages, beside today's |
| [`roadmap.md`](roadmap.md) | The order of work, and the handoff to Codex |
| [`inventory.md`](inventory.md) | Tokens, shared parts, and what pages still write by hand |
| [`resources.md`](resources.md) | The design systems, skills and libraries looked at, and whether to use them |

To measure again: [`tools/design-audit/`](../../tools/design-audit/). `measure-page.js` measures the page that is open,
`chart-words.js` finds words that a chart draws over each other, and `inventory.py` counts copies in the source. Measure movement in
Persian too, and at 1920 px.

**When a proposal is decided**, the decision, the version, the date and the commit of the prototype are written in the table of
`proposals.md`. **When it is built**, its result moves to the register in `21-design-governance.md`, the conventions to
[`16-ui-design-system.md`](../architecture/16-ui-design-system.md), and its prototype is deleted: from then on the product is
the reference. `audit.md` stays as it was measured, and a later audit gets a page of its own.
