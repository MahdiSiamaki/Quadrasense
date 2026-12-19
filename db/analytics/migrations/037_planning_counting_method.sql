-- ADR-020 changed which class a number falls in. The planning time in the run ID
-- tells us which rule built an existing run, without rewriting its history.
ALTER TABLE sqm.planning_run
    ADD COLUMN IF NOT EXISTS method UInt8 DEFAULT if(run_id < 1793926048000, 1, 2);
