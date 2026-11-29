-- 031_sign_in_policy_and_clients.sql
--
-- The sign-in policy an administrator can change on the Security page, the history that lets earlier
-- passwords be refused, and two limits on the systems that call the integration API: the addresses
-- they may call from, and when their secret expires. ADR-030 holds the reasoning.

-- ===========================================================================
-- THE SIGN-IN POLICY
--
-- One row. The knobs Ganjineh offers, each starting at the value Quadrasense had fixed in
-- configuration until now (ADR-006): sessions of 24 hours, signed out after 8 idle hours, remembered
-- for 7 days; locked after 5 failures, for 1 minute doubling to 15; passwords of 12 characters or
-- more, never expiring, earlier ones not refused. Expiry and history are here and off, by the owner's
-- decision of 2026-11-26: NIST SP 800-63B advises against forced rotation, and a deployment that is
-- told otherwise can switch them on without a release.
--
-- The ranges are Ganjineh's where it has the knob, and are checked here as well as in the API so the
-- table cannot hold a policy the page would refuse.
-- ===========================================================================
CREATE TABLE auth.sign_in_policy (
    id                       smallint    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    session_hours            integer     NOT NULL DEFAULT 24  CHECK (session_hours BETWEEN 1 AND 24),
    idle_minutes             integer     NOT NULL DEFAULT 480 CHECK (idle_minutes = 0 OR idle_minutes BETWEEN 5 AND 480),
    remember_days            integer     NOT NULL DEFAULT 7   CHECK (remember_days BETWEEN 0 AND 30),
    lockout_attempts         integer     NOT NULL DEFAULT 5   CHECK (lockout_attempts BETWEEN 3 AND 10),
    lockout_first_minutes    integer     NOT NULL DEFAULT 1   CHECK (lockout_first_minutes BETWEEN 1 AND 60),
    lockout_longest_minutes  integer     NOT NULL DEFAULT 15  CHECK (lockout_longest_minutes BETWEEN 1 AND 60),
    password_min_length      integer     NOT NULL DEFAULT 12  CHECK (password_min_length BETWEEN 10 AND 64),
    password_max_age_days    integer     NOT NULL DEFAULT 0   CHECK (password_max_age_days = 0 OR password_max_age_days BETWEEN 30 AND 365),
    password_history         integer     NOT NULL DEFAULT 0   CHECK (password_history BETWEEN 0 AND 12),
    updated_at               timestamptz NOT NULL DEFAULT now(),
    updated_by               text        NOT NULL DEFAULT 'migration:031',
    CONSTRAINT lockout_longest_not_shorter CHECK (lockout_longest_minutes >= lockout_first_minutes)
);

INSERT INTO auth.sign_in_policy DEFAULT VALUES;

COMMENT ON TABLE auth.sign_in_policy IS
    'The sign-in policy, one row, changed on the Security page and audited (ADR-030).';
COMMENT ON COLUMN auth.sign_in_policy.idle_minutes IS '0: no idle sign-out; the session lasts its hours.';
COMMENT ON COLUMN auth.sign_in_policy.remember_days IS '0: "remember me" is not offered.';
COMMENT ON COLUMN auth.sign_in_policy.password_max_age_days IS '0: passwords never expire.';
COMMENT ON COLUMN auth.sign_in_policy.password_history IS '0: earlier passwords are not refused.';

-- ===========================================================================
-- EARLIER PASSWORDS
--
-- The hash a password had when it was replaced, so a new one can be compared with the last few. Kept
-- only while the policy asks for history, and only as many as it asks for: old hashes are a gift to
-- whoever steals them, because people change one character between passwords.
-- ===========================================================================
CREATE TABLE auth.password_history (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        bigint      NOT NULL REFERENCES auth.user_account (id) ON DELETE CASCADE,
    password_hash  text        NOT NULL,
    retired_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX password_history_user ON auth.password_history (user_id, retired_at DESC);

-- ===========================================================================
-- INTEGRATION CLIENTS: WHERE FROM, AND UNTIL WHEN
--
-- allowed_networks: the addresses a system may call from. Empty means anywhere, as before; a token is
-- refused, and so is every call, from an address outside a non-empty list.
--
-- secret_expires_at: a secret works until then, and the administrators are told two weeks before.
-- Existing secrets get a year from when they were set: none expires on the day this deploys.
-- ===========================================================================
ALTER TABLE integration.client
    ADD COLUMN allowed_networks cidr[] NOT NULL DEFAULT '{}',
    ADD COLUMN secret_expires_at timestamptz;

UPDATE integration.client SET secret_expires_at = secret_set_at + interval '365 days';

ALTER TABLE integration.client ALTER COLUMN secret_expires_at SET NOT NULL;

COMMENT ON COLUMN integration.client.allowed_networks IS
    'Addresses the system may call from, as CIDR. Empty: anywhere (ADR-030).';
COMMENT ON COLUMN integration.client.secret_expires_at IS
    'The secret works until then; rotating it sets a new date (ADR-030).';
