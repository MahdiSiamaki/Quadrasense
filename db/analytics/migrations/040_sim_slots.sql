-- 040_sim_slots.sql
--
-- Whether our SIMs are in one slot of a two-SIM phone or in both, and how many phones the handsets in use
-- are (docs/architecture/19-network-planning.md, sections 8 and 9; ADR-037).
--
-- A handset in every other count is an IMEI, and a phone with two slots has two. Migration 039 learns which
-- two IMEIs are one phone from numbers that held both. This one asks more: for EVERY handset in use, whether
-- its phone's other IMEI is in use as well - on any number, not only its own. That needs current state read
-- by IMEI, a model's TACs together, before the numbers are classed.
--
-- WHAT CAN BE SAID. Where one rule stands for nearly all of a model's phones and says which side the other
-- IMEI is on (planning_imei_pair.side), the other IMEI is one number and it is in use or it is not. Learned
-- on half of the evidence and tried on the other half, 2026-12-23: right for 65,032 of 65,067 pairs at the
-- next serial, 6,761 of 6,795 at a fixed distance and all 79,613 across two TACs. For the other models with a
-- rule there are several places to look: with nobody at any of them the other slot is not ours, and with
-- somebody there it cannot be said whose phone that is.
--
-- BOTH SLOTS are two different SIMs with two different numbers, one on each IMEI. The same SIM listed on
-- both is a SIM that was moved, and a number whose SIM was replaced is still one number.

-- A chunk's handsets while it is being built: one row per IMEI in use whose model has a rule.
CREATE TABLE IF NOT EXISTS sqm.planning_slot_handset
(
    run_id          UInt64,
    chunk           UInt16,
    imei            UInt64,
    first_sim       UInt64,          -- the smallest and the largest say whether there is more than one
    last_sim        UInt64,
    first_number    UInt64,
    last_number     UInt64,
    numbers         Array(UInt64)
)
ENGINE = MergeTree
PARTITION BY (run_id, chunk)
ORDER BY imei;

-- What the numbers' classes are read from, until the run is published: who is on a phone with both slots
-- ours, and which handsets may have their other IMEI in use without it being known whose it is. A chunk
-- here is one of models; its numbers are anywhere, and the numbers' own chunks read it by number.
CREATE TABLE IF NOT EXISTS sqm.planning_slot_stage
(
    run_id          UInt64,
    chunk           UInt16,
    msisdn          UInt64,
    imei            String,
    kind            UInt8            -- 1 both slots of its phone are ours, 2 cannot be said
)
ENGINE = MergeTree
PARTITION BY (run_id, chunk)
ORDER BY (msisdn, imei);

-- The phones with both IMEIs in use, by model: what the handsets have to be less by to be phones.
CREATE TABLE IF NOT EXISTS sqm.planning_phone_pair
(
    run_id          UInt64,
    chunk           UInt16,
    tac             String,          -- the lower IMEI's
    other_tac       String,
    phones          UInt64
)
ENGINE = MergeTree
PARTITION BY (run_id, chunk)
ORDER BY (tac, other_tac);

-- planning_breakdown for these classes. A table of its own: as a further key of that one it would multiply
-- the rows the sunset and eSIM views merge, for a class neither reads.
CREATE TABLE IF NOT EXISTS sqm.planning_slot_breakdown
(
    run_id          UInt64,
    chunk           UInt16,
    slot            UInt8,
    tac             String,
    numbers         AggregateFunction(uniq, UInt64),
    bindings        UInt64,
    handsets        AggregateFunction(uniq, String)
)
ENGINE = MergeTree
PARTITION BY (run_id, chunk)
ORDER BY (slot, tac);

-- A number's class, by the best its handsets show:
--   1  our SIMs are in both slots of one of its phones
--   2  one of its phones has two slots, and only one is ours
--   3  one of its phones has two IMEIs by GSMA's record, or may have, and the second is not known
--   4  every handset has one IMEI: GSMA says so, or it is no phone and GSMA says nothing
--   0  it holds no handset (ADR-020), or the run is from before this migration
-- On a handset of the stage: 2, 3 or 4, before the network is asked.
ALTER TABLE sqm.planning_handset_stage ADD COLUMN IF NOT EXISTS slot UInt8 DEFAULT 0;
ALTER TABLE sqm.planning_number ADD COLUMN IF NOT EXISTS slot UInt8 DEFAULT 0;
ALTER TABLE sqm.planning_number_model ADD COLUMN IF NOT EXISTS slot UInt8 DEFAULT 0;

-- planning_summary gains two measures, kept for every run:
--   'slots'   class = slot, as 'sunset' and 'esim' are kept
--   'phones'  class 1: the handsets in use, as IMEIs; class 2: the phones they are. Both in `handsets`.
