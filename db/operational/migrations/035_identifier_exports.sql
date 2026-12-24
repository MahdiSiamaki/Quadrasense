-- 035_identifier_exports.sql
--
-- One rule for every file that names numbers, SIMs or handsets (ADR-038, NF-24): a reason that is kept, an allowance of
-- rows for each person each day, and above it a second person. Until now only a campaign list was asked for (021); a file
-- from Explorer or of a risk list left without a word.
--
-- HOW. The table of 021 becomes the table of all of them. A request says where its file is made (source) and what the file
-- names (identifiers); its definition holds what the file is made from, which for Explorer is the query. A query's values
-- can be identifiers, so the page and the audit log name its fields only.
--
-- THE ALLOWANCE needs no table of its own: it is the sum of what a person asked for since midnight in Tehran without a
-- second person. Its size is configuration (IdentifierExport:DailyRows).
--
-- The old rows are campaign lists of numbers, which is what the defaults say; they stay, so that a version from before
-- this one can still write.

ALTER TABLE campaign.export_request
    ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'campaign'
        CONSTRAINT ck_export_source CHECK (source IN ('campaign', 'explorer', 'risk')),
    ADD COLUMN IF NOT EXISTS identifiers text[] NOT NULL DEFAULT '{msisdn}'
        CONSTRAINT ck_export_identifiers CHECK (cardinality(identifiers) > 0 AND identifiers <@ ARRAY['msisdn', 'imsi', 'imei']);

-- A query is as long as a saved one may be (013); a planning class fitted into 4 KB.
ALTER TABLE campaign.export_request
    DROP CONSTRAINT IF EXISTS ck_export_definition_size,
    ADD CONSTRAINT ck_export_definition_size CHECK (octet_length(definition::text) <= 65536);

CREATE INDEX IF NOT EXISTS ix_export_request_allowance
    ON campaign.export_request (requested_by, requested_at) INCLUDE (row_count) WHERE NOT needs_approval;

COMMENT ON SCHEMA campaign IS
    'Files that name numbers, SIMs or handsets: requests, their reasons, approvals and downloads. Named for campaign lists, the first of them.';

UPDATE auth.permission
   SET display_name = 'Approve identifier exports',
       description = 'Approve or reject another person''s request for a file that names numbers, SIMs or handsets: every campaign list, and any other file over that person''s daily allowance. Never one''s own.'
 WHERE code = 'campaign.approve';
