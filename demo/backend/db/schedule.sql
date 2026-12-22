CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule('fail-stale-notifications', '*/5 * * * *', 'CALL fail_stale_notifications()');
