# Postmortem: SMS sends failing after deploy v2.14.0

- **Date:** 2026-03-18
- **Duration:** 42 minutes (14:05 to 14:47 UTC)
- **Severity:** SEV-2
- **Status:** resolved
- **Service:** notifications API (`rastrix-demo`)

## Summary

Right after version v2.14.0 was deployed, about 75% of SMS notifications started to fail at the SMS provider. `POST /notifications` returned `502 Bad Gateway` for those requests. Email and push kept working normally. Rolling back to v2.13.2 fixed the problem.

## Impact

- About 9,800 SMS notifications failed, most of them one-time passwords and delivery updates.
- The 5xx share of `POST /notifications` peaked at 26%. The GET routes had no errors.
- Clients retried the failed sends, so SMS traffic grew about 30% during the incident.

## Detection

The **High HTTP 5xx error rate** alert fired at 14:09 for `POST /notifications` (severity `critical`), four minutes after the deploy finished. The on-call engineer acknowledged it at 14:10.

## Timeline (UTC)

| Time | Event |
|---|---|
| 14:02 | Deploy of v2.14.0 starts. Changes: SMS client library upgrade and a new sender ID setting. |
| 14:05 | Deploy finishes. |
| 14:07 | 5xx rate of `POST /notifications` starts to rise. |
| 14:09 | Alert fires. On-call acknowledges at 14:10. |
| 14:16 | `notifications_processed_total` shows failures only for `channel="sms"`. |
| 14:21 | Traces show `sms.send` spans with status ERROR. Logs show `Notification send failed` with a 403 from the provider. |
| 14:29 | The 5xx panel split by `service_version` shows that all errors come from v2.14.0. |
| 14:38 | Rollback to v2.13.2 starts. |
| 14:47 | 5xx rate back to zero. Incident closed. |

## Root cause

v2.14.0 replaced the old sender ID with a new one. The new sender ID was registered only in one of the four provider regions. The SMS provider routes each message to a region by the country of the phone number, so every message routed to the other three regions was rejected with:

```
SMS provider rejected request: 403 sender not registered
```

That is why the failure rate was about 75% and not 100%. The failures were fast (40 to 90 ms), so latency did not change.

## Evidence

- **Metrics:** only `POST /notifications` had 5xx. The failure rate per channel was about 75% for `sms` and 0 for `email` and `push`. All 5xx came from `service_version="v2.14.0"`.
- **Traces:** most `sms.send` spans had status ERROR and an exception event. The parent `POST /notifications` span returned 502. `email.send` and `push.send` had no errors.
- **Logs:** error logs `Notification send failed` with `channel=sms` and the 403 message, each one with a `trace_id`.

## What it was not

- Latency: p95 of `POST /notifications` stayed around 250 ms.
- Node runtime: CPU, memory and event loop delay stayed normal.
- Email and push providers.
- The provider itself: their status page was green, the problem was our configuration.

## What went well

- The alert fired four minutes after the deploy.
- Splitting errors by `service_version` pointed to the deploy right away.

## What went wrong

- The deploy had no canary step, so 100% of traffic got the bad version at once.
- The new sender ID was tested only with phone numbers from one country.

## Action items

| Action | Owner | Status |
|---|---|---|
| Add a canary step (5% of traffic for 10 minutes) to the deploy pipeline | Platform team | done |
| Add an SMS smoke test with phone numbers from every provider region | Notifications team | done |
| Validate the sender ID against the provider API at startup | Notifications team | open |
