-- 034_notifications_and_notes.sql
--
-- What the product tells the people who work with it, and the notes they write on days. NF-13 and NF-17 of the
-- feature study (docs/research/2026-12-feature-study.md), approved by the product owner on 2026-12-23.
--
-- NOTIFICATIONS. A row is one event, told to everyone whose permissions cover its kind and who has not turned
-- that kind off: not a row for each person, so somebody given a permission today sees the last 30 days at once.
-- dedupe_key names the event, as auth.security_notice does (migration 030): a condition looked at every minute
-- is told once, and two replicas looking at once tell it once.
--
-- WHAT A ROW HOLDS. The kind and its facts - a day, a count, a file's name, a colleague's name. The sentence is
-- written in the browser, in the reader's language. Never a subscriber's identifier: the bell is on every page.
--
-- NOT THE SECURITY NOTICES. auth.security_notice goes to the administrators by e-mail or SMS and stays as it is.
--
-- NOTES. A few words on a day, seen by everyone who sees a chart by day, and signed. Writing one needs a
-- permission of its own; a person removes only their own.

CREATE TABLE IF NOT EXISTS auth.notification (
    id          bigserial   PRIMARY KEY,
    kind        text        NOT NULL,
    dedupe_key  text        NOT NULL UNIQUE,
    facts       jsonb       NOT NULL DEFAULT '{}'::jsonb
                CONSTRAINT ck_notification_facts CHECK (octet_length(facts::text) <= 2048),
    -- The page it is about, as a path in the application.
    path        text        NOT NULL,
    -- When it happened, which is not when it was noticed.
    raised_at   timestamptz NOT NULL DEFAULT now(),
    -- For one person only, or for everyone but one: a request is no news to whoever made it.
    to_user     bigint      NULL REFERENCES auth.user_account (id) ON DELETE CASCADE,
    not_user    bigint      NULL REFERENCES auth.user_account (id) ON DELETE CASCADE,
    -- When there was nothing left to do about it: the held file was decided on, the missing day arrived. It then
    -- counts as read by everyone.
    settled_at  timestamptz NULL
);

CREATE INDEX IF NOT EXISTS ix_notification_raised ON auth.notification (raised_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS auth.notification_read (
    user_id          bigint      NOT NULL REFERENCES auth.user_account (id) ON DELETE CASCADE,
    notification_id  bigint      NOT NULL REFERENCES auth.notification (id) ON DELETE CASCADE,
    read_at          timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, notification_id)
);

-- The kinds a person turned off. A kind without a row is on, so a kind added later is told from its first day.
CREATE TABLE IF NOT EXISTS auth.notification_off (
    user_id  bigint NOT NULL REFERENCES auth.user_account (id) ON DELETE CASCADE,
    kind     text   NOT NULL,
    PRIMARY KEY (user_id, kind)
);

CREATE TABLE IF NOT EXISTS dashboard.day_note (
    id          bigserial   PRIMARY KEY,
    day         date        NOT NULL,
    text        text        NOT NULL CONSTRAINT ck_day_note_text CHECK (char_length(btrim(text)) BETWEEN 3 AND 120),
    -- Accounts are deactivated, not deleted; if one ever is, its notes go with it.
    author_id   bigint      NOT NULL REFERENCES auth.user_account (id) ON DELETE CASCADE,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_day_note_day ON dashboard.day_note (day);

INSERT INTO auth.permission (code, category, display_name, description, is_dangerous, sort_order)
VALUES
    ('note.write', 'Analytics', 'Write notes on days',
     'Add a note to a day, and remove one’s own. Everyone who sees a chart by day sees its notes.',
     false, 16)
ON CONFLICT (code) DO NOTHING;

INSERT INTO auth.role_permission (role_id, permission_code, granted_by)
SELECT r.id, 'note.write', 'migration:034'
FROM auth.role r
WHERE r.code IN ('analyst', 'administrator')
ON CONFLICT (role_id, permission_code) DO NOTHING;
