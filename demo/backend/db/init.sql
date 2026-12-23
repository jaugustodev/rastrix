CREATE TABLE IF NOT EXISTS notifications (
  id             text PRIMARY KEY,
  channel        text NOT NULL,
  recipient      text NOT NULL,
  subject        text,
  message        text NOT NULL,
  html           text,
  status         text NOT NULL,
  failure_reason text,
  created_at     timestamptz NOT NULL,
  sent_at        timestamptz,
  claimed_at     timestamptz
);

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS html text;

CREATE TABLE IF NOT EXISTS notification_error_types (
  code        text PRIMARY KEY,
  description text NOT NULL
);

INSERT INTO notification_error_types (code, description) VALUES
  ('rejected_by_provider', 'The provider refused this notification, for example a recipient that is not verified. Retrying does not help.'),
  ('invalid_request', 'The request sent to the provider was invalid. Retrying does not help.'),
  ('retries_exhausted', 'Gave up after the maximum number of attempts. provider_error shows the last failure.'),
  ('not_processed_in_time', 'The notification stayed pending too long without being processed, for example because it never reached the queue.')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

CREATE TABLE IF NOT EXISTS notification_send_log (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notification_id     text NOT NULL REFERENCES notifications (id),
  channel             text NOT NULL,
  provider            text NOT NULL,
  provider_message_id text,
  attempts            int NOT NULL,
  sent_at             timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_not_send_log (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notification_id text NOT NULL REFERENCES notifications (id),
  channel         text NOT NULL,
  error_type      text NOT NULL REFERENCES notification_error_types (code),
  provider        text,
  provider_error  text,
  error_message   text,
  attempts        int,
  failed_at       timestamptz NOT NULL DEFAULT now()
);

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
  WITH failed AS (
    UPDATE notifications
    SET status = 'failed', failure_reason = 'Not processed in time'
    WHERE status = 'pending'
      AND created_at < now() - interval '10 minutes'
      AND (claimed_at IS NULL OR claimed_at < now() - interval '30 seconds')
    RETURNING id, channel
  )
  INSERT INTO notification_not_send_log (notification_id, channel, error_type)
  SELECT id, channel, 'not_processed_in_time'
  FROM failed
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

DROP PROCEDURE IF EXISTS save_notification(text, text, text, text, text, text, text, timestamptz, timestamptz);

CREATE OR REPLACE PROCEDURE save_notification(
  id             text,
  channel        text,
  recipient      text,
  subject        text,
  message        text,
  html           text,
  status         text,
  failure_reason text,
  created_at     timestamptz,
  sent_at        timestamptz
)
LANGUAGE sql
AS $$
  INSERT INTO notifications (id, channel, recipient, subject, message, html, status, failure_reason, created_at, sent_at)
  VALUES (id, channel, recipient, subject, message, html, status, failure_reason, created_at, sent_at)
  ON CONFLICT (id) DO UPDATE SET
    status = EXCLUDED.status,
    failure_reason = EXCLUDED.failure_reason,
    sent_at = EXCLUDED.sent_at
$$;

CREATE OR REPLACE PROCEDURE record_notification_sent(
  notification_id     text,
  channel             text,
  provider            text,
  provider_message_id text,
  attempts            int
)
LANGUAGE sql
AS $$
  INSERT INTO notification_send_log (notification_id, channel, provider, provider_message_id, attempts)
  VALUES (notification_id, channel, provider, provider_message_id, attempts)
$$;

CREATE OR REPLACE PROCEDURE record_notification_not_sent(
  notification_id text,
  channel         text,
  error_type      text,
  provider        text,
  provider_error  text,
  error_message   text,
  attempts        int
)
LANGUAGE sql
AS $$
  INSERT INTO notification_not_send_log (notification_id, channel, error_type, provider, provider_error, error_message, attempts)
  VALUES (notification_id, channel, error_type, provider, provider_error, error_message, attempts)
$$;
