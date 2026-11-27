-- 030_operations.sql
--
-- Grants on the ops schema (migration 030, ADR-029), and the role the backup job connects as.
--
-- Run once per environment, AFTER migration 030, as the schema owner:
--
--   psql -U sqm -d sqm -v backup_password="..." -f db/operational/grants/030_operations.sql
--
-- (The deployment's grants job reads it from SQM_PG_BACKUP_PASSWORD.) Re-running is safe, and with a
-- different password rotates it. Without a password the backup role is left alone and the backup job
-- cannot connect - which its overdue alert then says.

\set ON_ERROR_STOP on

GRANT USAGE ON SCHEMA ops TO sqm_app;

-- The API reads the backup record for its alerts and metrics; it never writes one.
GRANT SELECT ON ops.backup_run TO sqm_app;

-- The migrator writes restore authorisations; the API only reads them for the Security page.
GRANT SELECT ON ops.restore_authorisation TO sqm_app;

-- ---------------------------------------------------------------------------
-- sqm_backup: reads everything, writes only its own record.
--
-- pg_read_all_data (PostgreSQL 14+) is exactly what pg_dump needs and nothing more: no write, no DDL.
-- A backup is a copy of every row anyway; the owner's credentials would add the power to destroy the
-- database, which a job that only copies it has no use for.
-- ---------------------------------------------------------------------------
\if :{?backup_password}
\else
\set backup_password ''
\endif

SELECT :'backup_password' <> '' AS has_backup_password \gset

\if :has_backup_password
    SELECT format('CREATE ROLE sqm_backup LOGIN PASSWORD %L', :'backup_password')
    WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sqm_backup')
    \gexec

    SELECT format('ALTER ROLE sqm_backup WITH LOGIN PASSWORD %L', :'backup_password')
    \gexec

    SELECT format('GRANT CONNECT ON DATABASE %I TO sqm_backup', current_database())
    \gexec

    GRANT pg_read_all_data TO sqm_backup;
    GRANT USAGE ON SCHEMA ops TO sqm_backup;
    GRANT SELECT, INSERT, UPDATE ON ops.backup_run TO sqm_backup;
    GRANT USAGE, SELECT ON SEQUENCE ops.backup_run_id_seq TO sqm_backup;
\else
    \warn 'no backup_password: the sqm_backup role is not created or changed, and backups cannot run'
\endif
