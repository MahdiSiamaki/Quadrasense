-- 030_operations.sql
--
-- What keeps the system honest about itself: its backups, the authorisations to restore one, and the
-- security notices sent to its administrators. ADR-029 holds the reasoning; this file holds the shapes.
--
-- The ops schema's grants are stated in db/operational/grants/030_operations.sql. The notices are in
-- auth, whose default privileges already give sqm_app what it needs.

CREATE SCHEMA ops;

COMMENT ON SCHEMA ops IS 'The system''s own operations: backups and restores (ADR-029).';

-- ===========================================================================
-- BACKUPS
--
-- One row per backup the backup job ran, written by the job itself (as sqm_backup) before it starts
-- and when it ends: what it wrote, how big, its SHA-256, or why it failed. The API reads the table for
-- the overdue and failure alerts and the metrics.
--
-- The row this migration writes, 'expected', starts the watch: from now on a day without a good
-- backup is overdue, whether or not the job ever ran. Without it a job that never started would never
-- be missed.
-- ===========================================================================
CREATE TABLE ops.backup_run (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    status       text        NOT NULL CHECK (status IN ('expected', 'running', 'ok', 'failed')),
    started_at   timestamptz NOT NULL DEFAULT now(),
    finished_at  timestamptz,
    file         text,
    size_bytes   bigint,
    sha256       text,
    error        text
);

CREATE INDEX backup_run_recent ON ops.backup_run (started_at DESC);

INSERT INTO ops.backup_run (status) VALUES ('expected');

-- ===========================================================================
-- RESTORE AUTHORISATIONS
--
-- A restore replaces the whole database, so it is run only with an administrator's current authenticator
-- code: `Sqm.Migrator --authorise-restore` checks the code and writes one of these, for one file, for ten
-- minutes; the restore script takes it once. The token is stored as its hash, as a session's is.
-- ===========================================================================
CREATE TABLE ops.restore_authorisation (
    token_sha256   bytea       PRIMARY KEY,
    file           text        NOT NULL,
    authorised_by  text        NOT NULL,
    authorised_at  timestamptz NOT NULL DEFAULT now(),
    expires_at     timestamptz NOT NULL,
    used_at        timestamptz
);

-- ===========================================================================
-- SECURITY NOTICES
--
-- What the administrators are told: failed sign-ins piling up, an account locked, the audit chain
-- broken, the SIEM unreachable, a backup failed or overdue, a system's secret about to expire. One row
-- per event - dedupe_key keeps one event one notice however often it is seen - and each waits here
-- until a mail server or an SMS gateway can carry it, as MCI's red lines expect of an outbox.
-- ===========================================================================
CREATE TABLE auth.security_notice (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind         text        NOT NULL,
    dedupe_key   text        NOT NULL UNIQUE,
    subject      text        NOT NULL,
    body         text        NOT NULL,
    raised_at    timestamptz NOT NULL DEFAULT now(),
    sent_at      timestamptz,
    recipients   integer     NOT NULL DEFAULT 0,
    attempts     integer     NOT NULL DEFAULT 0,
    last_error   text
);

CREATE INDEX security_notice_pending ON auth.security_notice (raised_at) WHERE sent_at IS NULL;
CREATE INDEX security_notice_recent ON auth.security_notice (raised_at DESC);
