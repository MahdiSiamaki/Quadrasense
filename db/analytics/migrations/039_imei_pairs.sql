-- 039_imei_pairs.sql
--
-- Which two IMEIs are one phone, learned from the network at every planning run (ADR-037; the
-- evidence is docs/discovery/08-two-imeis-one-phone.md).
--
-- A dual-SIM phone has two IMEIs, one per radio, and nothing in the feed says which two. Two rules
-- were known: the next serial in the same TAC, and a TAC a hundred higher with the same serial. They
-- find 56% of the phones that can be found. Measured on 1.86 million numbers, a phone's two IMEIs are
-- a FIXED DISTANCE apart, as 14-digit numbers, and the distance belongs to the model's TAC: 1 for the
-- next serial, 100,000,000 for a TAC a hundred higher, 250,000 or 100,000 where a maker splits one
-- TAC in halves, 701,926,000,000 for a Galaxy A54, whose second TAC is nowhere near its first. So the
-- distance is learned per TAC, from numbers that held exactly two IMEIs of one model.
--
-- THREE PHONES make a rule. Separate phones of one model fall on a distance by chance: over the whole
-- sample, 9.8 false rules would be expected at two phones and 0.0008 at three.
--
-- NO FIXED DISTANCE, for iPhones: both IMEIs are in one TAC, at no distance that repeats. Two IMEIs of
-- one iPhone TAC on one number are one phone in about 95 of 100 cases; two iPhone TACs are two phones.
-- Such a TAC has one row, distance 0.

-- The evidence of a run being planned: a number's two IMEIs of one model. Emptied once learned from.
CREATE TABLE IF NOT EXISTS sqm.planning_imei_pair_stage
(
    run_id          UInt64,
    chunk           UInt16,
    low             UInt64,          -- the lower IMEI, as a number
    high            UInt64
)
ENGINE = MergeTree
PARTITION BY (run_id, chunk)
ORDER BY (low, high);

-- The rules a run used. A rule's chunk is the one that looks the rule's models up in the whole network
-- (migration 040): two TACs that a rule joins are always in the same one. Rows of distance 0 are in chunk 0.
CREATE TABLE IF NOT EXISTS sqm.planning_imei_pair
(
    run_id          UInt64,
    chunk           UInt16,
    tac             String,          -- the lower IMEI's TAC
    other_tac       String,          -- the higher IMEI's; the same when both are in one TAC
    distance        UInt64,          -- higher IMEI - lower IMEI; 0 when there is no fixed distance
    phones          UInt32,          -- the different phones it was learned from; 0 where GSMA's record is why
    -- Whether an IMEI alone says where its phone's other one is, with no number that held both:
    --   0  no: the model has several distances, or its lower IMEIs are on either side
    --   1  yes. Between two TACs the TAC says it. In one TAC the serials go by stretches of `distance`,
    --      by turns the lower and the higher IMEIs, and the lower are in the even stretches
    --   2  yes, and the lower are in the odd ones
    side            UInt8 DEFAULT 0
)
ENGINE = MergeTree
PARTITION BY (run_id, chunk)
ORDER BY (tac, other_tac, distance);
