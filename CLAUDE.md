# Working agreements

`README.md` explains what this system is and how to run it. This file is the part that is not
in the code: how work on it is expected to be done, and what is already known to be true so that
it is not re-derived or quietly contradicted.

## Rule Zero — ask

Where information is missing, ambiguous, or where an architectural decision would be better for
the product owner's answer, **ask**. A plausible assumption that turns out wrong costs more here
than a question does. This rule outranks the impulse to appear decisive.

The same goes for *how*. When a request names a method and a better or more standard one exists,
say so with the trade-off, recommend one, and ask - the product owner has asked for this.

## Laptop now, dedicated hardware later

The whole stack runs on the product owner's laptop, under hard limits (a 6 GiB ClickHouse
container, one thread per heavy statement, merges capped at 2 GiB, originals on a removable USB
disk). It will move to dedicated hardware. Every setting or design chosen *because of the laptop*
is listed in `docs/operations/dedicated-hardware.md` - add its row in the same change.

## Deployment - the department VM, then MCI's OpenShift

The system ships as containers (`deploy/`, ADR-007) that run the way OpenShift runs them: an
arbitrary non-root UID in group 0, a read-only root filesystem, no capabilities, no port below 1024.
Code that writes anywhere but a configured volume or `/tmp`, needs a particular user, or reads a
file the image does not carry works on the laptop and breaks the deployment. When in doubt, run
`deploy/compose` - it enforces all of it.

`deploy/openshift/` describes the same system for MCI's platform (ADR-042). A new setting, configuration
file, connection between two parts or grants file goes into both descriptions, and
`OpenShiftManifestTests` fails otherwise.

MCI's DevOps guide, its security red lines and its service audit checklist are MCI's internal documents.
The originals are on the owner's machine in `.private/mci/`, with an index; what they ask, and how
Quadrasense stands to each point, is in `docs/operations/deployment/` (`03`, `04`, `07`). **This repository
is public**: cite them by section, never copy an address, hostname, URL, contact or ticket path out of them.

**Those documents come first** (the product owner, 2026-11-09; all of them since 2026-12-25). Where one of
them conflicts with another rule in this file or with an earlier decision, it wins: follow it and say so,
rather than reopening the conflict as a question.

## Suggestions not built

An improvement suggested and not built - for tokens, priority or a pending decision - goes into
`docs/backlog.md` with its evidence and cost, so it is not lost between sessions.

## Prove it, never assert it

**"This is faster" is not a finding. A measurement is.** Every performance claim in this
repository is backed by a real run against the real dataset — `tools/benchmark/RESULTS.md`,
`docs/discovery/01-data-profiling-report.md`, the query plans quoted in the ADRs. The
mart layer exists because a dashboard query measured 3.5 s against a 500 ms budget, not because
marts are a good idea.

The same applies to bugs. Before claiming a fix works, reintroduce the bug and watch the test
fail; otherwise the test may be passing for an unrelated reason. That is not hypothetical — the
TAC scanner's 13 unit tests all passed against a version that silently dropped 62% of the file.

Choose technology from measured data, never from popularity. Record the decision as an ADR in
`docs/adr/` with the evidence in it.

**The proofs are gathered once, at the end of a feature** (the owner, 2026-12-09): the full test suite, the build,
the pipeline's jobs reproduced, faults put back, the browser in both languages, and the documentation - not after
each change, part or pull request. None of them is skipped; a feature is merged only once they are done.

## Simplest thing that meets the current need

Not the most extensible, not the most impressive. No infrastructure that today's requirement does
not force. When a simpler option was rejected, the ADR says why.

## Honesty about state

Report what happened, not what was hoped for. If tests fail, show the output. If a step was
skipped, say so. If an earlier statement in the session was wrong, correct it plainly and move on.
Several conclusions in `docs/` are marked SUPERSEDED for exactly this reason, and they are kept
rather than deleted.

## Product decisions already made

Do not re-open these without asking:

- **Masking is OFF.** `PRIVACY_MASK_IDENTIFIERS=false`, by the product owner's decision. MSISDN,
  IMSI and IMEI are returned in full. The flag exists so it can be flipped without a code change.
- **Retention is full history, no deletion.** Uploaded originals are kept indefinitely (~144 GB/
  year) because every table is rebuildable from them plus the pipeline.
