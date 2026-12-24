# Two IMEIs, one phone: are the rules reliable?

**Date:** 2026-12-22. **Asked by:** the product owner. **Data:** the laptop's copy, through 2026-10-31, and November's new pairs on the
department server, read-only. Counts only: no subscriber's identifier was printed or stored. TACs name models, not people.

## In short

**Yes, where they apply.** Each rule was learned on one half of the numbers and tested on the other half. The two rules in the product until
now were right, but they found only 56 of 100 pairs, and Lifecycle used them wrongly in time. With the learned rules the product finds 98 to
99 of 100.

| Rule | Makers, mostly | Share of all pairs | Wrong |
|---|---|---:|---|
| The next serial number in the same TAC | Redmi, Poco, Nokia, Realme | 40.0% | about 5 in 10,000 |
| The model's other TAC, with the same serial number | Samsung | 47.3% | practically none |
| A fixed distance between the serial numbers, in one TAC | Nokia, Huawei, Honor | 12.2% | under 1 in 1,000 |
| The model's other TAC, with a fixed distance as well | Nokia, some Samsung | 0.4% | under 1 in 1,000 |
| A common pattern on a model with nothing learned | rare models | few | about 3 in 100: *Likely* |
| Two IMEIs of one iPhone model, in one TAC, on one number | Apple | counted apart | about 4 to 5 in 100: *Likely* |

The study of 2026-12-22 gave 42% where this report gives 56%. It weighed every handset of a model with two IMEIs. This report counts the
phones that showed both IMEIs, which is what a rule can be tested on.

## 1. What GSMA itself says

