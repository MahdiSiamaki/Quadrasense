# ADR-038: One rule for taking identifiers out

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decided by:** the product owner chose NF-24 of the feature study (`docs/research/2026-12-feature-study.md`) on 2026-12-22. The size of the
  allowance is one of the five decisions put to the owner with the prototype (`docs/design/proposals.md`, proposal 10).

## Context

A file that names numbers, SIMs or handsets could leave the product in three ways, each with a rule of its own:

| From | Asked first | Limit |
|---|---|---|
| A campaign list (Planning) | A reason, and a second person | The whole class |
| Explorer | Nothing | 10,000 rows a file, as often as wanted |
| A risk list | Nothing | 10,000 rows a file, as often as wanted |

All three were audited. But a person who may look up and export could take the whole estate in files of 10,000, and only somebody who read the
audit trail afterwards would notice. The strict rule stood on the list with the clearest purpose.

## Decision

**Every file that names somebody follows one rule**, wherever it is made:

1. **A reason, always**, 10 to 1,000 characters. It is kept with the request and shown to whoever decides.
2. **An allowance of rows for each person each day**, from midnight in Tehran: 10,000, which is what one file from Explorer can hold. Within it
   the file downloads at once, so ordinary work is not slower than one sentence. What counts is the rows that were asked for and granted:
   withdrawing a request, or never downloading its file, gives nothing back. A file a second person answered for takes nothing.
3. **Over it, a second person**, exactly as for a campaign list: never the person who asked, and the database refuses it again.
4. **A campaign list always needs the second person**, whatever its size. It is made to contact people. Should the owner set a size under which
   it does not (`IdentifierExport:CampaignThreshold`, 0 today), a smaller list is a file like any other and takes from the allowance.
5. **An approved file is made when it is downloaded**, for 72 hours, and never holds more rows than were approved. Nothing is kept on the server
   between the two.
6. **A list whose identifiers are masked names nobody**, and is exported as before.

The page *Campaign lists* becomes *Identifier exports* and lists every one of them: what, how many, why, who asked, who decided, how often it was
downloaded. Each step is audited with the request's id, count and reason, never an identifier.

**The rule is one statement in PostgreSQL**, not a check in the application: the request is inserted together with the sum of what the person took
that day, under a lock of that person's own. Twelve requests sent at the same moment are judged one after the other, and a test sends them.

**The old ways out are closed, not only unlinked.** Explorer and the risk lists keep their own export for files that name nobody. Asked for one that
does, they refuse with the reason and audit the refusal, so a page left open from before the update is told to reload, and a script finds no way
round.

## What it does not cover

- **Reading on the screen.** A look-up and a list are audited, as before. A page holds 500 rows at most, and paging ends at 10,000.
- **Other systems.** The integration interface has its own scopes, its own limits and its own audit (ADR-024).
- **Dashboards.** Their files hold counts, and no identifier.

## Options not taken

| Option | Why not |
|---|---|
| A second person for every file | Two people can approve today. Analysts would wait for each list of 50 SIMs, and approving would become a habit |
| A reason only | It explains a file. It does not stop the hundredth one of a day |
| An allowance for each week or month | It lets a whole month's rows go in one morning |
| Counting files instead of rows | One file of 10,000 rows and one of 5 are not the same risk |

## Consequences

- Somebody who takes more than 10,000 rows a day now waits for a colleague.
- The allowance is configuration, so the owner can change it without a release of the interface. `IdentifierExport` holds `DailyRows` (10,000),
  `CampaignThreshold` (0) and `ValidHours` (72), and takes the place of `CampaignExport`.
- `campaign.export_request` becomes the one table of requests, with what the file is made from (operational migration 035); the constraint that
  nobody approves their own request stays where it is. The requests of before read as campaign lists of numbers, which is what they were.
- The permission `campaign.approve` keeps its code and its holders, and is now called *Approve identifier exports*.
- The routes are `/api/v1/identifier-exports`. `/api/v1/campaign-exports` is gone: only the product's own pages used it.