- **Persian and English, right to left and left to right** (the owner, 2026-12-02, reversing "English only").
  Persian localization with full RTL is an active, high-priority workstream
  (`docs/architecture/22-internationalization.md`): every visible change works in both languages and both
  directions. Each person's language follows their account; before sign-in the page is in the language this
  browser used last, and the sign-in pages offer the other one by its own name (2026-12-05). **The owner's
  answers, 2026-12-02:** English is the default; Persian pages show **Jalali dates with the Gregorian date on
  hover**, and **Persian digits for quantities, percentages and dates, Latin digits for identifiers** (MSISDN,
  IMSI, IMEI, TAC, ICCID, codes), which are copied into other systems and must not change form.
- **The Persian captcha is required, and built** (2026-11-09; built now at the owner's request of
  2026-11-26, ADR-026). The red lines (§2-3 row 3) made it the product's first Persian, and **the red lines document
  always takes precedence**: where another system - Ganjineh, whose security mechanisms the owner asked
  for in full - does a thing otherwise, the red line is followed. It is asked for after three failed
  sign-ins and five failed recovery codes, on top of the lockout and rate limits (ADR-006, ADR-022).
- **Every account has an authenticator** (2026-11-26, ADR-027): `Auth:TwoStep:RequiredForEveryone` is on, and
  outside Development the API refuses to start without the key. The key is generated on the server it serves
  (`openssl rand -base64 32` into `.env`), never in the repository or a conversation, and kept apart from the
  database's backups: it also seals the audit trail (ADR-028).
- **The sign-in policy is the administrators'** (2026-11-26, ADR-030): Ganjineh's knobs on the Security page,
  starting at Quadrasense's values; password expiry and history are present and **off**.
- **The administration panel's separation is the security office's call** (2026-11-27, ADR-031): nothing is
  built for red line §1-2 row 1. If the office refuses in-app permissions, nginx can split the paths.
- **The image scan stays off until the owner says Trivy is in Nexus** (2026-11-29, ADR-031): the `scan` job and
  stage are commented out of `.gitlab-ci.yml`, which says how to turn them back on. Do not re-enable it unasked.
- **Device images are proposed, never auto-applied.** Automatic sourcing once put a photograph of
  an office building into the catalogue. Nothing reaches the live image table without a person
  approving it — see `docs/adr/ADR-011-device-image-sourcing.md`.
- **PI holds key references, never key values** (2026-11-02). It may record which keyset, and which
  version, a card uses. Key material stays in the HSMs of the systems that use it.
- **Rows with no handset are left out of every count** (2026-11-05, ADR-020). An IMEI of `000000`, one
  that is not 14 digits, or 14 digits no handset could carry (a zero TAC, a shifted IMEI, a reporting
  body GSMA never had) is stored and shown only on Data quality, and in Explorer when the search or the
  query names an IMEI or a TAC. A TAC merely missing from the catalogue is a handset, and
  stays. Measured: 99.9% of the `000000` rows are leftovers of the January dump, on SIMs with a real
  handset. The refresh carries the rule for every mart; a new read of the rows themselves uses
  `AnalyticsSchema.NoHandset`.

## The estate around it

Quadrasense is the **Primary Inventory (PI)** of the operator's SIM and eSIM estate: the record of
what is true about a SIM, a handset and the binding between them. `docs/architecture/20-estate-landscape.md`
gives every neighbouring system's scope, whether it is new or in service, and its interface to PI.
It also sets what PI does today against what the estate's landscape gives it. Read it before giving
PI an interface or a responsibility: several responsibilities are claimed by two systems, and those
are open questions for the owner, not decisions.

The landscape's security internals are kept out of this public repository: key custody, where the
HSMs sit, and the routes key material takes. They live in `.private/` on the owner's machine. Do not
add them here.

## Design direction and approvals

The owner's standing briefs of 2026-12-02 and 2026-12-13. **`docs/architecture/21-design-governance.md` is the one
rulebook for interface work, for Claude Code and Codex alike**: who decides, the priorities, the six steps, the review,
and the register of what is approved, refused and excepted. In short:

