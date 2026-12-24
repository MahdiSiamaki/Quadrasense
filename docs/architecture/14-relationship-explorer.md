# Relationship Explorer — what is a fact and what is inferred

**Status:** Built 2026-09-17. Every figure measured against the running system. **Since 2026-12-23 the pairs are learned from the data**
(ADR-037, `docs/discovery/08-two-imeis-one-phone.md`), and a number and a SIM open with two answers: the current handset and the swap check.
**Read after:** `02-glossary.md`.

---

## What it does

Start from a phone number, a SIM or a handset; see everything connected to it; click any of them
to move there. `POST /api/v1/relationships/explore`, and a page at `/relationships`.

> **Since 2026-10-19 the page is the Explorer's Relationships view** (`18-explorer-modes.md`);
> `/relationships` redirects there. The endpoint, its permissions and its audit are unchanged.

Length alone decides what was typed — 10 digits a number, 14 a handset, 15 a SIM — using the same
`DeviceSearchTerm` the Devices search uses, so an identifier cannot mean one thing on one page and
something else on another.

## Almost all of it is a fact, not an inference

The grain of this dataset is the binding, `(msisdn, imsi, imei)`. Every link the explorer draws
between the three is therefore already recorded; the work is reaching it from whichever identifier
the operator holds. Each direction reads the copy of current state sorted for it —
`binding_current` by MSISDN, `binding_by_imsi` by IMSI, `binding_by_imei` by IMEI — which turns a
315-million-row scan into a primary-key read.

Measured on handset `86453906******`: two bindings, one number, two SIMs (one active, one ended
2026-04-15 — a SIM swap, visible because a binding is kept after it ends).

## Which handset is it on now, and what has changed (2026-12-23)

The two questions support and fraud ask first about a number stand above the list of its bindings, in Simple mode's Details. The page of a
SIM has the same two cards. They ride on the lookup that is made and audited anyway: no second request, and no page of their own.

**One number in five has several handsets the feed never removed**, so "the active one" is no answer. Each answer says how sure it is:

| | When |
|---|---|
| *Certain* | it is the only handset not removed |
| *Likely* | the feed last spoke of it at least **14 days** after every other, and it has been there for **7 days** |
| *Not clear* | none of several is clearly the newest. **None is named** |

What counts is when the feed last spoke of a handset, not that it is active: every add is a sighting, also of a binding it never removed.

**A handset tried for less than 7 days is not a change of handset**, which is Lifecycle's own rule (`19-network-planning.md`, section 6). Of
46,659 handsets that turned up beside another one on a number, 73% were gone after one day and 88% within six. Counted as changes, they made
57% of the numbers look as if they had a new handset since January; with the rule it is 31%. A SIM is stricter: another SIM in the place of
this one is a change even for a day, because that is what a swap looks like. A SIM or a handset that arrived in the last 7 days is marked
either way.

*Did the number change hands?* is *Possibly* after 30 days or more without any SIM before the present one, and *The data cannot say* where
the feed never removed the earlier SIM.

Measured on 100 stretches drawn at random (the laptop, 31 October 2026): of 12,418 numbers with a handset, 80.1% have a certain one, 13.3% a
likely one, and for 6.6% none is named. Judged on four earlier days against the three weeks after each, on 50,545 answers: a handset called
*Certain* was still there in 90.0% of the cases and one called *Likely* in 89.4%. `CurrentUseBuilder` is the whole rule, and its limits are
constants beside it. Everything is exact to the day of a daily file, never to the hour, and the cards say "as of".

## The one derived section, and why it is narrow

A dual-SIM phone carries **two IMEIs**, one per radio — the GSMA record confirms it for 76.9% of
bindings (`imeiQuantity = 2`). Nothing in the feed says which two belong together.

What can be *shown* is a pair sitting at a position manufacturers use for a second radio, of the
same model, where the same phone number has been seen on both. Proximity alone is not evidence:
within a popular TAC roughly a quarter of serials sit next to another live handset simply because
the model sold well. **The shared subscriber is what makes it a pair.**

**Since 2026-12-23 where a model puts its second IMEI is learned from the data, model by model** (ADR-037). Each planning run learns the
rules from 1.6 million numbers, and the card says which one it used, on how many phones it was seen, and whether the pair is *Known* or
*Likely*. The two schemes below were the whole rule until then. They were right, and they found 56 of 100 pairs. Only a model with nothing
learned still falls back on them, as *Likely*. A model GSMA gives one IMEI never gets a pair, and two iPhones of one TAC on one number are
*Likely*, because iPhones follow no distance.

