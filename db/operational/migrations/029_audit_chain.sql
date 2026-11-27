-- 029_audit_chain.sql
--
-- The audit trail made tamper-evident, and the cursor of its copy in the SOC's SIEM. ADR-028 holds
-- the reasoning; this file holds the shapes.
--
-- The audit schema's grants are stated, never defaulted (db/operational/grants/003_least_privilege.sql):
-- the application may add seals and checks and never change them, and may move the SIEM's cursor.

-- ===========================================================================
-- SEALS
--
-- One row per audit entry, of either audit table, in the order the entries were sealed: seq runs
-- from 1 without gaps. mac is HMAC-SHA256 over the seal before it, seq and the entry as stored,
-- under a key derived from the authenticator key - never in this database (ADR-028). key_id names
-- which key made it, so a server holding another key can say what it cannot check.
--
-- A separate table, not a column of the entries: the application may not UPDATE an audit row, and
-- a column would have to be written after the row exists.
-- ===========================================================================
CREATE TABLE audit.seal (
    seq        bigint      PRIMARY KEY CHECK (seq > 0),
    source     text        NOT NULL CHECK (source IN ('event', 'import')),
    entry_id   bigint      NOT NULL,
    mac        bytea       NOT NULL CHECK (octet_length(mac) = 32),
    key_id     text        NOT NULL,
    sealed_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (source, entry_id)
);

COMMENT ON TABLE audit.seal IS
    'The tamper-evident chain over audit.event and imports.import_audit (ADR-028). Append-only.';

-- ===========================================================================
-- CHECKS
--
-- Every walk of the chain and what it found, so the Audit Log page, the metrics and the alert read
-- the latest without walking it again.
-- ===========================================================================
CREATE TABLE audit.chain_check (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    checked_at        timestamptz NOT NULL DEFAULT now(),
    status            text        NOT NULL CHECK (status IN ('intact', 'broken', 'unavailable')),
    sealed            bigint      NOT NULL,
    unsealed          bigint      NOT NULL,
    unverifiable      bigint      NOT NULL,
    first_broken_seq  bigint,
    problem           text
);

-- ===========================================================================
-- THE SIEM'S CURSOR
--
-- How far the collector has been sent. Moved only after a batch was delivered, so a failure sends
-- it again rather than skipping it; set back by an administrator to send again from an entry.
-- failing_since is when sending began to fail, kept while it fails, for the alert after 15 minutes.
-- ===========================================================================
CREATE TABLE audit.export_cursor (
    name             text        PRIMARY KEY,
    last_seq         bigint      NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
    last_success_at  timestamptz,
    failing_since    timestamptz,
    last_error       text,
    updated_at       timestamptz NOT NULL DEFAULT now(),
    updated_by       text
);

INSERT INTO audit.export_cursor (name) VALUES ('siem');
