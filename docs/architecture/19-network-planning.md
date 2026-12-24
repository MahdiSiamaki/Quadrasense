# Network and product planning - what the device catalogue can say, and what it cannot

**Status:** Being built, in pieces, from 2026-10-27. This document grows with each piece; a section
says plainly when its piece is not built yet.
**Read with:** `docs/research/2026-10-feature-research.md` (where N1-N7 were proposed, and the product
owner's answers), `03-data-model.md` (the binding, and why a number is not a subscriber),
`14-relationship-explorer.md` (the dual-SIM pair rule), `15-feed-quality.md` and
`docs/discovery/05-shifted-imei-verification.md` (the feed defects every count here must set apart).

---

## What is being built

Six views for network and product planning, asked for on 2026-10-27:

| | View | Built |
|---|---|---|
| N1 | 2G/3G sunset readiness: numbers every one of whose active handsets lacks LTE | 2026-10-27, section 3 |
| N2 | 5G and band readiness against the operator's own bands | 2026-10-27, section 5 - the operator's band list is not configured yet |
| N3 | eSIM readiness | 2026-10-27, section 3 |
| N4 | Handset lifecycle: device age, model age, upgrade cohorts, model-to-model moves | 2026-10-27, section 6 |
| N5 | IoT / M2M fleet | 2026-10-27, section 3 |
| N6 | Satellite (NTN) devices | 2026-10-27, section 5 |
| NF-08 | Which brands keep their customers | 2026-12-23, section 7 |
| NF-06 | The second SIM: whether the phone's other slot is ours too | 2026-12-23, section 8 |
| NF-07 | Physical phones | 2026-12-23, section 9 |

Every one of them is a statement about **device models** joined to the population that holds them.
So the first piece is the device model's side: what its GSMA record says about its radios, read once
and correctly.

The product owner's decisions of 2026-10-27, which every piece follows:

- Lists of numbers for a campaign leave the system only through a **controlled export** - its own
  permission, a recorded reason, and a second person's approval above a size threshold - built before
  any list export.
- Trends that need the state of every number per delivery start with the first planning run; trends
  that the per-model marts can answer are recomputed for the deliveries those marts hold.
- A device whose only LTE is **LTE-M or NB-IoT** survives a 2G/3G shutdown and is reported on its own
  row, not in the sunset group.
- **"Not stated" is never "no"**, in the new views and in the existing dashboard alike (below).

## 1. The radio profile (built 2026-10-27)

`sqm.tac_radio` (analytics migration 029): one row per TAC per GSMA version, parsed by
`Sqm.Domain.Devices.RadioProfileParser` when a TAC file is loaded, and - if the active version predates
the parser, or the parser has changed (`RadioProfileParser.Version`) - before the next dashboard
rebuild. `sqm.tac_radio_active` is the active version's profiles, as `sqm.tac` is its records.
`Sqm.Ingestion --parse-tac-radio [--version N]` parses one by hand.

### The field has a grammar

`bandDetails` is not free text. Measured on the 2026-10 catalogue (271,830 TACs), it is sections
separated by `" | "`, each a label, a colon and a comma-separated list:

| Section | TACs | What it holds |
|---|---:|---|
| `Radio Interface` | 271,824 | `NONE`, `GPRS`, `EDGE`, `CDMA`, `3GPP2`, `SATELLITE` |
| `2G/3G` | 259,842 | `GSM 900`, `GSM850 (GSM800)`, `WCDMA FDD Band 1`, `TD-SCDMA`, `CDMA2000` |
| `4G` | 130,340 | `LTE FDD BAND 3`, `LTE TDD BAND 40` |
| `4G Cat`, `4G CA …`, `4G IB CA …`, `4G DC …` | up to 85,015 | LTE categories and carrier-aggregation combinations |
| `5G NR` | 37,163 | `n78` |
| `5G NA Options` | 36,286 | 3GPP architecture options: `5G-2Series`, `5G-3Series`, `5G-5Series`, `5G-7Series` |
| `5G DC BC EN-DC …`, `5G NR CA …` | up to 28,707 | NR band combinations; EN-DC and NE-DC are non-standalone |
| `LPWAN` | 4,316 | `Cat-NB1`, `Cat-M1`, `Cat-NB-LTEFDD LTE FDD BAND 20`, `EC-GSM-IoT` |
| `5G REDCAP` | 366 | NR RedCap bands |
| `SATELLITE` | 1,294 | `L-Band (1-2 GHz)`, `S-band (2-4 GHz)` |
| `NTN` | 963 | `E-UTRA B255`, `NR FR1 n256` |

The parser reads the grammar rather than searching the text, and keeps any token no rule recognises
in `unparsed` with its section - an ambiguity is counted, never turned into a band or dropped.

### What each answer means

| Column | Meaning | Not stated when |
|---|---|---|
| `sunset` | What survives a 2G/3G shutdown: **LTE** (a `4G` band or category, or NR), **LTE-M / NB-IoT only**, **2G/3G only** (GSM, WCDMA, TD-SCDMA, CDMA, EC-GSM-IoT) | the record lists no radio at all (13 TACs) |
| `lte` | Any LTE, LTE-M and NB-IoT included | the same |
| `five_g` | An NR band (RedCap included) | the same |
| `sa` | Standalone 5G, only as the record states it: `5G-2Series` | always, unless stated |
| `nsa` | Non-standalone 5G as stated: option 3, 4 or 7, or an EN-DC / NE-DC band combination | always, unless stated |
| `lte_bands`, `nr_bands`, `lte_m_bands`, `nb_iot_bands`, `umts_bands`, `gsm_bands` | Band numbers, normalised (`B3` is 3, `n78` is 78; GSM in MHz) | - |
| `esim` | An eUICC: either eUICC count is one or more | either count is `00` or blank and neither is positive |
| `ntn` | 3GPP NTN, from `ntnConnectivity`; `ntn_mode` NTN only or NTN and TN, `ntn_orbits` GSO / NGSO | "Not Known" - 88.8% of TACs |
| `satellite_listed` | A satellite radio in the band list - not the same claim as 3GPP NTN, and kept apart | - |
| `ims_emergency` | Emergency calls over IMS. **Not VoLTE** | "Not Known" |
| `allocation_date` | When the GSMA allocated the TAC - not a release or manufacture date | unparseable |
| `device_class` | The dashboard's device-mix class, now in one place | - |

Two facts behind those rules:

- **`00` is "not stated".** The GSMA count fields (eUICC, SIM slots, IMEI count) carry `00` where a
  record predates the field: 99,298 TACs have it in all four at once; up to 2018 nearly every
  allocation does (12,590 of 13,053 in 2015), from 2019 almost none (52 of 11,158 in 2026).
- **SA and NSA come from the record, and from two places in it.** Galaxy A54 (35004012) lists only
  `5G-5Series` as its architecture option - LTE on the 5G core - and dozens of EN-DC combinations,
  which are non-standalone by definition. Reading the options alone would call it "no NSA".

### What the catalogue does not carry

- **VoLTE.** Two records of 271,830 mention it. The IMS columns describe emergency calling. N1 shows
  VoLTE as "no data", not as a number.
- **Whether a SIM is physical or an eSIM.** Nothing in the feed says, so N3's "eSIM-capable handset on
  a physical SIM" is "no data".
- **Trackers.** No device type is a tracker; module, modem, IoT device and vehicle types are.

## 2. The existing dashboard, corrected (2026-10-27)

`sqm.tac_capability` - what the dashboard's capability widget and the device page read - is now built
from the radio profiles, and its flags are 1 / 0 / 2 like `ims_emergency` has always been. The
capability mart counts a 2 as **unknown**, beside the unknown and unregistered devices it already
counted there.

Two figures change, by the owner's decision:

- **eSIM unsupported** shrinks and **unknown** grows by the bindings whose record says `00`.
- **5G supported** loses the records that list an architecture option and no NR band - about a
  thousand TACs, feature phones among them.

The device-class mapping, written out three times in `refresh_marts.sql`, is now
`RadioProfileParser.DeviceClassOf`, stored with each profile; its output is unchanged.

**Proved by failing first:** reading `00` as zero, and a `5G NA Options` section as NR, each failed
the parser's tests (4 failures); the refresh's own capability statements, run against a scratch store
with the previous SQL in place, read the feature phone's option as 5G (6 supported where 3 are) and
failed `TacRadioStoreTests`.

## 3. The planning snapshot (built 2026-10-27)

"Numbers every one of whose active handsets lacks LTE" is a question about each number's whole set of
handsets. No per-model mart can answer it: a number holding a feature phone and a smartphone is in
both models' figures, and is not exposed. So it needs every active binding grouped by number -
`binding_current FINAL`, about 120 million bindings - which the API cannot read per request (the
same read took 100 s and more on 2026-10-19, ADR-017).

The import worker builds it instead, the way it builds the risk snapshot, and beside it when
ClickHouse reports the room (ADR-021): `PlanningSnapshot`, one chunk of the number range at a time
between jobs, never beside an SQM import, published only when every
chunk is in, no number appears twice and nothing it read has changed (analytics migration 030;
ADR-019). `Sqm.Ingestion --refresh-planning [--force]` builds one to the end from the shell.

**A chunk that came out doubled is built again, not the run.** ClickHouse keeps an INSERT running after
its client has gone, so a worker stopped mid-chunk, and every push of `main` stops it, leaves an orphan
beside the chunk the next worker rebuilds. The risk snapshot is built the same way and lost a whole run
to this on 2026-11-05: nine duplicate keys, found at publication, after 384 steps. Before publishing,
each run now takes any chunk holding a key twice off its ledger and builds it again, once; a chunk that
doubles a second time is a fault, and publication refuses it as before.

### One delivery's state

A run describes the delivery whose state current state holds - the latest by date - and is abandoned
if another delivery is folded before it is published, for the reason `refresh_marts.sql` gives: the
state of an earlier delivery cannot be recovered afterwards. So **per-number trends begin with the
first run** (the product owner's decision); each published run leaves its finished figures in
`planning_summary`, kept when its rows are dropped. The two newest runs keep their per-number rows.

A delivery gets another run when the GSMA catalogue, its data or a rule changes. **The Delivery list offers the newest
published run of each delivery**, the one with the highest `run_id`. The two per-number trends take the newest published
run of each delivery **for each counting method**. Until 2026-12-14 the trend added the runs of a delivery up: on the laptop 31 October, with four runs, read as
259,531,718 numbers ready for LTE or 5G instead of 64,882,939. The API still answers with every published run, because an
open page and a campaign request name one by its id. Somebody who is reading a run when a newer one of the same delivery is
published keeps it, and the list names it by when it was published, until they choose again.

**A point keeps the rules of its own run.** An earlier delivery cannot be counted again, so a change of rule is a step in the
trend. Since ADR-020 a row with no handset decides nothing about a number (below), and on the laptop the runs published since
2026-11-06 follow it. 31 October was counted before and after it: 55,259,286 and then 59,370,635 numbers with no eSIM-capable
handset. Every earlier delivery was counted by the older rule only, so 4.1 million of the rise the eSIM chart shows there is
the rule, not the estate. The sunset classes move by less than 0.1 million: 73,998 more numbers are exposed, and 66,216 of them were in no
class before. These differences compare the runs on either side of the change. A later catalogue refresh may move a
figure again.

Migration 037 adds `planning_run.method`. The planning time in `run_id` supplies the default for existing rows, 1 before
ADR-020 and 2 since. A new run records `PlanningOptions.CountingMethod` and keeps it through every state change.
Adding a measure can raise `DefinitionVersion` alone. A change that moves numbers between classes raises both versions
so the fingerprint causes the worker to plan the newest delivery again. The latest delivery can then show both counts.
Definition 4 (2026-12-23) learns the pairs of IMEIs, joins them in Lifecycle and counts second SIMs and phones. It moves no
number between classes, so the method is still 2.

On eSIM and 2G/3G sunset a dashed line marks the first delivery of each new method. The note compares the two counts
of the same delivery at the newest change and names the class with the largest increase. Without a common delivery
it gives no size. Selecting a run counted by an older method shows when the next one took effect. Filtering hides the
per-number trend as before, so this warning uses the published runs in planning status.

Trends that the per-model mart can answer are drawn beside them for every delivery it holds
(`agg_device_model`, 67 deliveries on the laptop): bindings per model class under **today's**
catalogue - bindings only, because distinct counts do not add up across models.

### The units, the denominator, and what "active" means

| Unit | Is | Counted |
|---|---|---|
| Number | an MSISDN with at least one active binding | exactly, in the summary; merged estimates when a view is narrowed |
| Binding | one number, one SIM, one handset together | exactly |
| Handset | an IMEI - a dual-SIM phone has two | estimated (uniq, ~0.5%) |

**Active** means the operator's last event for the binding, up to the delivery, was an add - the fold
of `binding_current`. What a remove means to the operator is still an open question
(`docs/discovery/02-open-questions.md`).

**Every share is of the numbers with an active binding at the delivery.** A view narrowed to a
vendor, model or device type counts the numbers holding such a handset - whose class is still decided
by all their handsets - from the per-model uniq() states, and says so.

### How a number is classed

| Sunset class | When |
|---|---|
| Ready: LTE or 5G | one handset has LTE or NR |
| Ready: LTE-M / NB-IoT only | none has, one has LTE-M or NB-IoT (the owner's decision: ready, reported apart) |
| Exposed: 2G/3G only | every handset is known and lists only 2G/3G |
| Not assessable | no LTE known, and at least one handset that cannot be assessed |

A number is not assessable for the first reason that applies: a **TAC the catalogue lacks**, or a model
whose record **lists no band**.

**A row with no handset is not a handset** (ADR-020): a shifted IMEI (the feed defect of 2026-09-15,
`docs/discovery/05-…`, usually another subscriber's handset), `000000`, anything not 14 digits, a zero
TAC, or a reporting body GSMA never had. Such a row decides nothing beside a real handset, and a number
with nothing else has no handset to plan for: it is stored with reason 1 or 2, and is in no class, total,
list or trend.

> **SUPERSEDED (2026-11-05).** This used to list the shifted IMEI and the unknown device as reasons for
> "not assessable", first in order, so a 2G phone beside a leftover `000000` was not exposed: 55,426
> numbers at delivery 247. A run built before this change still has them there, and they are simply out
> of it until the next run gives them their real class.

**Dual-SIM pairs** settle one case and only one. An IMEI that cannot be assessed, whose partner at one of the two oldest positions (the
same TAC and a serial one apart, or a TAC a hundred apart and the same serial) is active on the same number with a known profile, is the same
handset's other radio, and takes its partner's profile. Without this a number holding both radios of a model the catalogue has under one of
its TACs only would be not assessable. The rules each run learns (ADR-037) are not asked here. Pairs never merge handsets in a count of
handsets; the phones they are have a figure of their own (section 9).

eSIM is classed the same way: an eSIM-capable handset; none, every one known; or not stated.

### What each view shows

- **2G/3G sunset (N1):** the four classes and the reasons; inside the exposed class, the numbers whose
  every handset is GSM-only (stranded by a 2G switch-off too) and those holding an IoT device; the
  handsets resolved through their pair; who holds which model, by vendor, model, device type or TAC;
  the numbers themselves, a page at a time. **VoLTE: no data** - the catalogue has no such field.
- **eSIM (N3):** the three classes, the models, the trend. **Physical SIM versus eSIM: no data** - the
  feed does not say which a SIM is.
- **Second SIM (NF-06):** what is known of the other SIM slot of each number's phone, by vendor, model, device type,
  TAC or the year GSMA registered the model, and the numbers of a class as a campaign list (section 8).
- **IoT fleet (N5):** IoT / M2M devices (the dashboard's class: modules, modems, dongles, routers, IoT
  devices, vehicle units), by device type, by 2G-only / 2G-3G / LTE-M-NB-IoT / LTE exposure, by vendor
  of module, and how many SIMs each has carried since the initial dump (the binding history).
  **Trackers: no data** - the catalogue has no such type.

### Answers that are kept (2026-12-24)

The dashboard shows six of these views as cards, and its budget is 500 ms. Read anew, most take far longer (the laptop, the whole network):

| View | Read anew | Kept |
|---|---:|---:|
| Second SIM | 0.16 s | 0.03 s |
| eSIM | 1.3 s | 0.03 s |
| 2G/3G sunset | 1.6 s | 0.03 s |
| Which brands keep their customers | 6.7 s | 0.03 s |
| Lifecycle | 11.6 s | 0.03 s |
| IoT fleet | 13.4 s | 0.03 s |

A published run's rows never change, so the API keeps every answer it has given for one of these six or for the satellite view, narrowed or not, and reads a view anew only when
the GSMA version, the makers' names, the published runs or the deliveries in the marts have changed (`ClickHousePlanningReader.ViewAsync`). At most 256
answers, in the API's memory: after a restart or a new run the first reader waits once. The satellite view was left out at first, since no card shows
it; on the department's server it then took 18 s at every opening (2026-12-24). The bands are not kept: they answer in 0.4 s there and also depend on
the operator's own bands. Nor are the tables behind a class.

The first opening on the department's server, the same day: satellite 18.8 s, IoT 18.8 s, Lifecycle 9.3 s and its brands 7.3 s, 2G/3G 5.5 s.

**The largest moves of the Lifecycle view** are counted as pairs of numbers, a name's number being its least TAC, and only those shown get their
names back. Counted as pairs of names - two million pairs of models - the statement needed 412 MB of the 477 one may have on the laptop's largest
run, and more than that on the department's, where the page answered with an error (2026-12-24, 20.4 million rows). Measured with one thread:

| Models | Laptop, 18.8 million rows | Department, 20.4 million rows |
|---|---:|---:|
| Pairs of names, as before | 10.3 s, 412 MB | refused at 477 MB after 7.9 s |
| Pairs of names, the disk allowed | 13.1 s, 320 MB | 14.4 s, 335 MB |
| **Pairs of numbers** | **4.1 s, 245 MB** | **4.1 s, 331 MB** |
| Pairs of numbers, the disk allowed | refused while the parts were read back | not tried |

So the disk is not a way out that can be relied on. ClickHouse's table grows fourfold in one step at 2.1 million pairs, which the department's run has
just passed, and again only at 8.4 million.

### Permissions

`planning.view` (operational migration 020) for Viewer, Analyst and Administrator: the figures name
nobody. A page of numbers also needs `lookup.subscriber`, is masked without `identifier.reveal`, and
is audited with its class and filters, never a number; an aggregate CSV needs `data.export`. Pages
reach the first 10,000 numbers and no further: **a whole class as a campaign list** is the
controlled export's (section 4).

**Lists narrowed by vendor, model or device type** read the run's index of who holds which model
(`planning_number_model`, analytics migration 032, in every run since 2026-11-02). This covers a
page, its count and a campaign list. The index has one row per number and model held, with the
number's classes, ordered by number. So any class narrows, ready and eSIM included. A number is
listed when one of its handsets is of a selected model; its class is still decided by all of them.
Each chunk is checked as it is written. The index must hold exactly the
chunk's numbers, or the chunk fails. At publication, the number and IoT
keys have strictly separated ranges across nonempty chunks. The maximum
of the preceding chunk must be smaller than the next minimum. A duplicate
across a boundary therefore fails publication. Exact distinct checks run
within each partition under the import memory limit. Recovery uses the same
per-partition check for completed chunks.

The live model-class and unclassified reads merge number and handset
states in separate statements. Both read the same delivery. Class rows
are matched by their key, independently of result order. Published figures
continue to take precedence when the completion marker exists.

A run built before the index kept models only for the **exposed, LTE-M / NB-IoT-only and not
assessable** classes. In such a run a narrowed list of another class is refused with that reason,
since an empty list would say no such number exists. The narrowed sunset view still shows the classes,
from the per-model breakdown. Its figure for handsets assessed through a pair is shown unnarrowed only.

**Every list names the models each number holds, from the same index (2026-12-24).** A number that is ready for LTE keeps no models on its own row, so
until then a page and a campaign list of the ready class, of an eSIM class, and of the second SIM's classes showed a dash for it: in the first chunk of
the run of 31 October, 991,208 of the 1,085,794 numbers with our SIM in one slot. A page first finds its 50 numbers. For a class of the 2G/3G view it
finds them in `planning_number`, which is sorted by that class. For an eSIM or second-SIM class it finds them in the index, sorted by number alone, since
the other table would read all 75 M rows of the run. Measured on the laptop with the API's own limits, the numbers and their models at page 200 took
0.14-0.22 s from the index and 1.1-1.2 s from the table, the same numbers in all seven classes. A model that the GSMA catalogue does not know is
written as its TAC.

How each list is read, and what it costs. Unless a row says otherwise, the figures are for the ready
class narrowed to Samsung: 36,998,031 numbers on the laptop (delivery 246, 2026-11-02), 36,826,686
on the department VM (delivery 236, the run of 2026-11-03). The VM's figures are ClickHouse's own,
from its query log, for each statement sent as the API sends it and under the API's limits.

| | How | Laptop | Department VM |
|---|---|---|---|
| A page | Its 50 numbers come from a plain read in key order, which the LIMIT stops. Then only those numbers' models are read. | 0.4 s, 77 MiB, at page 1 or page 199 | 0.4-0.5 s, 78 MiB and 3.2 M rows read, at page 1 or page 199 |
| Its count | The matching rows, grouped by number in key order. Read once per list and kept for the run, since a published run never changes. | 10.6 s, 95 MiB | 15.4 s, 95 MiB |
| A campaign list | Every row of the class in key order, put together into numbers by the API as the rows pass. | 48 s and 166 MiB for the ready class's 105.6 M rows. eSIM-capable narrowed to Samsung: 4,521,947 numbers, exactly the count, in 10.7 s | 81 s and 162 MiB for 105.6 M rows. eSIM-capable: 4,593,313 numbers, exactly the count, in 15.6 s and 127 MiB |

**The memory is far from the cap; the row budget is nearer.** The index is ordered by (number,
model), so a condition on the class skips nothing: a count and a campaign list read every row of the
run's index, 116.6 M on the VM, against the API's budget of 200 M rows a statement. The index reaches
that budget if the numbers, or the models each holds, grow by about 70%.

Fitting this in the API's 476 MiB took three changes, each measured:
- **No grouping of the whole class.** `groupArray` over the class grew to the cap within 5.5 M
  rows, in key order or not. So a page finds its numbers first, and the API groups a list as it
  streams.
- **No read-ahead.** ClickHouse buffers ahead of an in-order merge (`read_in_order_use_buffering`).
  With that on, a page read all 116 M rows (7.6 s, 416 MiB) and a list failed at the cap. It is
  switched off for these reads.
- **One part per chunk.** An insert of 4 M rows leaves four or five parts, 128 for the run, and an
  in-order read merges them all. Each chunk is now merged to one part, at 1.2 s a chunk. The count
  fell from 20 s and 323 MiB to 10 s and 95 MiB.

**The index itself:** 116,420,620 rows for 75,393,005 numbers, 632 MiB on disk. Writing it takes
4.3 s per chunk (11.4 s the slowest, 390 MiB), about 2.3 minutes a run.

That figure came only after a fourth trap. Aggregating the index in key order cost **486 to 754 s
per chunk**, about 4.5 hours a run. The stage is sorted by (number, IMEI), which the (number, model)
key only partly follows. The hash aggregation gives the same rows, with the same checksum.

On the department VM, the first index the worker wrote on its own (delivery 236, 2026-11-03):
116,334,195 rows for 74,786,228 numbers, exactly the run's numbers, and 629 MiB in one part per
chunk. A chunk took 3.2-5.3 s to write (299 MiB at most), 0.9-1.7 s to merge and 0.1-0.3 s to check:
2.9 minutes a run in all.

## 4. Campaign lists - the controlled export (built 2026-10-27, one rule with every other file since ADR-038)

The product owner's decision: a list of numbers may leave the system for a campaign, with controls.
Since ADR-038 every file that names somebody - from Explorer and the risk lists too - is asked for,
decided, made and audited in the one way this list was. Operational migrations 021 and 035 hold the
requests (`campaign.export_request`); Settings > Identifier exports shows them.

1. **Ask.** `campaign.export` (with `lookup.subscriber`) asks for one class of one planning run - the
   class on screen, with its filters - and states a reason of 10 to 1,000 characters. The server
   counts the list with the same condition the download will read, so the size on the request is the
   size of the file.
2. **Approve.** A list of more than `IdentifierExport:CampaignThreshold` numbers waits for someone with
   `campaign.approve` - never its requester: the store's conditional UPDATE refuses it and a CHECK on
   the table (`ck_export_four_eyes`) would refuse it again. The threshold is **0** by default, so
   every list waits for a second person until the owner sets a size. A list under it is a file like any
   other, and takes from its requester's daily allowance.
3. **Download.** The requester, once approved, for `IdentifierExport:ValidHours` (72). The file is
   streamed line by line from the run it was counted on - never held whole in memory - and refused
   (410) once that run no longer holds its numbers. Numbers are masked without `identifier.reveal`.

Every request, decision, withdrawal and download is audited with the request's id, count, class and
reason - never a number. Both permissions go to Administrator only; the owner grants them further.

## 5. Bands and 5G (N2) and satellite (N6) - per model (built 2026-10-27)

Both are per-model views. They read the delivery's per-model mart (`agg_tac_population`, the run's
delivery) with each model's radio profile, so they are shown for every run. **The unit is the
model**: a number holding two models is counted under each, the rows of a block need not add up, and
numbers and handsets are uniq() estimates. Shares are of every number with an active binding at the
delivery, exactly, from the run's summary.

**Reading uniq() states within the API's 476 MiB cap** took three rules, each measured on delivery
246 on 2026-10-27:

- *No state passes through a join.* Joined to the catalogue for its names, the IoT fleet by vendor
  took 1.84 GiB and the four NTN classes 796 MiB; with each model's profile looked up by TAC instead
  (`transform` over arrays built once), 380 and 386 MiB, and the LTE bands 382 MiB. Turning off
  ClickHouse's join side-swapping changed nothing.
- *Read by the mart's key.* The mart is ordered by (delivery, TAC), so a condition on the models skips
  every other model's states: 33-46 MiB read. The run's own `planning_breakdown` gives the same
  figures - the NTN classes agree to the binding - but is ordered by class first, and the IoT fleet
  read all 447 MiB of it and used 597 MiB.
- *A breakdown merges only its page.* It first finds its largest groups by active bindings - an exact
  sum that reads no state - then the numbers and handsets of those groups' TACs alone, ordered by
  numbers. The eSIM-capable models by TAC fell from 4.3 s to 2.0 s.

The peaks are 380-434 MiB - the largest a breakdown by vendor whose page holds the biggest vendors -
up to 91% of the cap; every view answers within 33 s (bands, the slowest). They are the first thing to
measure again when the catalogue or the network grows.

**Measured again on 2026-11-05, and one was over.** The IoT fleet by vendor had reached 499 MiB on
delivery 247. `PlanningRealDataTests` failed on it the first time it ran against October's data, and the
department's server had already refused the same read for a person twice on 2026-11-04.

`max_block_size` changes nothing, at any size down to 256: a read decodes whole granules. One granule
of the mart holds 184 MiB of subscriber states and 157 MiB of handset states, so a statement carries both
at once, on top of its own sets, 153 MiB for this one. Hence a fourth rule:

- *One state column per statement, where the sets are large.* A breakdown now reads its numbers and its
  handsets in two statements and joins them by key: 341 MiB on the laptop, and 322 and 289 MiB on the
  department's server, under the API's limits, where the single statement failed.

The next peaks are 428 MiB (`ClassRows`), 415 MiB (the lifecycle's model pairs) and 377 MiB (the
not-classifiable row); `docs/backlog.md` has what to do about them.

**The unnarrowed band view is written at publication** (`planning_model_figure`, migration 032). The
worker runs the same statements once, under its own limits. A last row marks the figures complete.
The page then reads the 115 rows they give:

| | Before | Now, laptop | Now, department VM |
|---|---|---|---|
| Unnarrowed band view, read | 33 s on the laptop, 42–48 s on the department VM, merged live | 0.2 s | 2-24 ms on the server, for its two statements: the run's total and the 115 rows |
| Writing the figures, once per run | – | 41.9 s (LTE bands 24.4 s, NR bands 9.4 s, the 5G architecture classes 5.0 s, the ambiguous models 3.1 s), 381 MiB at most | 44.9 s (26.2 s, 10.0 s, 4.6 s and 4.0 s), 420 MiB at most |

Laptop, delivery 246, 2026-11-02. Department VM, delivery 236, the run of 2026-11-03: 64 LTE bands,
45 NR bands, the four architecture classes and the ambiguous models, then the marker.

This is an optimisation, not a condition of publication. The view is read live in these cases:
- a run published without the figures: built before them, or whose write failed;
- figures with no completion marker, because a write cut short is never shown as the whole view;
- every narrowed view;
- the match against the operator's bands. The bands are configuration, and they may change after
  the run.

### Bands and 5G

- **Every band's population.** For each LTE and NR band any model on the network lists: the numbers,
  bindings and handsets of those models.
- **Against the operator's bands.** Each LTE model meets the operator's LTE bands in exactly one way -
  every one, some, none, or *LTE stated with no band listed*, which cannot be matched - and each 5G
  model the NR bands likewise.
- **SA and NSA, as stated.** Among 5G models (an NR band listed, section 2): both stated, only SA
  (`5G-2Series`), only NSA (options 3, 4, 7 or an EN-DC/NE-DC combination), neither. Nothing is
  inferred from the bands.
- **Ambiguous.** The numbers holding a model with a band token no rule recognised (709 models in GSMA
  version 1595), kept as written.
- **A band in use: no data.** The files say which handset a number uses, never the band it used.

The operator's bands are configuration, `OperatorBands:Lte` and `OperatorBands:Nr` (band numbers: 3
for LTE band 3, 78 for n78; as environment variables `OperatorBands__Lte__0=3`, `OperatorBands__Lte__1=...`).
**They are empty, and must stay so until the operator supplies them**: a guessed list would turn every
match into a claim. Empty, nothing is matched - against an empty list every model "has all" its
bands, so the match is never computed - and the view says the list is not configured; an invalid list
(LTE 1-255, NR 1-1024) is ignored the same way, with the reason.

### Satellite

From `ntnConnectivity` and the band list, four classes per model: **3GPP NTN capable**; **a satellite
radio listed, not 3GPP NTN** (L-band, S-band, Inmarsat, BGAN - another technology); **stated: no
NTN**; **not stated** (88.8% of TACs say "Not Known"). TACs the catalogue lacks are counted apart, and
rows with no handset not at all. NTN models are broken down by mode (NTN only, or NTN and the terrestrial network),
orbit (GSO, NGSO) and NTN band (E-UTRA B255/B256, NR n255/n256), with bindings per class at every
delivery the per-model mart holds. **Satellite service in use: no data** - capability is not a
subscription.

## 6. Handset lifecycle (N4) (built 2026-10-27)

> **Changed on 2026-12-23 (ADR-037): a phone's two IMEIs are one phone here.** Before a run is written it learns where each model puts its
> second IMEI, and the two stays of a phone on a number are joined into one. Until then the higher IMEI of a pair was set aside, and only two
> patterns were known: a SIM moved to the phone's other slot read as a new handset. On the whole network 4.85 of the 21.59 million changes shown,
> 22.5%, were not changes. The page says of an older run that it did not join them.

The planning run gains two passes (analytics migration 031), both exact counts with no uniq() states:
**Lifecycle**, by ranges of numbers, from the binding history (each binding's first day) and current
state (its removal); and **Device age**, by ranges of IMEIs, from the history ordered by IMEI.

### What a handset on a number is, and what a change is

A **spell** is one IMEI on one number, from its first binding's first day to its last removal - or
"still held" at the run's delivery. Countable IMEIs only: shifted IMEIs and unknown devices are not
handsets. Five rules. The product owner decided the one on a phone's two IMEIs on 2026-12-22 and the
others on 2026-10-27, from a measurement on one thirty-second of the numbers (2.9 M numbers, 18.4 M
spells):

| Rule | The measurement behind it |
|---|---|
| **A handset counts only if it stayed at least 7 days.** Shorter sightings are left out altogether: nothing changes into or out of them | 59.3% of spells lasted 0-1 days and 5.6% 2-3 days, then a flat tail - 1.6% 4-7 days, 1.1% 8-14. 91% of the one-day spells were smartphones, crowded onto numbers with many handsets: a SIM tried in another phone is not a change |
| **B replaces A when A leaves at most 7 days after B arrives**; a longer overlap is two handsets used side by side | Among numbers with exactly two handsets, A most often left the day after B arrived (41,923); the count per day was flat by days 4-7; 63,610 kept both for more than 30 days |
| **... or when A left at most 30 days before B arrived**; after a longer gap A ended with no successor, since the number may have passed to someone else | - |
| **A phone's two IMEIs on one number are one phone**, from the first day of the earlier to the last day of the later. Which two they are is learned (ADR-037); a model with nothing learned keeps the two oldest patterns; two iPhones of one TAC are taken two by two in the order the number held them | `docs/discovery/08-two-imeis-one-phone.md`: 98.5% of the phones that showed both IMEIs are found, against 55.8% by the two patterns, on numbers the rules were not learned from |
| **Every change of model is counted and split by kind**: to a newer model (a later GSMA allocation date - the only kind called an *upgrade*), an older one, neither (same date, or one not stated), or the same model again (same TAC or marketing name) | - |

A number with more than 40 such IMEIs, or 20 handsets once a phone's two are one, is **not assessed**
and counted as such rather than read as twenty changes. The windows and limits are constants in
`PlanningOptions`, part of the definition every run's fingerprint carries.

### The observation window, and censoring

The history starts with the initial dump - a month of observations without dates (2025-12-27 to
2026-01-25). A handset in it was first seen "before 2026-01-26" and how long its number had held it
is unknown, so its spell is reported apart and never as a cohort. A spell still held at the delivery
is **censored** there, one that ended with no successor where it ended: each counts for as long as it
was followed and no further. **Time to a change** is therefore a Kaplan-Meier estimate per month the
spells began (`Sqm.Application.Planning.Survival`), and a horizon nobody in a cohort was followed to
is shown as not yet observable, never as zero. For **time to an upgrade**, a change to another kind
of model ends the spell without the event and is censored there - the cause-specific estimate.

**Device age** is how long the network has seen a handset held now - the earliest first day of any
of its bindings, on any number; **model age** is its TAC's GSMA allocation year. Neither is a
purchase, manufacture or release date, and the page says so.

### What the view shows

Changes by kind, the largest vendor-to-vendor and model-to-model moves, time to a change and to an
upgrade by cohort, handsets held now by the month first seen and by allocation year. A filter narrows
the changes and moves to those from or to the models it selects, and the ages to those models; the
cohorts are the whole network's only, since a spell is not stored with its model. The view is kept
for the two runs that keep their rows.

Each table exports as CSV with `data.export`, filtered as on the page:
- the moves, by vendor or by model, the largest 500 (the page shows 50);
- the cohorts, with the initial dump's handsets on a row of their own;
- device age and model age.

Each export is audited with its table, run and filter. The tables name no number.

### What it found (the laptop, the delivery of 2026-10-31)

| Changes of handset, 2026-01 to 2026-10 | IMEIs set aside, until 2026-12-23 | A phone's two IMEIs joined | Share | |
|---|---:|---:|---:|---:|
| To a newer model (an upgrade) | 10,587,735 | 9,189,492 | 54.9% | -13.2% |
| To an older model | 7,903,960 | 6,628,711 | 39.6% | -16.1% |
| Neither: same allocation date, or one not stated | 202,920 | 191,022 | 1.1% | -5.9% |
| The same model again | 2,899,286 | 733,636 | 4.4% | -74.7% |
| **All** | **21,593,901** | **16,742,861** | | **-22.5%** |

Of the 7.18 M handsets that arrived on a number in February 2026, 4.91% had been replaced within 30 days, 11.76% within 90 and 18.42%
within 180; 6.53% had been upgraded within 90 days. With one IMEI set aside it had been 8.54 M handsets and 5.59, 13.07, 20.54 and 6.75%.
No cohort reaches half, so no median yet. 90,580 numbers were not assessed. 82,119,543 handsets are held now with a history.

The first run, on 2026-10-27, had found for delivery 246, with the higher IMEI of a pair set aside:

| Changes of handset, 2026-01 to 2026-10 | Changes | Share |
|---|---|---|
| To a newer model (an upgrade) | 9,799,608 | 49.0% |
| To an older model | 7,280,474 | 36.4% |
| Neither: same allocation date, or one not stated | 184,698 | 0.9% |
| The same model again | 2,740,109 | 13.7% |
| **All** | **20,004,889** | |

90,219 numbers were not assessed. Of the handsets that arrived on a number in February 2026 (8.49 M),
5.69% had been replaced within 30 days, 13.37% within 90 and 21.29% within 180; 6.89% had been
upgraded within 90 days. No cohort reaches half, so no median yet. 82,341,858 handsets are held now
with a history, against the dashboard's 83,372,376 active 14-digit IMEIs, which include the shifted
ones set aside here.

**Read with the feed's defect.** Since 15 September 2026 the operator's files carry shifted IMEIs
(`docs/discovery/05-shifted-imei-verification.md`; corrected files are in the backlog). They are set
aside here, so a handset hidden behind one ends its spell early: the changes and cohorts of those
months are understated until corrected files are imported, and the page says so.

### Cost

The laptop's first run with the lifecycle (delivery 246, 2026-10-27/28), 32 chunks each, under the
worker's 1.12 GiB statement limit:

| Statement, per chunk | Mean | Slowest | Peak memory |
|---|---|---|---|
| Stage: every binding of the range with its first day and end, countable IMEIs | 72.3 s | 131.4 s | 715 MiB |
| Spells: one row per (number, IMEI) that stayed 7 days, by key order | 13.4 s | 61.1 s | 312 MiB |
| Tenure: each number's spells and successors, blocks of 1,024 numbers | 10.4 s | 19.3 s | 262 MiB |
| Changes: the same, by month and the two models | 6.9 s | 16.9 s | 261 MiB |
| Device age, per IMEI chunk | 14.5 s | 22.7 s | 669 MiB |

The lifecycle adds about 55 minutes to a run and device age about 8. A run keeps 17.4 M change rows
(117 MiB), 252,266 tenure rows and 343,829 device-age rows.

Joining a phone's two IMEIs instead of setting one aside costs little (the laptop, delivery 247, 2026-12-23):

| Statement, per chunk | Mean | Slowest | Peak memory |
|---|---|---|---|
| Stage | 77.3 s | 176.8 s | 739 MiB |
| Spells, with the pairs joined | 17.5 s | 37.5 s | 335 MiB |
| Tenure | 9.0 s | 19.4 s | 261 MiB |
| Changes | 5.7 s | 12.5 s | 261 MiB |
| Device age, per IMEI chunk | 13.9 s | 24.2 s | 627 MiB |

60 minutes for the lifecycle and 7 for device age. A run keeps 15.8 M change rows (105 MiB).

On the department VM, under its 2.5 GB statement limit, the run of delivery 236 (as of 2026-10-31,
built 2026-11-03) spent 66 minutes on the lifecycle and 21 on device age. The stage peaked at
1.52 GiB a chunk. The run of delivery 217, with 51 fewer days of history, peaked at 1.32 GiB; this
one read 30% more rows. The stage grows with the history, and `docs/backlog.md` holds the lever.

Three shapes were rejected, each measured on a real chunk first:

- Nested lambdas in ClickHouse's default blocks of 65,536 rows took 1.2 GiB: each copies the arrays
  it captures once per element. In blocks of 1,024, 92 MiB.
- Grouping by (number, IMEI) and then by number in one statement held every number's arrays at once
  (1.12 GiB at 8.5 M rows read). So the spells are a table of their own, read in key order.
- Device age grouped by binding and then by IMEI, holding every IMEI of the range: it peaked at
  1.10 GiB on the chunks it passed and failed the fourth. Filtering by an IN-set of the 4.1 M IMEIs
  active now took 952 MiB. One aggregation per IMEI in the history's key order, joined to the active
  IMEIs under the worker's grace-hash budget, gives the same rows at 644 MiB.

## 7. Which brands keep their customers (NF-08) (built 2026-12-23)

A card of the Lifecycle view, and a dashboard card. For each brand, the changes of handset away from it, how many went to another model of the
same brand, whom it won customers from and lost them to, and the net. All months or one.

- **Stayed** = changes to another model of the same brand ÷ all changes away from the brand. **Net** = gained − lost.
- **The same model again is left out**, and counted beside the table: a warranty exchange says nothing about a choice.
- **A change counts when the brand is known on both sides.** A brand is the vendor every page of the product names: Redmi and Poco are Xiaomi,
  Nokia's phones of the last years are HMD, and about half of Honor's models, the older ones, are Huawei.
- **It is about changes, not people.** Somebody who changed twice is in it twice, and a customer who left the network is not in it at all.

It is read from the same stored changes as the moves, by the brands of their two TACs (`GetBrandsAsync`), so it costs the run nothing.

What it found, the laptop's delivery of 2026-10-31, January to October:

| Brand | Changes away | Stayed | Gained | Lost | Net |
|---|---:|---:|---:|---:|---:|
| Samsung | 5,335,017 | 41.9% | 2,963,701 | 3,098,994 | -135,293 |
| Xiaomi | 3,016,576 | 33.7% | 2,302,133 | 1,998,990 | +303,143 |
| HMD | 1,638,900 | 15.6% | 1,148,601 | 1,382,654 | -234,053 |
| Apple | 1,215,881 | 41.3% | 754,091 | 713,695 | +40,396 |
| Huawei | 727,125 | 6.8% | 535,042 | 677,519 | -142,477 |

## 8. The second SIM (NF-06) (built 2026-12-23)

Marketing's question: whose phone has a second slot, and is the SIM in it ours? The feed never says a phone has two slots, and the SIM in the
other one is on **another number**, so nothing about one number answers it. Three things together do:

1. GSMA states how many IMEIs a model has, for most phones.
2. The rules of the run (ADR-037) say where a model puts a phone's second IMEI.
3. Every handset in use is looked up at that place **over the whole network**.

| Class | A number is in it when | Says |
|---|---|---|
| **Our SIMs in both slots** (`both-slots`) | its phone's two IMEIs are both in use here, by two different SIMs with two different numbers | Two of our numbers in one phone |
| **Our SIM in one slot** (`one-slot`) | its model has a rule, and nobody of ours is at the place of the other IMEI | The other slot is empty, or holds another operator's SIM |
| **Second IMEI not known** (`not-known`) | the phone has two slots by GSMA's record, or GSMA says nothing of a phone, or the TAC is not in the catalogue - and no rule says where the other IMEI is | Asked and not answered |
| **Phone with one IMEI** (`single-sim`) | GSMA states one IMEI, or the device is no phone and its record states nothing | No second slot |

- **A number with several handsets takes the best answer**: both, then one slot, then not known, then one IMEI.
- **One SIM on both IMEIs is not two.** A SIM moved to the other slot leaves its old binding behind until the feed removes it, so the class asks for
  two SIMs **and** two numbers. Without the second condition a replaced SIM would read as a second line.
- **A likely rule never says "both"**, and where it found somebody at the other place the number is *not known*: the phone there may be another
  one. An iPhone's second IMEI follows no rule that can be looked up, so iPhones are *not known* too.
- **"Our SIM in one slot" is not "a competitor's customer".** The other slot may be empty. The page says so beside the classes.

It is computed with the numbers: for each chunk of models, their handsets in use once in the table's own IMEI order
(`planning_slot_handset`), each beside the place its rule names, then the class of each number when the numbers are classed (`planning_number.slot`,
migration 040). A run made before 2026-12-23 has no such class and the page says so instead of showing zeros.

### What it found (the laptop, the delivery of 2026-10-31)

| Class | Numbers | Share |
|---|---:|---:|
| Our SIM in one slot | 38,033,137 | 50.9% |
| Our SIMs in both slots | 20,968,397 | 28.1% |
| Second IMEI not known | 8,202,394 | 11.0% |
| Phone with one IMEI | 7,445,484 | 10.0% |
| **Numbers holding a handset** | **74,649,412** | |

- **The more handsets a number still has, the more often it is in both slots**: 28.2% of the answered cases with one handset, 40.6% with two, 56.0% with
  three, 90.5% with six or more. The feed removes an old handset late or never, and one of them with both slots ours is enough. So *both slots* is
  rather too high. The surest are the 29.0 million of the 38.0 whose number has a single handset.
- **By maker, a number stands under every handset it holds, in the number's own class.** 1.47 million numbers with an iPhone are in *one slot* by their
  other phone. Of the numbers with nothing but iPhones, none is. The page says so under a filter, and Help.

### Cost

| Statement, per chunk | Mean | Slowest | Peak memory |
|---|---|---|---|
| The handsets in use of the chunk's models, in the table's IMEI order | 21.8 s | 53.7 s | 248 MiB |
| Who is at the place of the other IMEI | 2.0 s | 10.1 s | 710 MiB |
| The phones with both IMEIs in use (section 9) | 0.4 s | 2.8 s | 166 MiB |
| The classes by model | 2.5 s | 3.4 s | 189 MiB |

14 minutes a run, on the laptop with one thread. A run keeps 3.13 GiB instead of 2.22, and the classes by model are 0.82 of that. Two runs keep
their rows. The whole run took 112 minutes.

## 9. Physical phones (NF-07) (built 2026-12-23)

The Handsets figure counts IMEIs, and a phone with two slots has two. **Physical phones = handsets in use, less the pairs whose two IMEIs are both
in use.** Both sides come from the same run: `planning_device_age` holds the handsets by model, `planning_phone_pair` the phones found with both
IMEIs in use, by the two models' TACs.

- **The true number is a little lower.** A pair no rule can name - iPhones, a likely rule, a model with no rule - stays two IMEIs.
- **Under a filter a pair is taken off only when both its TACs are chosen.** Chosen alone, one of the two TACs of a Galaxy A51 has as many
  phones as IMEIs; chosen by model or vendor, the pair is one phone.
- **IMEIs for each phone** is the newest run's own ratio, never the dashboard's newest handsets over an older run's phones.
- The Planning page shows it over time from the summary, which outlives a run's rows. The dashboard has it as a figure of its own, *Physical phones*,
  beside Handsets. It is as old as the newest planning run, and may be a day or more behind the rest of the page.
- It is marked **estimated**, for the rules' sake; the counting itself is exact.

**What it found** (the laptop, the delivery of 2026-10-31): 82,119,543 IMEIs in use are **72,305,777 phones**, 1.14 IMEIs a phone. 9,813,766 phones have
both IMEIs in use, one in five of the 48.0 million phones of models with a sure rule.