- **The owner decides, Claude Code leads the design, Codex builds what is approved.** Claude Code audits, proposes,
  prototypes, specifies, and reviews what Codex built against the approved prototype. A change that works and brings a
  second look or a needless copy into the product goes back.
- **Nothing in the production interface changes before the owner approves it** (2026-12-13): no look, behaviour,
  navigation or shared part, small refinements included. Show the problem, the recommendation, the trade-offs, what
  might be lost and a prototype that runs in a browser, then wait. Approving one proposal approves no other. Routine
  translation choices need no approval. When unsure, ask, and carry on meanwhile with work that does not depend on the
  answer.
- **Approved by the owner, 2026-12-14: the whole first round** - proposals 1 to 9 and F10 in version A, the faults and the
  smaller corrections, English weeks from Monday. **`docs/design/roadmap.md` is the one document it is built from**: rules for
  every page, shared parts, packages W1b to W11 in their order, criteria and tests. What it says needs no second yes; what it
  does not say does.
- **Audit, decisions, prototypes and roadmap** are in `docs/design/`, with the message that starts Codex
  (`codex-handoff.md`). A later proposal is approved only where the table in `docs/design/proposals.md` says so.
- **Order of authority among references:** the product's own strengths first (the rulebook's inventory), then the
  **Nili Design System** (the primary reference for layout, navigation, components, Persian and RTL), then the Stageshow
  skill, then Magic UI. All three are React and this app is Vue: they are patterns, rebuilt in Vue on our
  tokens. Never add React.
- **Persian and RTL are first-class:** logical properties only, identifiers isolated left to right, one
  glossary (`docs/architecture/23-persian-glossary.md`).
- **Approved by the owner, 2026-12-02:** the sidebar in place of the top bar, as the preview showed it -
  264 px expanded and a 72 px rail (the rail below 1440 px), a drawer on phones, breadcrumbs and status in a
  slim bar above the page, until package W5 replaces the bar with one page header. Theme and language live in the account
  menu, under Preferences; the sidebar's foot holds rows of one kind (ADR-034).
- **Tools:** Stageshow is a project skill (`.claude/skills/stageshow`, restored by `npx skills install` from
  `skills-lock.json`); Magic UI is an MCP server in Claude Code's user configuration (`magicui`, pinned).

## UI

**Desktop only** (owner, 2026-12-12). Check both languages and themes across desktop window sizes.
Existing small-screen behaviour may remain. Mobile support is outside the product scope.

Professional, modern, enterprise-grade, responsive and accessible. Design tokens live in
`frontend/src/design-system/`; use them rather than literal colours.

A person can change the theme, typeface, text size, density, accent, corners and animation
(ADR-023). A new page follows if it uses the tokens; a new chart must set its option through
`setThemedOption` and redraw on `useChartRevision`, and a test fails otherwise.

Twenty traps that have already cost time, all still live:

- **zrender cannot parse `oklch()`.** Passing a token straight to ECharts yields `undefined` and
  the series disappears on hover. Resolve through `frontend/src/lib/chart-colors.ts`.
- **Tailwind Preflight resets `margin: 0` on `<dialog>`**, which breaks the browser's own
  centring. `frontend/src/design-system/Modal.vue` restores it with `m-auto`.
- **Tailwind cannot tell a size from a colour inside `var()`.** `text-[var(--text-xs)]` compiles to
  `color: var(--text-xs)` and `font-[var(--font-mono)]` to a font weight: no size, no face, and the
  element's real colour class is overridden. Sizes and faces use the theme's own utilities -
  `text-2xs` … `text-2xl`, `font-mono` - which read the tokens. Colours as `text-[var(--c-…)]` are
  fine. Every page had this until 2026-10-01; to check a build, list what each `[var(--…)]` class
  compiles to in `dist/assets/index-*.css`.
- **An unlayered rule beats every utility.** Utilities live in `@layer utilities`, so a plain rule
  in `tokens.css` outranks them whatever its specificity: `* { border-color }` at top level drew
  74 of 76 coloured borders grey until 2026-10-08. A default a utility may override goes in
  `@layer base`.
- **Vue renames keyframes in `<style scoped>`**, so a utility class naming them animates nothing
  (the import progress sweep never moved). Keyframes used by utilities are `@theme` tokens,
  `--animate-<name>`, in `tokens.css`.
