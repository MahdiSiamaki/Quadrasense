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
  read, how many came twice and which it could not read. A space does not separate: "0912 123 4003" is one number. Explorer, the tags and
  the do-not-contact list use it.
- **One filter for models.** Brand, type, operating system, LTE, 5G, eSIM, satellite, SIM slots, year, tag. The catalogue uses it, a
  segment is one of these saved, and the server turns either into TACs in one place.
- **Share with people and roles.** The dashboards' dialog, now also for a saved query.
- **One sentence for one change.** What the card *What changed* says of a movement, the monthly report says in the same words.
- **The bell** (NF-13) carries six more kinds of news: a figure passed its limit, a report is written, a case was given to you, a case waits
  for a second person, a watched identifier changed, an access review is due. Each can be switched off, like the ten before them.

## Where they live

| Where | What is new there |
|---|---|
| Sidebar | *Reports* after Network planning, *Cases* after Risk signals, a search at the top, a dot on *Help* when there is something new |
| Devices | A tab *Segments*; more filters on the catalogue |
| Explorer | Simple mode: *One · Two side by side · A list* |
| Planning | A tab *Campaigns* |
| Risk signals | A tab *IMEI classes* |
| Monitoring | A tab *Look-ups* beside the audit log |
| Settings | *Access review*, *Model tags*, *Vendor names*; *Identifier exports* gains a tab for official extracts |
| Help | *What's new*; two topics more, Reports and Cases |

Everything else is on a page, in a menu or in a dialog that is there today.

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

