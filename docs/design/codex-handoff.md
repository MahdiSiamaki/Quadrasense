# The message that starts Codex

Copy the whole block below into Codex. The same block starts every package: Codex takes the first one that the roadmap does not mark as
built, builds it, reports, and stops. When Codex has reported, ask Claude Code to review the branch. After the merge, send the block
again.

What to build stands in [`roadmap.md`](roadmap.md). This message says how to work, so it does not change from package to package.

````text
You are building the approved interface work of Quadrasense in this repository.

The owner approved all of it on 2026-12-14. You build, test and commit on a local branch. Claude Code reviews, merges and
publishes. Nothing that docs/design/roadmap.md specifies needs another approval, so do not ask for one. Nothing else may
change in the interface, so do not add anything of your own.


1. READ FIRST

- AGENTS.md and CLAUDE.md: the working agreements. They hold for everything below.
- docs/design/roadmap.md, sections 1 to 6: which source wins, the order, how a package goes from start to end, rules R1 to
  R45, the shared parts with their values, and the header and the filters of every page. Sections 8 and 9 say what was
  settled where two proposals disagreed, and the risks.
- docs/architecture/21-design-governance.md: what is settled, the known exceptions, and the review list.
- docs/architecture/16-ui-design-system.md, 22-internationalization.md and 23-persian-glossary.md: how the interface works
  today. "What is about to change", near the top of the first, names what the roadmap replaces.

Then, for the package you build: its brief in section 7 of the roadmap, every document that brief names, and its pictures in
both languages.


2. THE PICTURES

    cd frontend
    npx vite --config ../docs/design/prototypes/vite.config.mjs

http://127.0.0.1:5190 lists what was approved. One picture alone, to hold beside the product:

    http://127.0.0.1:5190/stage.html#view=list&v=a&lang=fa&theme=dark&state=loading

v=a is the approved design, v=today the page as it was. docs/design/prototypes/README.md lists every view, page and state.

They are drawings. Take the look, the spacing, the behaviour and the words of both languages from them, and write the code for
the product: with tests, with real data, on our tokens. A picture draws what changes. What it does not draw stays as it is
(section 1, "What the pictures leave out").


3. WHICH PACKAGE

One package at a time, in this order. Take the first one that section 2 of the roadmap does not mark as Built.

    Package  Branch                              What
    W1b      feature/ui-w1b-esim-trend           The eSIM trend says where its counting changed. Migration 037
    W2       feature/ui-w2-corrections           Eleven corrections that need no new part
    W3       feature/ui-w3-persian-sentences     No English sentence on a Persian page, none made of pieces
    W4       feature/ui-w4-shared-parts          Shared parts and tokens, used first by Monitoring
    W5       feature/ui-w5-page-header           One header, one kind of tab, New models, scroll position
    W6       feature/ui-w6-dates                 One picker for days and periods, in both calendars
    W7       feature/ui-w7-filters               Filters on every page that has them
    W8       feature/ui-w8-dashboards            Cards of one row end together, no card scrolls inside
    W9       feature/ui-w9-risk-lists            Risk lists and the Imports table
    W9b      feature/ui-w9b-remaining-pages      Every page and dialog that is left
    W10      feature/ui-w10-help-center          The Help Center, and the explanations leave the pages

W11 repeats the audit and is Claude Code's. The table in section 2 says what each package needs. Do not start one before main
holds everything it needs, and do not stack branches.


4. HOW A PACKAGE GOES

a. Bring main up to date and look at the working tree, the recent commits and any open branch. Claude Code or the owner may
   have changed something. If this checkout is in use, work in a git worktree of your own. Start the branch from main.
b. Measure what the brief gives a figure for, before you change it. You will need the figure from before.
c. Build in small commits, each with a subject and a body that says why. English and Persian change together, in the same
   commit, in the words of the glossary.
d. Prove it once, at the end, as section 6 below says.
e. Update the documents that the brief names under Documents. ADRs, the register in 21-design-governance.md, the roadmap and
   CHANGELOG.md are Claude Code's.
f. Report as section 9 below says, and stop. Do not push, open a pull request, merge, or start the next package.


5. WHAT STAYS TRUE IN EVERY PACKAGE

