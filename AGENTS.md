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
  the same one Claude Code follows.
- **Build the interface from `docs/design/roadmap.md`**, and from nothing else: the owner approved it on 2026-12-14. One
  package at a time, in its order, on a fresh local branch from the reviewed `main`, and only what the package says. Its
  section 3 says how a package goes from start to end, and section 4 holds the rules for every page. Compare the result
  with its picture (`docs/design/prototypes/`) in both languages, and go through the rulebook's review list before handing
  over.
- Where the roadmap is silent or cannot be met, do not guess and do not stop the package: leave that place as it is, finish
  the rest, and ask in the report. Install nothing that it does not name.
- For every UI task, apply [Nili](https://github.com/AysanZ/Nili-Design-System) to
  layout, components and bilingual behaviour. Read the pinned Stageshow skill
  (`.claude/skills/stageshow/SKILL.md`) and use its hierarchy, spacing and motion
  checks throughout design and review. Follow `docs/architecture/21-design-governance.md`
  and implement the patterns with our Vue components and design tokens. The roadmap and its
  pictures were made with both, and win where they differ from them.
- Report the branch, commits, checks and any remaining gaps. Leave the branch local
  for Claude Code to review. Claude Code handles the pull request and its changelog
  entry, approval, publishing to GitHub and GitLab, merge and branch deletion.
