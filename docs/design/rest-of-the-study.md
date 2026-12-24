# The rest of the feature study, as one feature

The owner chose the third group of `../research/2026-12-feature-study.md` on 2026-12-24, and with it "everything else" of the study, to be
done the way the first two groups were: one complete prototype, one approval, one build, one merge. This is the one document they are
built from. What each item is for, and the figures behind it, are in the study; what is decided here is how each one looks, behaves and
is served.

State: **waiting for the owner.** Nothing here is in the product before the yes. The prototype is the product itself with these changes in
it, on made-up data: `prototypes/app/` (how to run it: `prototypes/README.md`).

The rules of `first-and-second-group.md` hold for all of them: both languages, four states, facts from the server and sentences from the
page, aggregates free and files of identifiers under one rule.

## What they share

- **A printed page.** A4, with the title, a number, the date and the day the data ends, printed by the browser and saved as PDF from
  there. The monthly report, the evidence for the operator and the official extract are three uses of it. Each is printed in the language
  chosen on the page. No PDF engine on the server: a browser already lays Persian out correctly, and the red lines ask for as few moving
  parts as possible.
- **A pasted list.** One field that takes numbers, SIMs, handsets or TACs, one to a line or separated by commas, and says how many it
  read, how many came twice and which it could not read. Explorer, the tags and the do-not-contact list use it.
- **One filter for models.** Brand, type, operating system, LTE, 5G, eSIM, satellite, SIM slots, year, tag. The catalogue uses it, a
  segment is one of these saved, and the server turns either into TACs in one place.
- **Share with people and roles.** The dashboards' dialog, now also for a saved query.

## Where they live

The sidebar gains *Cases* after Risk signals and *Reports* after Network planning. Devices gains the tab *Segments*. Explorer's Simple mode
gains a choice, *One · Side by side · A list*. Everything else is on a page that is there today.

| New permission | Who gets it at first | For |
|---|---|---|
| `case.view` | Analyst, Administrator, Auditor | Cases and the watched identifiers |
| `case.work` | Analyst, Administrator | Opening, working on and deciding cases; watching |
| `catalogue.manage` | Administrator | Tags on models, vendor names, our bands |
| `extract.issue` | Administrator | Official extracts |

## Risk and cases

### NF-02 Cases and a watchlist

**Shown.** A page *Cases* with two tabs. *Cases*: open ones, mine, nobody's or all, by kind and by status, and a search by a case's number or by a
whole identifier. *Watched*: what this person watches, why, until when, and the newest change.

A case has a number (C-1042), what it is about, the evidence as it was on the day it was opened, notes, who works on it, and what happened
line by line. The evidence is frozen because the lists it came from are counted again every day.

    Open  ->  In progress  ->  Waiting for a second person  ->  Closed: confirmed
                           ->  Closed: dismissed, with a reason

**Nobody confirms a case alone.** Whoever works on it proposes *Confirmed*; another person with the same permission confirms it or sends it
back, and is told by the bell. A confirmed case is the only thing that gives an entity the level *Confirmed (by a person)*, which ADR-014
has kept free for this since October. One person may dismiss a case.

A case is opened from a risk row, an identifier's page in Explorer, a flagged day, a machine SIM (NF-03) or an IMEI class (NF-04). Rows
that already have one say so, and a list can leave them out. The *Rules* tab says for each rule how many cases it led to and what became of them,
which is the first measure of whether a rule is any good.

A watched identifier tells its watcher when its SIM, handset or number changes. The bell says that something watched changed, never which
identifier. A watch has a reason and an end: 30, 60 or 90 days, at most 50 a person.

**Lost.** One more page to keep tidy: a case nobody closes stays open. The list shows how old each one is.

### IM-20 A defect has a life

The same page, a second kind. *Data defect*: Open, In progress, Sent to the operator, Closed (corrected, accepted as it is, or not a
defect). It covers one measure over a period; a newly flagged day of the same measure joins it by itself. Data quality's *Day by day* shows the case
beside the flag. No second person is needed: nobody is accused.

### NF-22 Evidence for the operator

From a data defect, one button makes a printed page: what is out of line, day by day against the usual value, how we know, and the
questions the operator has to answer. Up to 200 examples come as a separate file, under the rule for files of identifiers (NF-24).

### NF-03 Machine SIM in a phone

### NF-04 A class for each IMEI

### IM-18 What this limit would have listed before

Beside a threshold the list already shows how the values spread today. It gains the same rule's length at this limit in each earlier run, so a new
limit is judged on more than one day. Runs are thrown away after a while, so a small table keeps the lengths, written when a run is
published. It starts with the runs that exist.

### NF-05 Links several steps out

Explorer, *Relationships*, a choice *List · Picture*. The picture puts the identifier in the middle column and what it is bound to in
columns beside it, up to three steps. A crowded branch is folded ("+38 SIMs") and opened by a press. A press on any other mark puts it in
the middle.

## Data quality

### IM-21 A trend for each category, and leftovers

Each category's row gains a small line of its last runs. *Leftovers* becomes a category of its own: active bindings beyond one for each SIM.

## Devices

### NF-09 Our own tags on models

A short list a person keeps: VoLTE works, tracker, payment terminal, sold by us, test device. A tag is put on a model from its page or on a
pasted list of TACs, with a note where it comes from. It is shown on the model's page and can be asked for in the catalogue, in a segment
and in Explorer. *Settings, Tags on models* holds the list and what each tag is on.

### IM-04 Filter the list by capability

### IM-06 Where a model's users came from, and went to

### IM-07 Vendor names

### NF-10 Segments

## Explorer

### IM-09 Paste a list
### IM-10 Share a saved query
### IM-11 More to ask by
### IM-12 Two identifiers side by side
### NF-28 Official extract

## Dashboards and reports

### IM-02 A text card and a goal line
### IM-03 Earlier versions
### NF-14 Tell me when
### NF-16 What changed, in sentences
### NF-15 Monthly report

## Planning and campaigns

### NF-12 eSIMs certainly in use
### IM-14 Our bands
### IM-15 Campaign lists from more views
### NF-11 Did the campaign work?

## Audit and administration

### NF-25 Who looked at what
### NF-26 Access review
### IM-23 Who calls what

## Imports

### IM-22 What a new GSMA version will do to the figures

## Everywhere

### NF-19 Search from anywhere
### IM-24 What's new

## Smaller ones

## What cannot be built now

## What the server answers
