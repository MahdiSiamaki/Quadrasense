# Working on Quadrasense with Codex

Read `CLAUDE.md` before editing. Follow its working agreements, including the product
decisions, tests, documentation and evidence for a fix. The owner's instructions below
govern Codex's handoff and the supported screen sizes.

- Check the current branch, working tree, recent commits on main and related branches,
  and the affected code, tests and docs. Claude Code may have changed them since the
  previous session. Preserve concurrent work and recheck before committing.
- Start a fresh local branch for each distinct task or feature from the relevant reviewed
  base. Keep working on that branch when continuing the same task.
- Make small, focused commits. Give each a subject and a body explaining why the change
  is needed. Stage only the files for that change.
- Test the desktop application in English and Persian, including right-to-left layout,
  both themes and different desktop window sizes. Mobile is outside the product's scope.
- `docs/architecture/21-design-governance.md` is the rulebook for every change to the interface,
  the same one Claude Code follows. Build such a change only when its proposal in
  `docs/design/proposals.md` is marked Approved, and only what its specification says. Compare the
  result with its prototype (`docs/design/prototypes/`) in both languages, and go through the
  rulebook's review list before handing over. Where the specification is silent or cannot be met,
  stop and ask.
- For every UI task, apply [Nili](https://github.com/AysanZ/Nili-Design-System) to
  layout, components and bilingual behaviour. Read the pinned Stageshow skill
  (`.claude/skills/stageshow/SKILL.md`) and use its hierarchy, spacing and motion
  checks throughout design and review. Follow `docs/architecture/21-design-governance.md`
  and implement the patterns with our Vue components and design tokens.
- Report the branch, commits, checks and any remaining gaps. Leave the branch local
  for Claude Code to review. Claude Code handles the pull request and its changelog
  entry, approval, publishing to GitHub and GitLab, merge and branch deletion.
