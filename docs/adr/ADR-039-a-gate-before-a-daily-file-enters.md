# ADR-039: A gate before a daily file enters

- **Status:** Accepted
- **Date:** 2026-12-23
- **Decided by:** the product owner chose NF-20 of the feature study (`docs/research/2026-12-feature-study.md`) on 2026-12-22, and approved on
  2026-12-23 that whoever may repeat an import lets a held file in or refuses it, while the later days wait.

## Context

Validation reads rows and the four checks read a day once it is in (`docs/architecture/15-feed-quality.md`). Nothing looked at a file as a
whole before its rows were written. On 25 and 26 August 2026 a tenth of the rows carried an IMEI cut to eight digits: both files passed every
rule, went into every table, and were found weeks later because a chart looked wrong. A day can be replaced afterwards, but that means a new
file from the operator, and none has come so far. What must never happen is the other error: a good file stopped so often
that people let everything in without looking.

## Decision

A daily file is compared with **the 28 files before it**, before a row of it is written, and is **held** when one of four things is true:

1. it has under **half the usual rows**;
2. its share of additions is further from the usual than eight times the usual spread **and** 8 points, above or below;
3. the same for its share of rows without a handset, above only;
4. the same for its share of malformed IMEIs, above only.

"Usual" is the middle value and the spread the middle distance from it, so one strange file among the 28 moves neither. Under seven files
there is nothing to compare with, and nothing is held.

- The shares are counted while validation reads every row, so the gate reads nothing of its own.
- A held import is in the state `HELD` (operational migration 033), its measures are stored with it (`imports.import_hold`), and **the later
  days of the same source wait**: a day can only be folded on the one before it.
- Somebody with `import.reprocess` decides, with a reason of 10 to 500 characters that is stored and audited. **Import it anyway** puts the
  file back in the queue and the gate asks no second time. **Refuse the file** ends the import as cancelled, and the day stays missing until another
  file comes for it.
- Notifications tell everyone with `import.view` (ADR-040), and Import Center names the file and what is unusual.

## Evidence

The rule on the 298 files of 26 January to 30 November 2026, each against the ones before it:

| | |
|---|---|
| Held | 25 August (9.9% malformed) and 26 August (9.2%): one episode in ten months, and a real defect |
| Not held, and flagged after the import | 2 and 3 May (4.6 and 4.8% malformed), 6 and 7 November (5.6 and 5.1%) |
| The smallest file | 61% of the usual rows |
| The furthest shares of additions | 6.4 spreads above (15 August), 7.5 below (20 October, the day the shifted IMEIs ended) |

Without the 8 points the gate would also have stopped 30 July to 1 August, when 0.15 to 0.21% of the rows had no handset: far above the usual
share, and no reason to stop anything.

## Options not taken

| Option | Why not |
|---|---|
| Fixed limits ("at least 5 million rows") | The middle file of a month had 6.6 million rows in July and 10.5 million in September, for good reasons |
| Hold on the four checks' own rule, 5 times the reference | It flags the SIMs with several numbers on every day since 28 July: every file would wait |
| Refuse on its own | The data is what the operator sent, and a refused day is a gap. Only a person can weigh that |
| Import it and mark the day | That is what the checks do. The rows are then in every table, and in every count of a distinct number |
| Quarantine, which exists | It is for a file that cannot be read. A held file can be, and may be right |

## Consequences

- About once a year somebody has to decide, and until they do the newer days wait. The page, the bell and the header's date say so.
- The gate sees a file, not a subscriber. A defect in one row in twenty passes it, and the checks flag the day afterwards.
- `FileRules` in `Sqm.Domain` is the whole rule. A change of a limit is judged on every file there is before it ships
  (`docs/architecture/15-feed-quality.md`).