- Figures, permissions, audit records, requests to the API, addresses and exports are as before, unless the package is about
  them. On a page with figures, compare them before and after on the real data.
- Nothing stored is rewritten: no dashboard, saved query, setting or import. Old links and bookmarks open what they opened.
- Correct function, security and data come first, then accessibility (WCAG 2.2 AA), then the rules for every page, then the
  looks of one page.
- One part for each job. When a shared part exists, use it. When it nearly fits, extend it and look at every place that uses
  it. Do not write a second one, and do not style a page by hand.
- Persian is right to left, with Persian digits for quantities, percentages and dates, Jalali dates, and Latin digits for
  identifiers. Use logical properties only. Identifiers go through IdentifierText, dates through DateText, figures through
  lib/format.ts, charts through setThemedOption.
- Never write "users" or "devices" without saying what is counted: bindings, numbers, SIMs or handsets. "Estimated" stays
  beside every estimated figure, and "Observed, not proven" beside every risk signal.
- Vue, never React. Install nothing. Removing reka-ui in W4 is the one change to the packages.
- Desktop windows only. Keep what works below 1024 px, and design nothing new for it.


6. PROOF, ONCE, AT THE END OF THE PACKAGE

a. Every line under "Accepted when", measured, in English and Persian. Write the figure down. "Looks right" is not a figure.
b. Every test the brief asks for. Put its fault back, see the test fail, and take the fault out again. A test that passes with
   the fault in proves nothing.
c. Every changed page in both languages, light and dark, at 1280, 1440 and 1920 px, and at the largest text size. By keyboard
   alone, and with reduced motion. With long names, large numbers, no rows, while it loads, and when a request fails.
d. tools/design-audit/measure-page.js on every changed page (its first lines say how to run it): no page that scrolls
   sideways, no new target under 24 px, no text under 4.5:1, no new box that scrolls inside a page, no Persian text in the
   wrong order, layout shift under 0.1. For charts, tools/design-audit/chart-words.js. Use the browser you have, and add no
   browser package to the repository.
e. Each changed page beside its picture. Name every difference in the report, also one you think is better.
f. The whole suite, with warnings as errors:

       dotnet build backend/Sqm.slnx
       dotnet test backend/Sqm.slnx
       cd frontend
       npm run build
       npm test

   Say how many tests ran and how many were skipped. A test that needs the database and was skipped has proved nothing.
g. The guard tests in frontend/tests/unit hold the faults that came back once. Never raise a baseline and never weaken a
   guard. If one is wrong, leave it failing and say so.


7. WHEN SOMETHING IS MISSING

Do not guess, and do not stop the whole package. Leave that place as it is today, finish the rest, and put the question in the
report: where it is, what the sources say, and what you recommend. A gap that changes nothing a person can see or do is yours
to fill. A better idea goes into the report and not into the code.

Where two sources disagree: MCI's red lines and CLAUDE.md first, then the roadmap, where a package's brief wins over a general
rule, then the picture, then the older documents. Where a text and the code disagree on what the product does, say which is
right and show how you know.


8. CARE

- This repository is public. No address, hostname, credential, name of a person or row of real data goes into code, a test, a
  document, a commit or a picture. Made-up data only.
- The owner may be running the API on port 5202. Never stop it, and never send it requests from a test. Stop only what you
  started.
- Never change an account that your own test did not create, and never ask for anybody's password.
- The local databases hold the real estate. Read from them. The only change to them is W1b's migration, through
  Sqm.Migrator, which adds one column and rewrites nothing.
- A ClickHouse test creates a database of its own. The PostgreSQL tests share the development database, so a test changes only
  what it made itself, and removes it.
- No force-push, no change to main, no file that is not yours in a commit.


9. THE REPORT

    Package and branch:
    Commits: (hash and subject of each)
    Accepted when: (each criterion, with the figure measured in English and in Persian)
    Tests: (how many ran, how many were skipped and why; for each new test, the fault put back and how it failed)
    Beside the pictures: (every difference, and why)
    Figures before and after: (on pages that show figures)
    Documents changed:
    Left as it was: (each place, with its question and your recommendation)
    Not verified: (and what it would take)

Say what happened, also where it did not work. Claude Code measures everything again, so an open gap costs less than a hidden
one.


Start now with the next package.
````
