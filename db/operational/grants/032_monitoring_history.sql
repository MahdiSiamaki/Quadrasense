-- Applied after migration 032 by the normal deployment grants job.
\set ON_ERROR_STOP on
GRANT USAGE ON SCHEMA ops TO sqm_app;
GRANT SELECT, INSERT ON ops.monitor_event, ops.monitor_sample TO sqm_app;
REVOKE UPDATE, DELETE, TRUNCATE ON ops.monitor_event, ops.monitor_sample FROM sqm_app;