**The study's rule did not hold.** It asked for a SIM first seen in a machine and now in a phone. Of such SIMs, 8 to 20% are in a phone
today: ordinary customers move an ordinary SIM from a modem to a phone. What does hold is that SIMs are made in series. In 10,764 blocks of
10,000 consecutive IMSIs (13 of 48 equal ranges of the laptop's data, 25.7 million SIMs, 31 October), a few blocks hold almost nothing but
machines:

| Share of a series only ever in machines | Series | SIMs | In a phone for 7 days or more |
|---|---|---|---|
| 95% or more | 43 | 282,682 | 2,117 (0.75%) |
| **90% or more** | 69 | 456,069 | 6,217 (1.36%) |
| 80% or more | 102 | 666,498 | 14,779 (2.22%) |
| 70% or more | 130 | 832,802 | 23,352 (2.80%) |
| 50% or more | 184 | 1,142,512 | 38,978 (3.41%) |

**Shown.** Planning, *IoT*, a card *Machine SIMs in phones*: how many, by month, by the kind of machine, and from which machine to which
phone. The list names SIMs, so it follows the rule for identifiers; a row can be watched or opened as a case. The proposal is 90% and 7 days.
Scaled to the whole estate that is about 255 series, 1.7 million SIMs and 23,000 of them in a phone; the first run counts it.

**Honest limit, on the card.** It says where a SIM is, not that a rule was broken.

**Cost.** All 48 ranges take about 40 minutes at one thread. It is a stage of the planning run.

### NF-04 A class for each IMEI

**Shown.** Risk signals, a tab *IMEI classes*, and one line on a handset's page. An IMEI stands in the first class that fits: its model is
not known to GSMA; it is shared by many SIMs; it is reported stolen; it is registered; nothing to say. *Stolen* and *registered* say "no
list yet" until somebody gives PI those lists. For information only: PI blocks nothing.

*Shared* means more SIMs than a limit in 30 days, and the page shows how many IMEIs each limit matches. A regulator's usual limit of 5 does
not fit this network. **A limit that matches more than 10,000 IMEIs is refused**, with its count.

| More than | 5 | 10 | 20 | 30 | **50** | 100 | 200 |
|---|---|---|---|---|---|---|---|
| SIMs in 30 days: IMEIs | 1,019,910 | 310,766 | 61,354 | 20,972 | **6,467** | 2,206 | 802 |

Of the 6,467, 3,847 are phones, 1,997 machines and 116 of an unknown model.

IMEIs that are not handsets stay on Data quality (ADR-020), and the page says how many there are.

**Cost.** The study expected to read the largest tables. That is not needed: the risk run keeps each IMEI's SIMs of 30 days already (2.4 s).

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

Each category's row gains a small line of its last runs. *Leftovers* becomes a category of its own: active bindings beyond one for each SIM,
39,435,580 or 34.0% of the active ones on 31 October. The four checks have their history already; the categories begin theirs with the first
run after this is built, one row a run.

## Devices

### NF-09 Our own tags on models

A short list a person keeps: VoLTE works, tracker, payment terminal, sold by us, test device. A tag is put on a model from its page or on a
pasted list of TACs, with a note where it comes from. It is shown on the model's page and can be asked for in the catalogue, in a segment
and in Explorer. *Settings, Tags on models* holds the list and what each tag is on.

**Whoever keeps the list** holds `catalogue.manage`. A tag without anybody to keep it goes stale, which is why the list says who changed it
last and when.

### IM-04 Filter the list by capability

The catalogue's *More filters* asks for LTE, 5G, eSIM, satellite, SIM slots, the years GSMA listed the model, a tag and a segment. *Not
stated* is an answer of its own: GSMA does not say it for many older models, and "no" would be a guess.

### IM-06 Where a model's users came from, and went to

On a model's page, two short lists from the newest planning run: the models people had before this one, and those they went on to. Changes
within one model are left out. One model takes 0.3 to 0.4 s in a first run; the most used one took 12.9 s, so it is measured again with
the query as built, and precomputed if it stays above the page's limit.

### IM-07 Vendor names

*Settings, Vendor names*: GSMA's makers and the one name each is counted under, those with none first. A new name shows how many models and
bindings it moves before it is saved. It takes effect with the next daily file, because the dashboards and the planning run are counted
again with it; until then the row says *waiting*, with who changed it. Never at once: that rebuild took 15 to 40 minutes on the server.

### NF-10 Segments

A group of models with a name: its filters are saved, not its models, so a model GSMA lists tomorrow joins by itself. "4G phones older
than four years" is 19,642 TACs and 46,553,007 bindings, read in 0.12 s from the daily table.

**Shown.** Devices, *Segments*: each with its size, its share and its last six months; *Compare two* puts two beside each other with what is
in both. A segment is a filter on dashboards and on single cards, in Planning, in Explorer and for a campaign list.

Everyone who sees devices sees the segments. Its author or whoever keeps the catalogue changes one. Deleting one says how many cards and
saved queries use it; they then say that it no longer exists, and never show the whole network in its place.

## Explorer

### IM-09 Paste a list

Up to 1,000 identifiers, one line for each: how many numbers, SIMs and handsets it had, the model, the last change, or *not found*. One entry
in the audit log for the whole question, with how many were asked. Taking the answer out follows the rule for identifiers. 1,000 numbers take 1.35 s
and 7 MB when each kind is asked by its own key. (Asked as one condition over three keys it ran past 90 s. Do not write it so.)

### IM-10 Share a saved query

With a person or a role, in the dashboards' dialog. They get the question, not the answer: it runs with their own permissions, and they
make a copy to change it.

### IM-11 More to ask by

New fields for bindings and events: LTE, 5G, eSIM, SIM slots, a tag, a segment, the planning class, and the first day a file held the
binding. A condition on a device is turned into TACs first, as the vendor's is today. Measured: 30 days of events on 5G phones, 33 million
rows in 8.1 s; one brand with eSIM in 0.03 s; the class of the 1,000 rows shown in 0.2 s; first seen in one week in 0.55 s. *First seen* is
empty for what the January dump already had, and the field says so.

### IM-12 Two identifiers side by side

Two numbers, SIMs or handsets: what they share first, with the days each held it and how far apart; then what is known about each. Two IMEIs of
one phone are said to be one, with the rule that says so (IM-13).

### NF-28 Official extract

Explorer, on an identifier, *Official extract*: a numbered page (E-118) with its whole history, who asked, for which purpose (a complaint,
a legal request, internal), their reference and the day the data ends. **It is kept exactly as it was issued**, so the same number always
shows the same page. The page says what it cannot say: not who used the SIM, not where, and nothing before the first day held.

**Who may issue one** holds `extract.issue`, which only an administrator has at first.

## Dashboards and reports

### IM-02 A text card and a goal line

A card *Text* of up to 2,000 characters: paragraphs, a list, bold words and links to pages of the product. No other link and no HTML, so a
shared dashboard cannot lead anybody away. A key figure and the trend of active bindings take a goal: under the figure, how far off it is,
and on the chart a dashed line, by a day if one is given.

### IM-03 Earlier versions

The last 15 saves of a dashboard, with who, when and how many cards changed. One can be looked at, and brought back; that makes a new
version, so nothing is lost.

### NF-14 Tell me when

In a key figure's menu: *above*, *below*, or *moves by* more than a limit. Checked after each daily file with the card's own filters, and told
in the bell once each time the limit is passed, not every day it stays there. At most 20 a person, listed in Settings, Notifications.

### NF-16 What changed, in sentences

A card of three to eight sentences over a day, a week or a month, each with a link to the page that shows it. Worked out once after each file,
by rules and not by a language model:

| Said | When |
|---|---|
| The network grew or shrank by n | Always first, unless the movement is smaller than the usual one of the last 60 days |
| A maker made most of it | It holds at least a third of the movement, and names its models only where the figures add up |
| A model grew or shrank fastest | In per cent, among the hundred largest |
| A model entered the twenty largest | |
| A model is new here | First seen in the period, the one with the most handsets |
| A day with far more SIM or handset changes | At least twice the usual day; a flagged day is said to be flagged |
| New entries in the risk lists | Only to those who may see them |

It stands under the key figures of the default dashboard. **That is a choice to decide**: it is the one card added to a page everybody opens.

### NF-15 Monthly report

*Reports*: a list of months, and each month as a page to print, in either language: what changed, the network day by day, the makers and
models, what the phones can do, SIM and handset changes and where people went, risk and cases, and the files behind it all. Counts and
model names only, never an identifier, and one CSV with every figure.

Written once, after the last file of a month, and kept. When a day of it is imported again later the page names the day and keeps its
figures. Parts a reader may not see are left out, and named. The bell says when one is ready. Never sent by e-mail: that waits for the relay.

### Smaller ones here

- **Official.** An administrator marks a dashboard as the one to use for its figures (`dashboard.manage`); it says so in the list and on the page.
- **On a wall.** Chosen dashboards fill the screen in turn, 15 seconds to 5 minutes each, until Esc. The sign-in policy still ends the session
  - after 8 idle hours, and after 24 in any case - so a wall is signed in once a day. A screen that never signs in would need an
  account that can only look, which nobody has asked for.

## Planning and campaigns

### NF-12 eSIMs certainly in use

Planning, *eSIM*: SIMs in phones made without a SIM slot, 2,867 on 31 October. A floor, and the card says so.

### IM-14 Our bands

Planning, *Bands and 5G*: a card with the operator's own LTE and 5G bands and who entered them, changed by whoever holds
`catalogue.manage`. Models are matched when the page is read, so every delivery follows at once and no run is counted again. Until they are
entered, the two comparisons are not drawn: the card asks for the bands.

### IM-15 Campaign lists from more views

By the year of the phone's model, by the month since when the number has held it, and for IoT devices, all or without LTE; with a segment on
top of any of them. The same dialog and the same second person as today.

### NF-11 Did the campaign work?

**A tenth of a list is held back at random** when it is taken for a campaign, and is not in the file; whoever asks can switch that off.
After 30 and 90 days the two groups are compared on what the list was for: now on LTE or 5G, changed SIM, our SIMs in both slots, changed
handset, or changed to a newer model.

**Shown.** Planning, *Campaigns*: each list with the difference in points and one of four verdicts: *A real difference*, *The other way*,
*No difference seen*, *Too few to tell*. A campaign's page shows both groups, the range the true difference lies in 95 times of 100, and how
it is worked out. At a usual rate of 8%, seeing one point needs a list of about 64,000 numbers, and two points one of 16,000; the dialog says it
before the list is asked for.

Which number was in which group is deleted after 120 days. The counts stay.

**Do not contact.** Numbers no campaign list includes, added in lots with a reason and never listed back; one number can be asked about.
Lists that wait for approval leave them out too. Adding needs `campaign.export`, removing `campaign.approve`.

## Audit and administration

### NF-25 Who looked at what

**What is missing today.** The audit log says who looked something up, when and how many rows came back, and never what. So two entries about
the same number cannot be told. Each look-up now also keeps a **fingerprint** of the identifier: a code made with a key only the server has
(HMAC-SHA-256), from which the number cannot be read back. It begins the day this is built.

**Shown.** Monitoring, *Look-ups*, for whoever may read the audit log:

- *Worth asking about*, with an explanation somebody writes after asking:

| Line | When |
|---|---|
| Far more than usual | At least 50 look-ups in a day, and at least three times the person's own middle day |
| Odd hours | At least 5 between 22:00 and 06:00 in Tehran, by somebody who does fewer than one in twenty then |
| The same identifier | At least 4 people within 7 days |
| Their own number, or a colleague's | The number on an account of this product |

- *Who looked up this identifier?* For a complaint. The question is itself in the audit log.
- *Look-ups by person*: how many, the usual day, the busiest, the share at odd hours, files taken out.

**Lost.** A colleague's work is looked at. The page calls a line a reason to ask, not a finding, and everybody can read in Help what is counted.

### NF-26 Access review

*Settings, Access review*: on 1 June and 1 December every account is listed with its roles, last sign-in, the permissions it did not use since
the review before, and those that are sensitive. Whoever manages users keeps or changes each; nobody decides about themselves. Nothing is
taken away by itself, and a late review is repeated in the bell. *Not used* can be said only where use leaves an entry; for permissions that
only open a page the review says it cannot tell.

**Starting sets.** A new role starts empty, from one of seven sets (customer care, fraud and security, network planning, marketing, data
operations, management, audit) or as a copy of a role. It only ticks the boxes.

### IM-23 Who calls what

*Settings, API clients*: each system's calls of 30 days, how many were refused, and its last call; opened, what it asked for and why it was
refused. Read from the audit log, which has it already.

## Imports

### IM-22 What a new GSMA version will do to the figures

Beside a version that is ready, *What it moves*: how many active bindings get another model, maker, type or ability, the shares of the
network that move by a hundredth of a point or more, the largest changes, and how long the rebuild took the last time. From one version of the
autumn to the next: 273,125 of 273,889 TACs the same, 605 new of which 9 were ever seen here, 128 renamed, 30 with another maker; read in 0.35 s.
Most versions move almost nothing, and that is worth knowing before three hours of planning.

## Everywhere

### NF-19 Search from anywhere

Ctrl+K, or *Search* at the top of the sidebar: pages and their tabs, dashboards and templates, device models, help. Only what the person may
open. **An identifier is not looked up there**: the box offers to look it up in Explorer, where the permission is checked and the audit
entry is written. It never goes into an address. Over an open dialog the keys do nothing, so nothing typed is lost.

### IM-24 What's new

A page in Help, written for the people who use the product: two lines a novelty and a link to it, in both languages, newest first. A novelty on a
page somebody may not open is not shown to them. A dot on *Help* until the page is opened. A release adds its lines here as it adds them
to the changelog; a test holds both languages to the same shape.

## Corrected on the way

Small faults of today that stand on the pages above, so they are corrected in the same change:

- Data freshness on the dashboard, and the sentence on Bands and 5G about bands the parser could not read: stray gaps around a link. A link
  button inside a sentence has no padding of its own.
- An upright bar chart cut the figure over its highest bar (the backlog's row on it goes).
- The unit in a risk list's *More than* field was cut ("SIMs (IM…"). A field gives a long unit more room. The heading above
  the list had a double gap before its last day, and so had *Editing* before a saved query's name in the Explorer: a sentence with a date or a
  name in it stood in a flex box. `flexSentences.spec.ts` now finds such a sentence.
- Data-quality signals on a dashboard: "1,575,693" broke over two lines on a card of half the width. Figures and their headings do not break.
- API clients: the day a secret was set stood in the first column of a narrow table and broke five times. It moves into the opened row.
- Audit log: the names under *Who* started 9 px to the right of their heading.
- Full screen on a dashboard, which the wall uses: a black strip of 10 px stood beside the view, the room the page behind keeps for its scroll
  bar. In full screen it keeps none. (That full screen had no ground and could not be scrolled was corrected in the product itself, with
  pull request 152.)
- Persian, risk lists, Devices and Recent imports: a model's name stood at the far end of its column, away from the heading. A name that is a
  block of its own direction is as wide as its words (`w-fit`), so it starts where the column starts.
- Persian, Network planning, eSIM: "eSIM-capable handset on a physical SIM" was in English inside a Persian sentence.

## What cannot be built now

| Item | Waits for |
|---|---|
| NF-18 Questions in plain words | A language model inside the network, and a machine for it |
| NF-21 A new full dump | The operator. Off by the owner's word, 2026-12-22 |
| NF-23 SIM catalogue | One file from Ganjineh or the card team: a range of IMSIs, the card's type, supplier and batch |
| NF-27 A training copy | A place to run it. This prototype, which is the interface on made-up data without a server, would do most of it |
| E-mail for alerts and reports | The mail relay |

## What it needs underneath

Every new table starts small, and nothing reads the largest tables again but NF-03.

| Kept in | What |
|---|---|
| PostgreSQL | Cases, their subjects, entries and frozen evidence; watches; tags and the TACs that have them; segments; vendor names waiting; our bands; saved versions of a dashboard; the official mark; grants on a saved query; alerts on a figure; campaigns with their looks, the held-back numbers for 120 days, the do-not-contact list; extracts and monthly reports as issued; findings of NF-25 with their explanations; access reviews and their decisions |
| Audit log | A fingerprint column, sealed with the entry like the rest (ADR-028) |
| ClickHouse | The length of each risk rule at each limit, a row a run (IM-18); each quality category, a row a run (IM-21); the machine series and their SIMs now in phones, a planning stage (NF-03); the facts of *What changed*, a row a file (NF-16) |

What happens after a daily file grows by: the watches, the alerts, *What changed*, the campaigns due that day, and on the last file of a month the
report. Each has its own place in the queue, gives way to people as the others do, and a failure of one stops none of the rest.

## What the server answers

New or wider answers; their exact shapes are the types in `frontend/src/api/`, which the prototype and the page already use. An identifier is
always in a request's body, never in an address.

```
Cases (NF-02, IM-20, NF-22)
POST   /api/v1/cases/list                      { show: open | mine | unassigned | all, kind, status, search, page, pageSize }
                                               -> { rows, total, counts: { open, mine, unassigned, watched } }
GET    /api/v1/cases/{id}                      + evidence (frozen), log, related, can: { work, propose, confirm }
GET    /api/v1/cases/{id}/examples             { total, file, rows }
GET    /api/v1/cases/people                    those who may be given one
POST   /api/v1/cases                           { origin, subjects, title, note, assigneeId }
POST   /api/v1/cases/{id}/notes | assign | status
POST   /api/v1/cases/marks                     { subjects } -> which of them have a case or a watch
GET    /api/v1/watches                         { watches, most, mostDays }      POST { subject, reason, days }      DELETE /{id}

Risk (NF-03, NF-04, IM-18)
GET    /api/v1/risk/imei-classes?limit=        { asOf, limit, configured, most, classes, limits, notHandsets }
POST   /api/v1/risk/imei-classes/list          { class, limit, page, pageSize }        409 with its count when a limit matches too many
GET    /api/v1/risk/runs?rule=&threshold=      { runs: [{ asOf, listed }] }
GET    /api/v1/risk/overview                   rules + runs, cases
POST   /api/v1/risk/list                       + withoutCase        an entity + imeiClass
GET    /api/v1/planning/machine-sims           { minimumDays, seriesShare, series, sims, moved, months, kinds, moves }
POST   /api/v1/planning/machine-sims/list

Data quality (IM-20, IM-21)
GET    /api/v1/quality/days, /quality/signals  days and checks + case; categories + trend, and the category leftover

Devices (IM-04, IM-06, IM-07, NF-09, NF-10)
POST   /api/v1/devices/search                  + lte, fiveG, esim, satellite: yes | no | unknown, simSlots, allocatedFrom, allocatedTo, tag, segment
GET    /api/v1/devices/{tac}                   + tags          GET /{tac}/moves    { built, since, from, to }
GET    /api/v1/catalogue/tags                  POST, PUT /{id}, DELETE /{id}      POST /{id}/models { tacs, source, replace }      DELETE /{id}/models/{tac}
GET    /api/v1/catalogue/segments              POST, PUT /{id}, DELETE /{id}      GET /compare?first=&second=
GET    /api/v1/catalogue/vendors               PUT { maker, vendor }

Explorer (IM-09 to IM-12, NF-05, NF-28)
POST   /api/v1/lookup/list                     { identifiers }  -> one row each, those not found too
POST   /api/v1/lookup/compare                  { first, second } -> both sides, what they share, pair
POST   /api/v1/relationships/picture           { identifier, steps } -> { nodes, links, folded, most }
GET    /api/v1/explorer/saved                  + sharedBy, sharedWith       .../{id}/grants as for a dashboard
       query fields                            + lte, fiveG, esim, simSlots, tag, segment, planningClass, firstSeen
GET    /api/v1/extracts      GET /{id}         POST { kind, value, purpose, reference, askedBy }

Dashboards and reports (IM-02, IM-03, NF-14, NF-15, NF-16)
       widget types                            + tools.text, change.whatChanged;   metric.kpi and population.trend + goal
       a dashboard's and a card's filters      + segment
GET    /api/v1/dashboards/{id}/versions        GET /{revision}      POST /{revision}/restore { expectedRevision }
PUT    /api/v1/dashboards/{id}/official        DELETE
GET    /api/v1/dashboard/what-changed?period=  { from, to, facts: [{ kind, ... }] }
GET    /api/v1/alerts                          { alerts, most }     POST, PUT /{id}, DELETE /{id}
GET    /api/v1/reports       GET /{month}      POST /{month}/export

Planning and campaigns (NF-10, NF-11, NF-12, IM-14, IM-15)
       every view's filter                     + segment
GET    /api/v1/planning/esim                   + certain: { sims, models } | null
PUT    /api/v1/planning/our-bands              { lte, nr }
       lists of numbers and campaign requests  + view age | iot, segment, holdBack
GET    /api/v1/campaigns     GET /{id}         { subject, contacted, heldBack, leftOut, least, looks: [{ days, day, results }] }
GET    /api/v1/campaigns/do-not-contact        POST { numbers, why }     POST /check | /remove { number }

Audit and administration (NF-25, NF-26, IM-23)
GET    /api/v1/audit/reading?days=             { from, to, since, findings, readers }     POST /findings/{id}/explain { text }
POST   /api/v1/audit/reading/who               { kind, value } -> { since, total, entries }
GET    /api/v1/access-review                   { current, next, past }     POST /keep | /undo { user }     POST /{id}/close
GET    /api/v1/integration/clients/use?days=30 [{ id, calls, refused, lastCallAt, trend, questions, reasons }]

Imports (IM-22)
GET    /api/v1/tac-versions/{id}/effect        { bindings, moved, kinds, figures, models, rebuild }

Notifications                                  + figureReached, reportReady, caseGiven, caseSecond, watchChanged, reviewDue
Files of identifiers (NF-24)                   + source case | machineSims | imeiClass | list
```