- **ECharts' tooltip ignores `animation: false`**: it glides for 0.4s by default. Every chart
  spreads `tooltipBounds` from `frontend/src/lib/chart-tooltip.ts`, which sets it to 0.
- **`line-clamp-N` with a display utility does nothing.** The clamp needs `display: -webkit-box`;
  `block`, `flex`, `grid` in the same class list come later in the stylesheet and win. The Add
  widget catalogue printed full paragraphs until 2026-10-20; `tests/unit/lib/classConflicts.spec.ts`
  now fails on the pair.
- **A self-sizing chart must not sit in a shrinkable box.** `BarChart height="auto"` sets its own
  height; inside `min-h-0 flex-1` the box shrinks, the canvas does not, and the next element is
  drawn over it - the note under every bar chart in the Add widget preview, 2026-10-20.
- **`overscroll-contain` holds the wheel on any scroll container.** Since Chrome 144 that includes
  one with nothing to scroll, so every dashboard card kept the page from moving under the pointer
  until 2026-11-05. It belongs on overlays only; `tests/unit/lib/wheelTraps.spec.ts` fails on any
  other use.
- **ECharts' inside zoom cancels the wheel over the plot**, and `zoomOnMouseWheel: 'ctrl'` does not
  stop it: in 6.1 the controller cancels the event before it reads that option. A chart with an
  inside zoom calls `leaveWheelToPage` from `frontend/src/lib/chart-zoom.ts`.
- **ECharts draws a lone point's symbol only where an axis label falls.** On a category axis `showAllSymbol` is
  `'auto'`, so a day with no delivered neighbour - no line to either side, only its dot - was not drawn at all: Active
  network population showed an empty plot before the population was first built, and a day between two gaps had no
  dot since October, until 2026-12-21. A line that marks lone points sets `showAllSymbol: true`;
  `populationTrendChart.spec.ts` fails otherwise.
- **An export is a frozen copy, not a page.** html-to-image copies every box at the size it measured
  and every canvas as drawn, and print never redraws a canvas: a table that fitted its box exactly
  drew a scrollbar in the PNG, and a zoomed chart exported its last third (2026-11-09). A chart asks
  for `useReportMode` (`tests/unit/design-system/reportMode.spec.ts` fails otherwise), and a widget
  is checked in a real export - a PNG and a printed PDF - not on the dashboard. ADR-016 has the rest.
- **A hidden table label escapes an unpositioned scroll box.** `sr-only` is `position: absolute`, and
  an `overflow-x-auto` box that is not positioned does not contain it: a hidden "Actions" header sat
  past the table's end and widened the page at phone width - by 108px on Campaign lists, and on
  saved queries only once a query had a long unbroken name (2026-11-12). The box is `relative`;
  `tests/unit/lib/scrollBoxes.spec.ts` fails otherwise.
- **A side named in the markup is the wrong side in Persian.** `ml-`, `pr-`, `left-`, `text-right`,
  `rounded-l-`, `border-r` and their CSS twins stay put when the page turns right to left; the logical ones
  (`ms-`, `pe-`, `start-`, `text-end`, `rounded-s-`, `border-e`) follow it. `tests/unit/lib/logicalDirection.spec.ts`
  fails on a new one; the 357 written before Persian are a baseline that only shrinks (ADR-033).
- **A browser draws an identifier back to front on a Persian page.** Groups of digits run from the right there:
  "0912 000 0001" showed as "0001 000 0912", and a masked SIM with its ends swapped, until 2026-12-02. Write it
  with `IdentifierText`, and a date with `DateText` (ADR-033, Decision 6); `tests/unit/lib/identifierText.spec.ts`
  and `dateText.spec.ts` fail otherwise.
- **A flex or grid box drops the space between words and a component.** Each becomes an item of its own:
  "Data throughOct 6, 2026". Words and the date or identifier among them share one inline `<span>`;
  `tests/unit/lib/flexSentences.spec.ts` fails otherwise. `Button` is such a box.
- **`truncate` cuts an English name's start on a Persian page.** It cuts at the end of the page's line, and there
  that is where the name begins: "Top vendors by movement" showed as "…by movement". A name is `truncate-name` on a
  `<bdi>` (`tokens.css`). No test can see where a text is cut: look in a browser, in both languages.
