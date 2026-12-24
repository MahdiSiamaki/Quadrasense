-- 033_import_gate.sql
--
-- A daily file unlike the files before it waits for a person before a row of it is written.
--
-- On 25 and 26 August 2026 a tenth of the operator's rows carried an IMEI cut to eight digits. Every row was
-- well-formed enough to import, so both days went in, and taking them out again is a rebuild of the day and of
-- everything counted from it. The check that would have said so runs after the import, on the day it is in.
--
-- The job stops at a status of its own, HELD, between QUEUED and the working stages: no worker has it, nothing of
-- it is in the data, and it is not finished. The queue's rule already keeps every later day behind a day that has
-- not landed, so holding a day holds the days after it.
--
-- import_hold keeps what the file was compared with, as it stood then, and what the person decided and why. The
-- comparison is stored, not worked out again: the files before it may be corrected later.
--
-- Not used in this migration's own statements: PostgreSQL adds an enum value inside a transaction, and lets it be
-- used only after that transaction ends.

ALTER TYPE imports.job_status ADD VALUE IF NOT EXISTS 'HELD' AFTER 'QUEUED';

CREATE TABLE imports.import_hold (
    job_id      bigint      PRIMARY KEY REFERENCES imports.import_job(id) ON DELETE CASCADE,
    held_at     timestamptz NOT NULL DEFAULT now(),
    -- How many files it was compared with.
    files       smallint    NOT NULL,
    -- Every measure compared, in line or not: [{measure, value, usual, low, high, out}].
    measures    jsonb       NOT NULL,

    decision    text        CHECK (decision IN ('released', 'refused')),
    decided_by  text,
    decided_at  timestamptz,
    reason      text,

    CONSTRAINT ck_import_hold_decided CHECK (
        (decision IS NULL AND decided_by IS NULL AND decided_at IS NULL AND reason IS NULL)
        OR (decision IS NOT NULL AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND reason IS NOT NULL))
);

COMMENT ON TABLE imports.import_hold IS
    'Why the gate stopped a file before importing it, and what a person decided. One row per held job, kept.';
