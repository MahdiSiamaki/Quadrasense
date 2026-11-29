-- 029_audit_chain.sql
--
-- The application role's grants on the audit chain's tables, added by migration 029 (ADR-028).
--
-- The audit schema's grants are stated, never defaulted (003_least_privilege.sql): what is right for
-- the rest of the database is the wrong default for an audit trail.
--
-- Run once per environment, AFTER migration 029, as the schema owner:
--
--   psql -U sqm -d sqm -f db/operational/grants/029_audit_chain.sql
--
-- Re-running is safe.

\set ON_ERROR_STOP on

-- Seals are evidence: added, read, never changed or removed - by the application or anyone holding
-- its password. A changed seal would show anyway; this keeps a compromised API from erasing them.
GRANT SELECT, INSERT ON audit.seal TO sqm_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit.seal FROM sqm_app;

-- A check is a record of what was found: added and read.
GRANT SELECT, INSERT ON audit.chain_check TO sqm_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit.chain_check FROM sqm_app;
GRANT USAGE, SELECT ON SEQUENCE audit.chain_check_id_seq TO sqm_app;

-- The SIEM's cursor moves forward as batches are delivered, and back when an administrator asks for
-- entries to be sent again. Never deleted.
GRANT SELECT, UPDATE ON audit.export_cursor TO sqm_app;
