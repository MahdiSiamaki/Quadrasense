-- Committed observations outlive the API instance. No expiry or pruning.
-- IDs originate at capture time, so replay after a lost commit response is safe.
CREATE TABLE ops.monitor_event (
    id uuid PRIMARY KEY,
    observed_at timestamptz NOT NULL,
    instance_id uuid NOT NULL,
    kind text NOT NULL CHECK (kind IN ('http', 'service')),
    severity text NOT NULL CHECK (severity IN ('info', 'warning', 'error', 'critical')),
    source text NOT NULL,
    method text,
    status integer,
    elapsed_ms bigint CHECK (elapsed_ms >= 0),
    request_id text,
    correlation_id text,
    event_code integer,
    exception_type text
);

CREATE INDEX monitor_event_recent ON ops.monitor_event (observed_at DESC, id DESC);
CREATE INDEX monitor_event_level ON ops.monitor_event (severity, observed_at DESC);
CREATE INDEX monitor_event_route ON ops.monitor_event (source, observed_at DESC);
CREATE INDEX monitor_event_status ON ops.monitor_event (status, observed_at DESC);
CREATE INDEX monitor_event_slow ON ops.monitor_event (elapsed_ms DESC, observed_at DESC) WHERE elapsed_ms >= 1000;

CREATE TABLE ops.monitor_sample (
    id uuid PRIMARY KEY,
    observed_at timestamptz NOT NULL,
    instance_id uuid NOT NULL,
    cpu double precision CHECK (cpu BETWEEN 0 AND 100),
    working_set bigint NOT NULL,
    managed_bytes bigint NOT NULL,
    threads integer NOT NULL,
    memory_scope text NOT NULL,
    total_bytes bigint,
    available_bytes bigint,
    disks jsonb NOT NULL CHECK (jsonb_typeof(disks) = 'array'),
    -- What the charts read, taken from disks as the row is written. Unpacking disks for every row
    -- read made 30 days take 4.6 s, with a year of readings in the table (ADR-035).
    disk_used double precision,
    api_free bigint,
    originals_free bigint
);

CREATE INDEX monitor_sample_recent ON ops.monitor_sample (observed_at DESC);
CREATE INDEX monitor_sample_instance ON ops.monitor_sample (instance_id, observed_at DESC);