- **`getBoundingClientRect` measures a box as drawn, `offsetWidth` as laid out.** A menu is drawn at 97% while it
  appears. The header measured its buttons by the first after every update, so one that fitted in the menu and not in
  the row went back and forth without end, and Vue's updates stopped for the whole page: half of the cards stayed
  loading, about once in 200 openings, until 2026-12-23. What is measured after an update and changes that update is
  measured as laid out.
- **Vue drops the line break between two elements.** A sentence written as two elements on two lines is drawn without a
  space: "Sealed and intact.Every one of 1,004 entries…", and eight more places, until 2026-12-24. Between text and an
  element the line break stays a space; between two elements it goes. Write `{{ ' ' }}` between them, a space inside one
  of them, or a margin. `tests/unit/lib/flexSentences.spec.ts` reads every template for it and fails otherwise.
- **Tailwind writes nothing for a class it does not know, and says nothing.** It has no `fullscreen:` variant, so a
  dashboard in full screen stood on black and could not be scrolled for a week, until 2026-12-24. A variant of our own is
  declared in `tokens.css`; `tests/unit/lib/classRules.spec.ts` compiles every name with a variant or a bracket and fails
  on one without a rule.

The UI conventions these and the layout review settled are in
`docs/architecture/16-ui-design-system.md`.

## Counting rules

The grain is a **binding** — `(msisdn, imsi, imei)`. A number, a SIM and a handset. A row with no
handset is not one, and is not counted (ADR-020).

Never write "users" or "devices" without saying which unit. Samsung is 49,752,779 bindings,
37,891,404 subscribers or 36,342,722 handsets, and all three are right answers to different
questions. Distinct counts in the marts use `uniq()` (HyperLogLog, ~0.5% error) and the UI labels
them *estimated* for that reason.

Dual-SIM handsets carry **two IMEIs**, one per radio — 76.9% of bindings. **Which two are one phone is learned
from the data for each model** (ADR-037, `docs/discovery/08-two-imeis-one-phone.md`), because no two patterns are
enough: the next serial number in one TAC (Redmi, Poco) and a TAC 100 higher with the same serial number (Samsung)
find only 56 of 100 pairs. Never write a maker's pattern into code; read `sqm.planning_imei_pair` of the published run.

## Git

Small, logical commits with messages that explain *why*. No generated files, no dataset files, no
credentials. `.gitignore` excludes `*.csv` deliberately: the dumps are gigabytes of real PII. No subscriber's
identifiers either (the owner, 2026-12-21): documents mask them as the product does, tests use made-up
stand-ins of the same shape, and `subscriberIdentifiers.spec.ts` fails otherwise.

When the work is committed, push the branch and open its pull request (or let the push update the
open one) - on the laptop as in the cloud. A branch stacked on another unmerged branch takes that
branch as its base and says so.

**Every pull request adds its own line to `CHANGELOG.md`** (the owner, 2026-12-10): in the month it is
merged, under its kind of change, with its number and the link at the foot of the file. The number
exists only once the pull request is open, so the line is a commit pushed after opening it and before
the merge. `CONTRIBUTING.md` has the kinds; a pull request without its line is not finished.

**On the laptop, then merge it** - the product owner's rule since 2026-10-26: `main` is the only
branch that lasts, on GitHub, on the laptop and on the department's GitLab. Once the work is verified
(tests green; a database-backed claim proven on the real stack), merge the pull request, delete the
branch on GitHub and locally with its worktree, and bring the laptop's `main` up to date. **Push `main` to
the `gitlab` remote only when a whole feature is complete** - never after each pull request or task (the
owner, 2026-12-09): a feature built in several pull requests goes to GitLab once, over HTTPS, after its last
one. The laptop pushes because the red lines let developers push and
servers only pull (`docs/operations/deployment/04-security-red-lines.md` §2-2): no server mirrors
another. **That push deploys**: the department pipeline tests, builds and deploys `main` to the
department VM (`05-department-ci-cd.md` §7) - the owner's decision of 2026-10-26 is that no one is
asked, so merge only what is verified, and watch the pipeline the push starts. A branch left open - waiting on a decision, or work the owner asked to see first - says why
in its pull request. Unmerged work worth keeping becomes a tag, `archive/<name>`, before its branch
is deleted.