- **Every SIM that is active at the same time needs an IMEI of its own.** That is a requirement of [TS.37](https://www.gsma.com/newsroom/wp-content/uploads//TS.37-v10.pdf)
  (version 10.0, 2.1), which follows [TS.06](https://www.gsma.com/get-involved/working-groups/gsma_resources/ts-06/). Two IMEIs for a phone
  with two SIMs are therefore the rule, not a habit of some makers. Blocking one of them has to block the whole phone.
- **The serial number belongs to the maker.** GSMA assigns the TAC, eight digits, for up to a million units of one model. Its [training
  guide](https://www.gsma.com/latinamerica/wp-content/uploads/2018/06/GSMA-TAC-Allocation-and-IMEI-Training-Guide-Programming-Rules-v1.0.pdf)
  (version 1.0) shows both of the common ways: one TAC with serial numbers 000001 and 000002, and two TACs with the same serial number.
- So no document says which two IMEIs are one phone. It has to be learned from the data, model by model.

## 2. How the rules were tested

- **The sample:** 16 ranges of numbers from across the estate, 1,862,695 numbers with 10.37 million pairs of number and IMEI. Half A (909,211
  numbers) teaches the rules. Half B (953,484) tests them.
- **A rule is learned when at least three phones show it.** By chance alone, 0.0008 false rules would pass in the whole sample. With two
  phones it would be 9.8.
- **Only from phones,** or from models GSMA gives two IMEIs. Modems, dongles and tablets show neighbouring serial numbers almost as often as
  true pairs do, because one customer buys a box of them.

## 3. Rule by rule

**The same serial number in two TACs.** 332,286 numbers held such a pair. In 324,090 both IMEIs are of the same brand and model, and in 226
of different brands, where chance alone would give about 91. Of 1,844 learned pairs of TACs every TAC has exactly one partner; 1,557 are
one model by the catalogue, 283 are not in it, and 4 carry two names, 2 of them wrong. So the catalogue has a veto: a pair of two different
models is never used. 99.33% of the cases in half B were on pairs learned from half A.

**The next serial number.** On phones with two IMEIs, 253,639 numbers held two IMEIs one apart, 185 held two that are 2 apart and 70 that are
3 apart. Those last two show what chance does: about 5 in 10,000. In 1,131 of 1,245 TACs the lower number is always odd, or always even;
there 64 of 230,237 pairs break the order (0.03%).

**A fixed distance in one TAC.** 553 TACs have one or more, 1,474 distances in all. Half B held 35,667 pairs at the learned distance, and 17
at an average distance beside it. The common ones are 100,000 (135 TACs), 50,000 (116), 200,000 (74), 500,000 (33) and 4,001.

**Another TAC with a fixed distance.** The Galaxy A10s (35212311 and 35212411) has its second serial number 125,000 lower, seen on 499 phones.
Some Nokia models use 872,000 and 900,000.

**A model with nothing learned.** The two common patterns were still right in about 97 of 100: 8,771 cases at the next serial number, where 200
to 330 would come by chance. They are shown as *Likely*.

**iPhones follow no distance.** Two IMEIs of one iPhone model on one number are one phone in about 95 to 96 of 100 cases when both are in **one
TAC** (40,051 cases, about 1,636 of them two phones; by model from 0.1% to 9.1%, the worst the iPhone 13, A2634). When they are in **two TACs**
they are nearly always two phones (30,419 cases). The estimate was checked on makers where the answer is known: 14,514 predicted against
16,131 for Samsung, 7,651 against 8,684 for Redmi, 2,901 against 3,232 for Poco.

**A second, independent test.** If two IMEIs are one phone, they travel together. How often the same two IMEIs are also together on another
number:

| Pair | On another number too |
|---|---:|
| Next serial number | 56.3% |
| Other TAC, same serial number | 55.9% |
| Learned distance | 59.8% |
| Other TAC with a distance | 60.1% |
| iPhone, one TAC | 47.4% |
| iPhone, two TACs | 1.6% |
| Two Samsungs known to be separate | 2.3% to 3.0% |

**A third test: learned twice** (added 2026-12-23). The first planning run built with these rules learned them anew, from stretches of numbers of
which 87% were not in the sample above. It found 5,991 rules against 6,068. 5,254 are in both, and they hold 99.0% of the phones behind the one
set and 99.1% of those behind the other. What only one sample has are rare models, 3 to 12 phones for each rule. Of the rules within one TAC that
both samples are sure of, 2,096, every one puts the other IMEI on the same side.

## 4. How much they cover

- **On numbers they were not learned from,** the rules find 626,179 of 635,509 phones that showed both IMEIs: 98.5%. The two old patterns find
  354,451: 55.8%.
- **On a month they had never seen,** November on the department server, 39,551 new pairs were at a learned distance, and 274 followed a known
  pattern on a model without a rule: 99.3% covered.
- **By maker:** Redmi 94% next serial number and 6% a distance; Poco, Xiaomi and Realme all the next; Samsung two thirds another TAC and one
  third the TAC 100 higher; Nokia 54% a distance, 43% the next; Huawei 94% and Honor 84% a distance.
- **What the catalogue says** about the number of IMEIs: two or more for 77% of the handsets, one for 5.0%, nothing for 12.6%, and 5.3% are not
  in it. That base has the shifted IMEIs of the autumn in it; of the handsets the product counts as in use on 31 October 2026 it is 79.4%, 6.2%, 14.3%
  and 0.08%. Where it says one, it is contradicted on 7 TACs with 0.1% of the handsets, so a model with one IMEI never gets a pair. Where it says
  nothing, half the handsets are on models with proven pairs.

## 5. What it changes in Lifecycle

The product knew a pair only by the two old patterns, and it set the higher IMEI of a pair aside. That loses days: where a phone used both
IMEIs on one number, the higher one was the last to leave in 41.4% of the cases and the first to arrive in 31.9%. The two stays are now
joined into one.

| 1,862,695 numbers | Until now | Stays joined | |
|---|---:|---:|---:|
| Phones on numbers | 3,746,017 | 3,534,307 | -5.7% |
| Stays that ended | 1,194,594 | 1,033,533 | -13.5% |
| Changes of handset | 496,451 | 390,687 | **-21.3%** |
| of these, to the same model again | 58,740 | 13,439 | -77.1% |
| Average days to a change | 102.9 | 103.0 | |

On 100,000 of these numbers a second program followed every change counted until now. 71% stay changes. In 13.0% the old phone stayed on
beside the new one, in its other slot. In 11.5% both IMEIs are one phone. In 4.5% the old phone is still on the number, in its other slot.
The product's own statement was then compared with a separate one in Python on 166,922 phones: no difference.

**Which side the other IMEI is on** (added 2026-12-23). The rules above are asked of two IMEIs on one number. To find a phone's other IMEI on
*another* number, the rule has to name one place. Learned on 16 of the 32 stretches a planning run reads and tried on the other 16:

| Rule | On the side the rule names | On the other side |
|---|---:|---:|
| Next serial number | 65,032 | 35 |
| Other TAC | 79,613 | 0 |
| A fixed distance | 6,761 | 34 |

In the first planning run 3,874 of 5,991 rules were that sure. They cover 57.8 of the 82.1 million handsets in use on 31 October 2026. Of the
others, 6.9 million are of models with a rule that is not sure, 1.2 million have two IMEIs by GSMA's record and no rule, 5.5 million are iPhones with
two, 5.0 million have one IMEI, and of 5.5 million GSMA says nothing, 4.4 million of them no phones. 0.1 million are not in the catalogue.

**The whole network** (the first planning run with these rules, 2026-12-23): 21,593,901 changes of handset from January to October became 16,742,861,
22.5% fewer, and those to the same model again 2,899,286 became 733,636. The sample had said 21.3% and 77%.

## 6. What cannot be known

- **A second IMEI that was never used on this network.** Nothing in the feed says it exists.
- **1 to 2 in 100 handsets of models with two IMEIs,** on models too rare to have shown three pairs.
- **iPhones by their digits.** Only being together on one number speaks for them.
- **Changed and copied IMEIs.** Two phones with one IMEI look like one ([06](06-copied-imei-what-the-rules-can-see.md)).

## 7. What it costs

The planning run learns the rules again each time, from 32 stretches of 50,000 numbers: 15.2 s in all, at most 273 MiB, on the laptop with
one thread. That gave 6,068 rules and 6,037 iPhone TACs from 529,186 phones. In the first planning run it took 11 s and 174 MiB. Joining the stays
takes 17.5 s for each of the 32 pieces, where setting IMEIs aside took 13.4. The decision is in [ADR-037](../adr/ADR-037-two-imeis-one-phone.md).
