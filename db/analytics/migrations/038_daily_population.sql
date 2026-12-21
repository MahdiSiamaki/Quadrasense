-- A generation fits in one row. Even a cancelled write cannot expose half of a curve.
-- One point per delivered day: business date, estimated active bindings, repeated adds,
-- removals while inactive. Only the writer reads the binding histories.
CREATE TABLE IF NOT EXISTS sqm.agg_binding_population
(
    singleton UInt8,
    built_at DateTime64(6, 'UTC'),
    revision Int64,
    points Array(Tuple(Date, Int64, Int64, Int64))
)
ENGINE = ReplacingMergeTree(built_at)
ORDER BY singleton;
