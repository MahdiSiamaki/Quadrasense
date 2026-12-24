# The first and second groups of the feature study, as one feature

The owner chose fifteen items of `../research/2026-12-feature-study.md` on 2026-12-22 and asked for one complete prototype, one
approval, one build and one merge. This is the one document they are built from. What each item is for, and the figures behind it, are in
the study; what is decided here is how each one looks, behaves and is served.

State: **approved by the owner on 2026-12-23**, all of it, with the five decisions named in `proposals.md`. The prototype is the product
itself with these changes in it, on made-up data: `prototypes/app/` (how to run it: `prototypes/README.md`).

## Rules for all of them

- Every new word is in both languages. Every new view has its loading, empty, refused and error state.
- A new fact goes where the reader already looks. Only the notification centre is a new part of the interface.
- The server decides; the page shows. A level, a certainty, a hold or an allowance is never worked out in the browser.
- The server sends facts (a code and its figures), and the page writes the sentence in the reader's language.
- Aggregates stay free to export. Only files that name numbers, SIMs or handsets fall under NF-24.
- Until a server answers a new field, the page shows what it shows today: a run counted the old way says so, and no figure is guessed.

## 1. IM-13 One phone, two IMEIs

**Shown.** Explorer, Relationships, card *Same physical handset*: each pair says how it is known, and whether it is *Known* or *Likely*.

| Rule | Level | Words |
|---|---|---|
| `nextSerial` | Known | The model gives its second IMEI the next serial number. Seen on {n} phones of this model. |
| `twinTac` | Known | The model's other TAC, with the same serial number. Seen on {n} phones of this model. |
| `twinStep` | Known | The model's other TAC, with the serial number {step} apart. Seen on {n} phones of this model. |
| `step` | Known | The model's second serial number is always {step} further on. Seen on {n} phones of this model. |
| `general` | Likely | A pattern common to other models. Nothing is learned for this model yet. |
| `iphone` | Likely | Two IMEIs of one iPhone model on one number. That is one phone in about 95 of 100 cases. |

No pair is offered for a model GSMA gives one IMEI. The long note about two makers' schemes goes; a link to the Help article *Two IMEIs, one
phone* replaces it. Lifecycle counts one phone's two IMEIs as one, and says for an older delivery that it did not yet.

**Lost.** Lifecycle's figures change once, by about a fifth fewer changes. A list of iPhone pairs is marked *Likely*, never as a fact.

## 2. IM-16 The cap goes on the entry, not on the list

An entry with none of its evidence set aside is a *Risk signal*. An entry with any of its evidence set aside stays an *Anomaly* and says how much was
set aside. A standing test compares each list with its length in the clean reference month; a list more than a fifth longer is held as a
whole again, without anyone deciding it. RepeatedSimChange7 is held today (102 entries against 49).

**Shown.** Overview card: the count, then how many are risk signals and how many anomalies. A held list says *Held as a whole* and why.
List: one choice, *Show* - both levels, risk signals, anomalies, or data quality - in place of the switch between risk and data quality.
An entry on a list has the level that list's rule gives it; an entity's own page, the highest of all its rules.
Rules tab: each rule's length against its reference.

**Lost.** The simple sentence "no list is above Anomaly until corrected files arrive". About 2,000 entries become risk signals where there
were none, so somebody has to look at them.

## 3. IM-17 New since the last run

