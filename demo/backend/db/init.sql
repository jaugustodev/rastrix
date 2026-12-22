CREATE TABLE IF NOT EXISTS notifications (
  id             text PRIMARY KEY,
  channel        text NOT NULL,
  recipient      text NOT NULL,
  subject        text,
  message        text NOT NULL,
  status         text NOT NULL,
  failure_reason text,
  created_at     timestamptz NOT NULL,
  sent_at        timestamptz,
  claimed_at     timestamptz
);

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

CREATE OR REPLACE VIEW notification_count AS
  SELECT count(*)::int AS total
  FROM notifications;

CREATE OR REPLACE FUNCTION find_notification_by_id(notification_id text)
RETURNS SETOF notifications
LANGUAGE sql STABLE
AS $$
  SELECT *
  FROM notifications
  WHERE id = notification_id
$$;

CREATE OR REPLACE FUNCTION claim_notification(notification_id text)
RETURNS SETOF notifications
LANGUAGE sql
AS $$
  UPDATE notifications
  SET claimed_at = now()
  WHERE id = notification_id
    AND status = 'pending'
    AND (claimed_at IS NULL OR claimed_at < now() - interval '30 seconds')
  RETURNING *
$$;

CREATE OR REPLACE PROCEDURE release_notification(notification_id text)
LANGUAGE sql
AS $$
  UPDATE notifications
  SET claimed_at = NULL
  WHERE id = notification_id
$$;

CREATE OR REPLACE PROCEDURE fail_stale_notifications()
LANGUAGE sql
AS $$
  UPDATE notifications
  SET status = 'failed', failure_reason = 'Not processed in time'
  WHERE status = 'pending'
    AND created_at < now() - interval '10 minutes'
    AND (claimed_at IS NULL OR claimed_at < now() - interval '30 seconds')
$$;

CREATE OR REPLACE FUNCTION list_notifications(channel_filter text, status_filter text)
RETURNS SETOF notifications
LANGUAGE sql STABLE
AS $$
  SELECT *
  FROM notifications
  WHERE (channel_filter IS NULL OR channel = channel_filter)
    AND (status_filter IS NULL OR status = status_filter)
  ORDER BY created_at, id
$$;

CREATE OR REPLACE PROCEDURE save_notification(
  id             text,
  channel        text,
  recipient      text,
  subject        text,
  message        text,
  status         text,
  failure_reason text,
  created_at     timestamptz,
  sent_at        timestamptz
)
LANGUAGE sql
AS $$
  INSERT INTO notifications (id, channel, recipient, subject, message, status, failure_reason, created_at, sent_at)
  VALUES (id, channel, recipient, subject, message, status, failure_reason, created_at, sent_at)
  ON CONFLICT (id) DO UPDATE SET
    status = EXCLUDED.status,
    failure_reason = EXCLUDED.failure_reason,
    sent_at = EXCLUDED.sent_at
$$;
