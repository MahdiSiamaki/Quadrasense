# ADR-037: Two IMEIs, one phone: the pairs are learned from the data

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decided by:** the product owner chose IM-13 of the feature study (`docs/research/2026-12-feature-study.md`) on 2026-12-22, and asked for the
  rules to be tested and explained in Help. The tests are in `docs/discovery/08-two-imeis-one-phone.md`.

## Context

A phone with two SIM slots has two IMEIs, and nothing in the feed or in GSMA's catalogue says which two. The product knew two patterns: the next
serial number in one TAC (Xiaomi, Redmi), and a TAC 100 higher with the same serial number (Samsung). It used them in two places: *Same physical
handset* in Explorer, and Lifecycle, where the higher IMEI of a pair was set aside.

Measured on 1.86 million numbers and on a month the rules had not seen:

- The two patterns were right, but found **56 of 100** pairs. The largest gaps were Samsung's other twin TACs, Nokia, Huawei and Honor.
- Setting the higher IMEI aside lost its days. A SIM moved to the phone's other slot had "left" the phone. **21% of the changes of handset
  Lifecycle showed were not changes.** On the whole network it was 22.5%: 4.85 of 21.59 million.

## Decision 1: each planning run learns the rules

Before a planning run is written it reads 32 stretches of 50,000 numbers and keeps, for each TAC, where a phone's other IMEI is:
`sqm.planning_imei_pair` (analytics migration 039) with the TAC, the other TAC, the distance and the number of phones that showed it.

- **Evidence:** a number that held exactly two IMEIs of one model, at any time. Only models GSMA gives two or more IMEIs, or says nothing of when
  they are phones. Modems and dongles are left out: a customer's box of them looks like pairs.
- **At least three phones.** By chance, 0.0008 false rules pass in the whole sample; with two phones, 9.8.
- **A distance of 2 to 10 beside a next-serial rule is dropped.** It is the next phone in the box.
- **The rules belong to the run.** A run never exists without the rules its figures were counted by, and an older run keeps its own.
- **Learned again, they stay the same.** The first run learned from numbers of which 87% were not in the test: its rules are the test's for 99% of
  the phones behind them. What differs are rare models, at 3 to 12 phones a rule.

## Decision 2: a phone's two stays are joined

The two IMEIs of a phone on one number are one phone from the first day of the earlier to the last day of the later. Neither IMEI is set aside.
A model with nothing learned keeps the two old patterns, which were right in about 97 of 100 such cases.

The definition version of a planning run goes from 3 to 4, so every figure of Lifecycle changes once, on the first run after the release, and the
page says of an older delivery that it did not join them yet. No number changes its class, so the counting method stays 2 and no trend has a step.

## Decision 3: iPhones by what they do, and only as *Likely*

An iPhone's two IMEIs are at no fixed distance. Two of one model on one number are one phone in about 95 of 100 cases **when both are in one
TAC**; in two TACs they are nearly always two phones. So Lifecycle joins two of one TAC, taken two by two in the order the number held them, and
Explorer shows them as *Likely*, never as a fact.

## Decision 4: GSMA's "one IMEI" is believed

No pair is offered for a model whose record says one IMEI. The data contradicts that on 7 TACs, 0.1% of the handsets.

## Decision 5: which side the other IMEI is on is learned too

A distance has two sides. To say whether a phone's other slot is ours, and to count phones instead of IMEIs, the product has to look the other
IMEI up over the whole network, at one place and not at two: at the wrong side stands another customer's phone.

Between two TACs the TAC says it. In one TAC the lower IMEIs sit in every second stretch of the serial numbers, and which one is learned
(`planning_imei_pair.side`). A rule is **sure** when 98 of 100 of the phones seen of its TACs are on it and on one side: 3,874 of the 5,991 rules
of the first run, which hold 57.8 of the 64.7 million handsets with a rule. Learned on half of the stretches and tried on the other half, the IMEI a sure rule names
was the phone's in 151,406 of 151,475 cases.

A rule that is not sure is used in one direction only: with nobody at any of its places the other slot is not ours, and with somebody there it is
*not known*. `19-network-planning.md`, sections 8 and 9, have the two figures built on this.

## What stays as it is

- **A handset in a count is still an IMEI.** *Physical phones* (NF-07) is a second figure beside it, marked estimated.
- The dashboard's *handset changes* compare a day's files, IMEI by IMEI. A move to the phone's other slot still counts there, and Help says so.
- `planning_number`'s device age, and the four old positions in the numbers statement.

## What it costs

| | The first run on the laptop, 2026-12-23, one thread, 32 chunks |
|---|---|
| Learning, once a run | 11 s for the 32 stretches, the slowest 0.5 s, at most 174 MiB; 5,991 rules and 6,037 iPhone TACs |
| Joining, for a chunk | 17.5 s on average, the slowest 37.5 s, at most 335 MiB. Setting IMEIs aside took 13.4 s, 61.1 s and 312 MiB (2026-10-27) |
| All of Lifecycle | 60 minutes, against 55 on 2026-10-27 with one day less |
| The other slot and the phones (Decision 5) | 14 minutes and 0.9 GiB that a run keeps (`19-network-planning.md`, sections 8 and 9) |

The rules are two constant arrays looked up by `transform`, not a join: a join would read the bindings out of order and hold every number in
memory. A map per number took 46 s.

## Options not taken

| Option | Why not |
|---|---|
| Keep the two patterns | 44 of 100 pairs stay unknown, and Nokia, Huawei and Honor look as if their customers change handset more often |
| Write each maker's pattern into the code | 1,844 pairs of TACs and 1,474 distances, and new models every month |
| Ask GSMA or the makers | The catalogue has the number of IMEIs only, and the serial number is the maker's own business |
| Say "one phone" when two IMEIs arrive on a number on one day | Two phones bought together arrive on one day as well |
| Give every phone an identity of its own in the store | It changes the grain of every table (`docs/adr/ADR-013-binding-history.md`). The marts answer today's questions with a rule per TAC |

## Consequences

- A second IMEI never used on this network stays unknown, and so do 1 to 2 in 100 handsets of models too rare to have shown three pairs.
- The rules follow the market: a new model joins once three of its phones were seen with both IMEIs, at the next run.
- `tests/Sqm.Integration.Tests/PlanningImeiPairTests.cs` holds the cases that went wrong while it was built: a pair whose serial number runs
  backwards into the neighbouring TAC, a box of phones beside a next-serial rule, and an iPhone's IMEIs taken by value instead of by order.