A mark *New* beside the level, a box *New entries only*, and the number on the overview card, above each list and on the dashboard's card. An
entry is new when it is on the list at this threshold now and was not in the last run of an earlier day. (Written here first as "the run
before". A run is built again for the same day, and told from that one nothing would be new: ADR-014.)

## 4. IM-05 Models held by a handful of SIMs

A model with more than 20 handsets for each SIM that held them is a few devices changing their IMEI, not a population. New models leaves
it out, says how many it left out, and lists only those when asked. The dashboard card leaves them out and says how many.

**Lost.** The largest "arrival" of the year disappears from the top of the list.

## 5. IM-19 Three more measures of the file

Rows in the file, SIM changes and handset changes, each against the middle value of the 28 files before it. A day further out than eight
times the usual spread, in either direction, is flagged like any other and joins *Day by day*, the charts' marks and the notifications.

**Shown.** Data quality, a card *Each file against the files before it*: one chart, a choice of the three measures, the usual range as a band.

## 6. NF-20 A gate before a file enters

A daily file is held, before a row is written, when it has under half the usual rows, or when its share of additions, of rows without a
handset or of malformed IMEIs is far outside the last 28 files. It waits as *Held*; later days wait behind it.

**Shown.** Import Center: a notice names the file and what is unusual. The import's page: the comparison, and two actions, each with a
reason that is recorded. *Import it anyway* puts it back in the queue; *Refuse the file* ends it, and the day stays missing until a good
file comes. Both need the permission that repeats an import (`import.reprocess`).

**Lost.** A person has to decide about once a year, on the evidence of 240 files; until they do, newer days wait.

## 7. NF-13 Notification centre

A bell in the header of every page with the number unread; a panel with the last 30 days; one press opens the page a notification is
about and marks it read. Settings, Notifications: each person chooses what they are told, from what their permissions let them see.

| Kind | Told to | When |
|---|---|---|
| `feedLate` | `import.view` | The newest day is more than 45 days old, the header's own limit; again each week it lasts |
| `feedMissing` | `import.view` | A day is missing between delivered days |
| `importFailed` | `import.view` | An import fails or is quarantined |
| `importHeld` | `import.view` | The gate holds a file |
| `dayFlagged` | `import.view` | A day is flagged by any check |
| `riskReady` | `risk.view` | A risk run is published, with how many entries are new |
| `planningReady` | `planning.view` | A planning run is published |
| `exportWaiting` | `campaign.approve` | Someone else's request waits for a decision |
| `exportDecided` | the requester | Their request is decided |
| `backupOverdue` | `audit.view` | No good backup within the limit, or one failed |

Inside the product only. E-mail joins when the mail relay exists. The security notices to administrators (ADR-029) stay as they are.

## 8. NF-01 Swap check, and 9. IM-08 Current handset

No new page: Explorer's Simple mode already takes one number. Its Details open with two cards.

- **Current handset.** The model, its IMEIs (both, when it is one phone), since when, and how sure: *Certain* (the only handset active),
  *Likely* (clearly the newest of several, and there for a week), *Not clear* (none is clearly the one in use; none is named).
- **Swap check.** The last SIM change, the last handset change, how long this SIM and handset have been together, and whether the number
  may have changed hands (30 days or more with no SIM before the present one). A change in the last 7 days is marked. Where no current
  handset can be named, the two answers about a handset are *The data cannot say*.

Exact to the day, never to the hour, and always "as of" the newest day in the data. A SIM (IMSI) gets the same two cards. The answers ride
on the lookup that is already made and audited. Other systems do not get it yet: that needs the owner to name a caller.

**How it is worked out.** The newest sighting decides, not "active": every add is one, also of a binding the feed never removed. One of
several handsets is *Likely* when it was seen at least 14 days after every other and has been there for 7 days: of the handsets that had
come beside another one within the week, two in three were gone three weeks later. **A handset tried for less than 7 days is not a
change**, Planning's own rule (`docs/architecture/19-network-planning.md`): of 46,659 handsets that turned up beside another one on a
number, 73% were gone after a day and 88% within six. A SIM is stricter: another SIM in the place of this one is a change even for a day,
and only one that appeared beside it for less than 7 days is none. A SIM or handset that came beside another one in the last 7 days and is
still there is marked, though it is too early to name it. A removal and return with nobody in between is no change. Where the feed never
removed an earlier SIM, the number's owner is *The data cannot say*. A number first seen on a known day says so instead of *No change seen*.

Measured on 100 stretches drawn at random from the laptop's data (31 October 2026): of 12,418 numbers with a handset, 93.4% have it named.
Judged on four earlier days against the three weeks after each, a handset called *Likely* was still there in 89.4% of the cases and one
called *Certain* in 90.0%. A change of handset since January is shown for 31% of them; before the rule on tried handsets it was 57%, in an
earlier sample of 14,114 numbers.

## 10. NF-06 The second SIM

Planning, a tab *Second SIM*: numbers whose phone has two IMEIs, by whether our SIMs are in one slot or in both, with the page's own
breakdown (vendor, model, TAC, device type, and the model's year), trend, list of numbers and controlled list. What cannot be said is a
class of its own: phones whose second IMEI is not known. A number with several phones counts once, in this order: both slots, one slot,
second IMEI not known, one IMEI.

**Honest limit, on the page.** One slot in use means the other is empty or holds another operator's SIM. The data cannot say which.

## 11. NF-07 Physical phones

A key figure *Physical phones* beside *Handsets*, marked estimated, that counts a phone's two IMEIs once where the pair is known. On the
default dashboard and in the managers' template, and a card anyone can add.

## 12. NF-08 Which brands keep their customers

Planning, Lifecycle, a card: for each brand, the customers who changed handset, how many stayed with it, whom it gained from and lost to,
and the net. A month can be chosen. A change to the same model again is left out. A row opens to the brands on the other side and the
months.

## 13. IM-01 Planning on a dashboard

The catalogue group *Network Planning* gains four cards: *Readiness* (2G/3G sunset, eSIM or second SIM; as shares, a trend or a table), *IoT
fleet*, *Handset changes* and *Brand retention*. They read the page's own runs, never the stored daily history whose definition changed. A
template *Management* puts them with the key figures on one page.

## 14. NF-17 Notes on the time axis

A person marks a day with a few words ("Nowruz campaign began"); the product marks the day a GSMA version came into use and the day a
figure began to be counted another way. A mark is a thin line with a flag on every chart by day, and its words are in the tooltip. *Notes*
in a chart's menu lists them, adds one and removes one's own. Writing needs a new permission, `note.write`, for Analyst and Administrator;
everybody who sees a chart sees its notes.

## 15. NF-24 One rule for taking identifiers out

Every file that names numbers, SIMs or handsets - from Explorer, a risk list or Planning - asks for a reason first and says how much of
the day's allowance is left. Within the allowance it downloads at once. Over it, a second person decides, as for a campaign list. Campaign
lists keep their stricter rule: always a second person. A list whose identifiers are masked names nobody and is exported as before.

The allowance proposed is 10,000 rows for each person each day, from midnight in Tehran: what one Explorer export can hold today, so ordinary
work does not change. An approved file is made when it is downloaded, and never holds more rows than were approved.

Settings, *Campaign lists* becomes *Identifier exports* and lists every one of them: what, how many, why, who, decided by whom, downloaded
how often.

## What the server answers

New or wider answers. Everything else stays as it is.

```
GET  /api/v1/notifications                     { items: [{ id, kind, raisedAt, read, facts: { day, n, file, person, checks, decision }, to }], unread }
POST /api/v1/notifications/read                { ids | null }            null marks all
GET  /api/v1/notifications/choices             { kinds: [{ kind, on }] } only the kinds this person may be told
PUT  /api/v1/notifications/choices             { off: [kind] }

GET  /api/v1/imports/held                      [{ jobId, sourceCode, originalFileName, businessDate, heldAt, waitingBehind, measures }]
GET  /api/v1/imports/{id}                      + hold: { heldAt, files, waitingBehind, measures, decision, decidedBy, decidedAt, reason }
     measures                                  [{ measure: rows | addedShare | noHandsetShare | malformedShare, value, usual, low, high, out }]
POST /api/v1/imports/{id}/release | /refuse    { reason }

GET  /api/v1/quality/file-measures             { files, measures: [{ measure, days: [{ date, value, usual, low, high, flagged }] }] }
GET  /api/v1/quality/days                      days + unusual: [{ measure: rows | simChanges | handsetChanges, value, usual }]

GET  /api/v1/risk/overview                     + comparedWith; rules + signals, anomalies, newEntries, reference; `capped` = held as a whole
POST /api/v1/risk/list                         + level, newOnly;  result + comparedWith, newEntries; rows + isNew
     reason                                    + setAside, additions
GET  /api/v1/devices/new-models                + fewSims (only those);  result + fewSimsLeftOut

POST /api/v1/lookup/msisdn                     + current: { asOf, handset, swap }
POST /api/v1/lookup/imsi/search                + current, for one complete IMSI
     handset                                   { certainty: certain | likely | unclear | none, imeis, marketingName, brand, deviceType, since, active }
     swap                                      { simChanged, simSince, handsetChanged, previousHandset, togetherSince, ownerChange: none | possible | unknown,
                                                 daysWithoutSim, recent, recentDays }
POST /api/v1/relationships/explore             paired + rule, phonesLearned, step

GET  /api/v1/planning/slots                    built, classes, trend, phones: { handsets, phones } | null, noData
GET  /api/v1/planning/brands?month=            built, months, month, changes, sameModel,
                                               rows: [{ brand, left, stayed, gained, lost, net, from, to, months }]   month=latest: the newest
GET  /api/v1/planning/lifecycle                + pairedModels: null for a run that did not pair
     breakdown, numbers                        + view "slots", + by "year" for it
     dashboard key figures                     + physicalPhones, imeisPerPhone: null until a run has counted them

GET  /api/v1/notes                             [{ id, day, kind: person | gsmaVersion | countingMethod, text, facts, author, mine }]
POST /api/v1/notes { day, text }   DELETE /api/v1/notes/{id}

GET  /api/v1/identifier-exports                { requests, allowance: { rows, taken }, campaignThreshold, validHours }
     request                                   { id, subject, identifiers, rowCount, purpose, requestedBy, requestedAt, needsApproval, status, decidedBy,
                                                 decidedAt, decisionNote, expiresAt, downloads, canDownload, canDecide }
POST /api/v1/identifier-exports                { source: explorer, query | source: risk, list | source: campaign, view, class, ..., purpose }
POST /api/v1/identifier-exports/{id}/approve | reject { note } | withdraw | download
```