**There are two allocation schemes, and only knowing one of them is how this was wrong to begin
with.**

*Adjacent serial, same TAC* (+1) — Xiaomi, Redmi. TAC 86453906, 151,113 handsets:

| serial distance | pairs sharing a number |
|---|---:|
| **1** | **4,760** |
| 2 | 0 |
| 3 | 1 |
| 1000 | 0 |

*Identical serial, twin TAC* (+100,000,000, i.e. TAC + 100) — Samsung. The GSMA database lists
both TACs under one marketing name; **2,737 TACs across 362 models** have such a twin. Galaxy A51,
TACs 35446411 and 35446511:

| offset | pairs sharing a number |
|---|---:|
| **+100,000,000** | **3,290** |
| +1 | 0 |
| +200,000,000 | 0 |

Each is a signature, not a tendency. Nothing but one physical handset produces it.

### How the second scheme was found, which is the part worth remembering

The first version knew only the +1 rule. It had been measured, it was right, and it reported
**zero** pairs for Samsung — the largest vendor on this network — which was read as "Samsung does
not do this" rather than "the rule does not cover Samsung".

It was caught by the product owner asking a question with a known answer: two of their own numbers,
in one phone. The data showed both on Galaxy A51 IMEIs `35446411******` and `35446511******` —
identical six-digit serials, TACs a hundred apart. The rule that missed it looked correct and had
evidence behind it. The evidence was from the wrong vendor.

**And it was checked from one end only.** The case was found from the owner's *numbers*, and a search
from either *handset* never showed the pair - until 2026-10-19, when the Explorer's Simple mode put a
handset search in front of the pair section. The pair search ran only when the graph had other
handsets in it, and a handset centre has none: every row is its own IMEI, removed as the centre. The
rule was right; the call to it never happened. `RelationshipPairRealDataTests` now holds the pair from
both IMEIs and from the shared number, and fails on the old gate.

## Why it will not show every real pair

Stated on the page itself, because absence here is not evidence of absence in the world.

**A second radio only appears if a SIM of this network has used it.** A binding requires an IMSI
from this operator, so a dual-SIM phone whose other slot holds a competitor's SIM has an IMEI that
is simply not in this dataset.

> **SUPERSEDED (2026-12-23).** This used to say that a Galaxy A54 5G can have no pair, because the TAC 100 higher does not exist, and that
> other schemes might exist. They do. Its other TAC is `35705938`, with the same serial number, and there are 1,844 such pairs of TACs and
> 1,474 distances (`docs/discovery/08-two-imeis-one-phone.md`). The A54 is now one of the two cases `RelationshipPairRealDataTests` holds.

**A model may be too rare to have shown its rule.** A rule needs three phones. That leaves 1 to 2 in 100 handsets of models with two IMEIs.

So a handset showing no pair is **not** shown to be single-SIM. The rule stays strict, because a wrong pairing is worse than a missing one —
nobody re-checks a link that looks right.

## Permission is per identifier kind, not per page

A relationship has two ends and seeing it means seeing both:

| section | needs |
|---|---|
| centre is a number | `lookup.subscriber` |
| centre is a SIM | `lookup.imsi` |
| centre is a handset | `lookup.imei` |
| phone numbers listed | `lookup.subscriber` |
| SIMs listed | `lookup.imsi` |
| handsets listed, and pairing | `lookup.imei` |

A section the caller may not see is **named as withheld**, not returned empty — an empty list
reads as "this number has no devices", which is a different and false statement.

The identifier travels in the POST body, never a URL, so it stays out of access logs, proxy logs
and browser history. Every call is audited including refusals, with counts rather than the
neighbouring identifiers: repeating them would make the audit log a second copy of the data it
exists to police. The permission checks run inside the handler, which puts them outside the
pipeline's automatic audit — the trap `DeviceEndpoints` documents, where a check made this way once
left a refusal unrecorded.

## Limits

- **500 bindings** per identifier, and the caller is told when the cap bit. One SIM in this data
  carries 1,216 handsets; that row is real and worth seeing, but not by rendering it whole.
- **40 handsets** are probed for a pair, each contributing two candidate serials to one IN list
  against a table sorted by IMEI.
