# Contributing to Quadrasense

Quadrasense is the Primary Inventory of an operator's SIM and eSIM estate: the record of what is true about
a SIM, a handset and the binding between them ([README](README.md)). This guide is how work on it is done.
The [working agreements](CLAUDE.md) hold the rest: the product decisions already made, and the traps that
have already cost time.

## Who contributes

The source is public so that it can be read, not licensed for use: all rights are reserved
([LICENSE](LICENSE)). The work is done by the project's own people. Anyone else who wants to change
something proposes it first, in an issue, and a change is taken only by agreement with the copyright holder.

**A security problem is never reported in a public issue or pull request.** Tell the copyright holder
privately. Without a private way to do that, open an issue that asks for one and says nothing more.

## Before you change anything

- **Read what is already decided.** The [glossary](docs/architecture/02-glossary.md) for the words the code
  uses, the [ADRs](docs/adr/) for the area you touch, and the
  [product decisions already made](CLAUDE.md#product-decisions-already-made): masking is off, nothing is
  deleted, Persian and English are both first-class, a row with no handset is left out of every count, and
  the rest listed there. None of them is reopened without asking the product owner.
- **Ask when something is missing or ambiguous**, or when the decision is the product owner's. A plausible
  assumption that turns out wrong costs more than a question. When a request names a method and a better or
  more standard one exists, say so, with the trade-off, and recommend one.
- **MCI's DevOps guide and its security red lines come first** ([deployment](docs/operations/deployment/)).
  Where they conflict with anything here, they win.
- **A new interface or responsibility for PI** starts from the
  [estate landscape](docs/architecture/20-estate-landscape.md). Several responsibilities are claimed by two
  systems, and those are open questions, not decisions.
- **The simplest thing that meets the current need.** No infrastructure that today's requirement does not
  force. When a simpler option is rejected, the ADR says why.

## Setting up

[Run it](README.md#run-it) and [Running the system](docs/operations/running-the-system.md) have the steps.
What they assume:

- **The .NET SDK exactly as `global.json` pins it.** The analyzers ship inside the SDK and warnings are
  errors, so another feature band is another set of warnings, and another verdict. Never edit `global.json`
  to fit the SDK you have: install the one it pins (`tools/cloud/setup.sh` does that on Linux).
- **Node.** The pipeline's frontend job runs `node:24.19.0-alpine`; the web image is built with the version its
  Dockerfile names, or the pipeline's `NODE_IMAGE`.
- **Docker**, for the stack in `infra/docker-compose.yml`: ClickHouse on `localhost:18123`, PostgreSQL on
  `localhost:15432`.
- **Python**, for the tools: `pip install -r tools/requirements.txt`.
- **Packages the department's Nexus serves.** The pipeline takes every package from Nexus, which has a
  release only once it is about a week old, so npm here picks nothing younger (`frontend/.npmrc`). A new
  dependency comes in at a version Nexus already has.

Without the stack - in a cloud session, in CI, on a fresh clone - the build and most of the tests still run,
and the integration tests skip, each with its reason.

## Branches, commits and pull requests

- **`main` changes only through a merged pull request**, from any machine. Nothing is pushed to `main`
  directly, and nothing is ever force-pushed.
- **One branch for each piece of work**, named for it: `feature/…`, `fix/…`, `docs/…`. A branch stacked on
  another unmerged branch takes that branch as its base, and says so.
- **Small, logical commits whose message says why.** The subject names the part it touches - `Frontend:`,
  `Docs:`, `Tests:`, `CI:` - and reads as a sentence about the change.
- **Never committed:** generated files, dataset files, credentials. `.gitignore` excludes `*.csv` on purpose:
  the dumps are gigabytes of real personal data.
- **A pull request says what changed, why, and how it was proved.** One left open - waiting on a decision, or
  for the product owner to see it first - says why.
- **Once verified, it is merged**, and its branch is deleted on GitHub and locally. Unmerged work worth
  keeping becomes a tag, `archive/<name>`, before its branch goes.
- **Work in a cloud session ends committed and pushed**: the container is reclaimed, and the remote is the only
  way the work reaches the development machine. A cloud session does not merge. What it cannot prove without
  the real data is proven on the development machine first, and merged from there.

## Proving it

**"This is faster" is not a finding. A measurement is.** A performance claim is backed by a real run on the
real dataset: the [benchmarks](tools/benchmark/RESULTS.md), the
[profiling report](docs/discovery/01-data-profiling-report.md), the query plans quoted in the ADRs. A choice of
technology comes from measured data, never from popularity, and is recorded as an ADR with its evidence.

**A fix is proved by putting the bug back and watching a test fail.** Otherwise the test may be passing for an
unrelated reason: the TAC scanner's 13 unit tests once all passed against a version that silently dropped 62%
of the file.

```bash
dotnet build backend/Sqm.slnx                       # warnings are errors
dotnet test backend/Sqm.slnx                        # with no database, the integration tests skip
cd frontend && npm ci && npm test && npm run build  # the build is vue-tsc, then vite
python tools/test_device_image_pipeline.py          # no network, no database
```

- **A green run without the stack proves only what does not need it.** Say which tests skipped, and why. A
  claim about the data is proven against the real stack.
- **A test changes only what it created.** The integration tests run against the development database, and
  one that deactivated an account it had not made once took the real administrator with it.
- **The proofs are gathered once, at the end of a feature**, not after each change, part or pull request, and
  none of them is skipped: the full test suite; the build; the pipeline's jobs reproduced in their own images -
  the backend in the SDK's container, the frontend in `node:24.19.0-alpine` - because a suite green on a
  laptop has failed there; faults put back; the interface in a browser, in both languages; and the
  documentation. A feature is merged only once they are done.

## Shipping

- **GitHub is where the work is done, and the department's GitLab is where it ships.** `main` is pushed to
  GitLab over HTTPS from the development machine **once a whole feature is complete**, never after each pull
  request: a feature built in several goes once, after its last. The red lines let developers push and
  servers only pull, so no server pushes to another.
- **That push deploys.** The pipeline tests, builds the four images with kaniko and deploys them to the
  department's VM ([section 7](docs/operations/deployment/05-department-ci-cd.md)). Merge only what is
  verified, and watch the pipeline the push starts.
- **The containers run as OpenShift runs them**: an arbitrary non-root UID in group 0, a read-only root
  filesystem, no capabilities, no port below 1024 ([ADR-007](docs/adr/ADR-007-deployment.md)). Code that
  writes anywhere but a configured volume or `/tmp`, needs a particular user, or reads a file the image does
  not carry works on a laptop and breaks the deployment. `deploy/compose` enforces all of it: run it when in
  doubt.
- **Migrations are forward-only.** One that has run is never edited - the migrator refuses to start if it
  was - and a change to the schema is a new migration. Seeds are not migrations: they are applied once, by
  hand ([Running the system](docs/operations/running-the-system.md#3-schema)).
- **A setting chosen because of the laptop** - the whole stack runs on one, under hard limits, until it moves
  to dedicated hardware - is listed in [dedicated hardware](docs/operations/dedicated-hardware.md), in the
  same change.

## The interface

- **Persian and English, right to left and left to right.** Every visible change works in both languages and
  in both directions ([internationalization](docs/architecture/22-internationalization.md)). The words live in
  `frontend/src/i18n/locales/en.json` and `fa.json`, and the Persian follows one
  [glossary](docs/architecture/23-persian-glossary.md). English is the default, and each person's language
  follows their account.
- **Sides are logical**: `ms-`, `pe-`, `start-`, `text-end`, `rounded-s-`, `border-e` - never `ml-`, `pr-`,
  `left-` or `text-right`, which stay put when the page turns right to left. A test fails on a new one.
- **Identifiers keep their form.** An MSISDN, IMSI, IMEI, TAC or ICCID is written with `IdentifierText`, in
  Latin digits, left to right, in both languages: identifiers are copied into other systems. Quantities,
  percentages and dates take the reader's digits, and a date is written with `DateText`: Jalali on a Persian
  page, with the Gregorian on hover.
- **Tokens, not literal colours.** The design tokens live in `frontend/src/design-system/`. A chart sets its
  option through `setThemedOption` and redraws on `useChartRevision`, so that it follows each person's
  appearance settings; a test fails otherwise.
- **The traps that have already cost time** - sixteen of them, from `oklch()` in a chart to `truncate` on a
  Persian page - are listed in the [working agreements](CLAUDE.md#ui), each with the test that guards it. The
  conventions are in the [UI design system](docs/architecture/16-ui-design-system.md).
- **The product owner approves every change to the interface before it is built** - its look, its behaviour, its
  navigation and its shared components, small refinements included. Show the problem, a recommendation, the
  trade-offs, what might be lost and a prototype ([design governance](docs/architecture/21-design-governance.md);
  what is approved and waits to be built is in the [design roadmap](docs/design/roadmap.md)). Routine translation choices
  need no approval.
- **Vue, never React.** Patterns taken from React design systems are rebuilt in Vue, on the tokens.
- **Look at it in a browser, in both languages.** No test can see where a text is cut, or what is drawn over
  what.

## Counting

- **The grain is a binding**: a number, a SIM and a handset, `(msisdn, imsi, imei)`. Never write "users" or
  "devices" without the unit. Samsung is 49.8 M bindings, 37.9 M subscribers or 36.3 M handsets, and each is
  the right answer to a different question.
- **A distinct count is an estimate** (`uniq()`, about 0.5% error), and is labelled one.
- **A row with no handset is not counted** ([ADR-020](docs/adr/ADR-020-rows-with-no-handset.md)). A new read
  of the rows uses `AnalyticsSchema.NoHandset`.
- **A dual-SIM handset carries two IMEIs**, paired in one of two schemes: the next serial in the same TAC, or a
  twin TAC with the same serial. A rule that handles only one misses every handset of the other.

## Security and privacy

- **The repository is public.** No credential, key, token, hostname, address, internal contact or ticket path
  goes into the code, a commit, an issue or a pull request. MCI's documents are cited by section, never
  copied.
- **No subscriber's identifiers either** (the owner, 2026-12-21). A document masks a number, SIM or handset as
  the product masks it when masking is on - `914*****10`, `43211******1332`, `35446411******` - and a test uses
  a stand-in of the same shape whose digits are plainly made up: `9121234567`, `432119990012345`.
  `frontend/tests/unit/lib/subscriberIdentifiers.spec.ts` fails on one that looks real. Git history still holds
  those written before that day.
- **Key material is generated on the server it serves**, and never passes through the repository or a
  conversation. PI holds key references, never key values.
- **Real data stays out.** The tests use fixtures, and the dumps never enter the repository.

## Documenting it

- **A significant change is written up in [`docs/`](docs/)**, not only in its commits: a decision as an ADR in
  [`docs/adr/`](docs/adr/), with its evidence and the simpler options it rejected, and how a part works in
  [`docs/architecture/`](docs/architecture/).
- **A suggestion not built** goes into the [backlog](docs/backlog.md), with its evidence and its cost.
- **The README stays current**, and every figure in it is measured.
- **A conclusion that turns out wrong is marked SUPERSEDED** and kept, not deleted.

## The changelog

Every pull request adds its line to [CHANGELOG.md](CHANGELOG.md): in the month it is merged, under the kind of
change it makes - Added, Changed, Deprecated, Removed, Fixed, Security or Documentation - with its number. The
line goes in once the pull request is open, and its number known.

## Before asking for a merge

- [ ] A test that fails without the change, and passes with it
- [ ] Anything visible checked in a browser, in both languages and both directions
- [ ] The ADR, the architecture page, the backlog or the dedicated-hardware list, where the change touches them
- [ ] Its line in the changelog
- [ ] No credential, hostname, address, data file or subscriber's identifier anywhere in the diff
- [ ] At the end of a feature, every proof above, before the merge that completes it