Never force-push, and never push to `main` directly: it changes only through a merged pull request.

## Environment

The full stack is Docker (`infra/docker-compose.yml`): ClickHouse on `localhost:18123`,
PostgreSQL on `localhost:15432`. Uploaded originals live outside the repository, at the path in
`ImportStorage:RootPath`.

**The laptop's data ends at 2026-10-31 and stays there** (the owner, 2026-12-22): new daily files are imported on the
department VM only, because the laptop has no room for them. It is good for testing code and measuring cost. A
statement about today - how fresh the data is, what a list holds now - is read on the VM, read-only. No further full
dump can be asked of the operator, so nothing may depend on one.

**Away from that machine — in a cloud session, in CI, on a fresh clone — none of it is present.**
That is expected and the test suite is built for it: `Sqm.Integration.Tests` probes for a database
and skips with a reason when there is none. Measured with no database, as the department pipeline runs
it (the pinned SDK's Linux container), 2026-12-25:

```
Sqm.Domain.Tests          291 passed
Sqm.Application.Tests     388 passed
Sqm.Ingestion.Tests       226 passed
Sqm.Integration.Tests     630 passed, 471 skipped   <- no database
                         1535 passed, 471 skipped, 0 failed
```

So a green `dotnet test` in a cloud session means 1,535 of 2,006. What it cannot do is prove anything
about real data. Do not report a database-backed claim as verified when the integration tests
skipped — say which ones skipped and why.

What does work anywhere, given the toolchain below: `dotnet build backend/Sqm.slnx`,
`dotnet test backend/Sqm.slnx`, `cd frontend && npm ci && npm run build` (`vue-tsc -b && vite
build`), and `pip install -r tools/requirements.txt && python tools/test_device_image_pipeline.py`
(46 checks, no network, no database). `TreatWarningsAsErrors` is on for the backend: a warning is
a failure.

## Cloud sessions

The cloud VM is Ubuntu 24.04 with Node 22 and Python preinstalled, and **no .NET SDK**. The
environment's setup script, `tools/cloud/setup.sh`, installs it.

**First thing in a cloud session, before building anything:**

```bash
dotnet --version
```

It must print exactly the `sdk.version` in `global.json`. If `dotnet` is missing, run the same
script the environment runs - `bash tools/cloud/setup.sh`, about half a minute - and check again.
If that fails too, stop and say so: the usual cause is that `builds.dotnet.microsoft.com` is not
in the environment's allowed domains, and that is a setting only the owner can change.

The script missing at session start while the host is reachable means the environment's
**Setup script** field is empty, or the session was resumed rather than started fresh (a resume
never re-runs it). Say which, so it gets fixed once rather than paid for in every session.

**Do not "fix" a missing SDK by editing `global.json`.** It will look like the obvious repair, and
it is the one change that silently breaks the guarantee this file exists to keep. The analyzers
ship inside the SDK and `AnalysisLevel` is `latest-recommended`, so a different SDK feature band
is a different set of warnings, and with warnings as errors, a different verdict. Ubuntu's own
`dotnet-sdk-10.0` package is the 1xx band; the laptop runs 10.0.400. A build that is green in the
cloud and red on the laptop is exactly the drift the two places must not have.

Work on a branch and open a pull request. `main` changes only through a merged PR, from either
place, so the laptop and the cloud can never both be ahead. **A cloud session does not merge:** what
it cannot prove without the real data is proven on the laptop first, and the laptop session that
does so merges it (Git, above). The cloud cannot reach the department's GitLab either.

**Every change made in a cloud session ends committed and pushed.** The product owner tests cloud
work on the laptop, against the real stack and the real data the cloud does not have, and the
only way work gets there is through the remote. So after each task that changes files: commit
(same rules as above: small, logical, the *why* in the message), push the session's branch, and
end the reply with the branch name and the commands to bring it onto the laptop:

```bash
git fetch origin <branch>
git switch <branch>        # first time: git switch -c <branch> --track origin/<branch>
git pull
```

A task that changes nothing (a build, a test run, a question) has nothing to push; say so rather
than making an empty commit. Work that exists only in the cloud container is lost when the
container is reclaimed.
