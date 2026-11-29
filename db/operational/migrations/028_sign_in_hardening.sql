-- 028_sign_in_hardening.sql
--
-- Sign-in, hardened further: the second step taken only from the address the password came from,
-- and an Auditor role. ADR-027 holds the reasoning; this file holds the shapes.
--
-- Every table here is in the auth schema, so the default privileges of
-- db/operational/grants/003_least_privilege.sql already give sqm_app what it needs.

-- ===========================================================================
-- THE SECOND STEP BELONGS TO ONE ADDRESS
--
-- A ticket proves that somebody typed the right password a moment ago, from somewhere. Until now it
-- proved nothing about where: a ticket read from a proxy log or a page's memory worked from any
-- machine. It now records the address the password came from, and a ticket presented from any
-- other address is void - deleted, and audited.
--
-- NULL for a sign-in whose address the server did not know, and such a ticket is taken only from an
-- address the server does not know either. Tickets live five minutes, so no ticket made before
-- this migration outlives the release that reads the column.
-- ===========================================================================
ALTER TABLE auth.sign_in_challenge
    ADD COLUMN ip inet;

COMMENT ON COLUMN auth.sign_in_challenge.ip IS
    'The address the password came from. The second step is accepted only from it (ADR-027).';

-- ===========================================================================
-- AUDITOR
--
-- Reads every page and the audit log, and changes nothing. Every permission it holds ends in .view;
-- it holds none of the lookups, identifier.reveal, the Explorer or exports, so it sees no subscriber:
-- an auditor reads the record of who looked up whom, and cannot look anybody up. A system role like
-- the other four: it cannot be deleted or renamed, and its permissions stay editable.
-- ===========================================================================
INSERT INTO auth.role (code, display_name, description, is_system, created_by, updated_by) VALUES
    ('auditor', 'Auditor',
     'Reads every page and the audit log. Changes nothing, and cannot look up a subscriber.',
     true, 'migration:028', 'migration:028');

INSERT INTO auth.role_permission (role_id, permission_code, granted_by)
SELECT r.id, p.code, 'migration:028'
FROM auth.role r
CROSS JOIN auth.permission p
WHERE r.code = 'auditor'
  AND p.code IN ('dashboard.view', 'device.view', 'import.view', 'planning.view', 'risk.view',
                 'user.view', 'role.view', 'audit.view');
