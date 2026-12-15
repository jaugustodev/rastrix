# Postgres disk full: notifications could not be saved

On 2026-08-22, from 03:40 to 05:15 UTC, the notifications API could not save new notifications because the disk of the Postgres primary was full. Severity SEV-2. This document is written as a narrative because the incident happened at night and most of what we know comes from one long chat thread.

At 03:40 every `POST /notifications` started to return `500 Internal Server Error`, for all three channels at the same time: email, SMS and push. The reads kept working. `GET /notifications` and `GET /notifications/:id` returned `200` the whole time, so the API was half up. The health check also kept returning `200`, because it does not touch the database.

The **High HTTP 5xx error rate** alert fired at 03:44 for `POST /notifications` only. The on-call engineer first suspected a provider outage, like the SMS incident in March. That was ruled out quickly: the provider spans (`email.send`, `sms.send`, `push.send`) were all green and fast, and `notifications_processed_total` showed no failed sends on any channel. The sends were working. What failed was the step after the send, when the notification is saved. The error logs were `Unhandled error`, not `Notification send failed`, and the stack trace pointed to the repository `save()`. The Postgres log had the real message:

```
ERROR:  could not extend file "base/16384/24576": No space left on device
HINT:  Check free disk space.
```

So the root cause was simple, but how we got there was not. In July we removed an old read replica. Its replication slot was never dropped. Postgres keeps every WAL file that a slot has not consumed yet, so for five weeks the WAL directory grew by about 9 GB per day until the 500 GB disk was full. Nobody noticed, because we had no alert on disk usage and no alert on replication slot lag.

There was a nasty side effect. Because the send happens before the save, the users did receive the email, SMS or push, but the API answered `500`. Most clients retry on `500`, so around 3,100 users got the same notification two or more times, and those notifications are not in the database.

The fix was to drop the abandoned slot. Postgres then removed the old WAL files at the next checkpoint and freed 310 GB within minutes:

```sql
SELECT slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained_wal
FROM pg_replication_slots;

SELECT pg_drop_replication_slot('replica_old_01');
```

Writes came back at 05:15 and the 5xx rate went to zero.

How to tell this incident apart from a provider outage: the 5xx are `500`, not `502`; they hit every channel, not one; provider spans are healthy; and reads still work. How to tell it apart from the database being down: reads still work and there are no connection errors, only write errors with "No space left on device".

Follow-ups: alert when the Postgres disk is above 80% (done); alert when a replication slot retains more than 20 GB of WAL (done); add the slot cleanup to the checklist for removing a replica (done); make the health check run a write test against the database (open); stop the duplicate sends by saving the notification as `pending` before calling the provider (open).
