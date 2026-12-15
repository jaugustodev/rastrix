# Postmortem: notifications API slow because of the email provider

**Date:** 2026-05-07 · **Duration:** 1 h 10 min · **Severity:** SEV-3 · **Status:** resolved

## Summary

After version v2.19.0 was deployed, every email send took about 3 seconds. The send runs inside the HTTP request, and the email client had no timeout, so `POST /notifications` became slow for everyone who sent an email. Nothing failed: all requests returned `201`, so the error alert stayed quiet and only the latency alert fired. SMS and push kept their normal latency.

## Impact

- p95 of `POST /notifications` went from about 0.25 s to about 4.5 s.
- About 30% of the API clients have a 3 s timeout of their own. They gave up and retried, so some users received the same email two or three times.
- No data was lost.

## Detection

The **High HTTP p95 latency** alert fired for `POST /notifications` (severity `warning`) 6 minutes after the deploy. The 5xx alert did not fire, because there were no errors.

## Investigation

The first guess was the Node runtime, because the whole route was slow. The runtime panels ruled it out: CPU was normal and event loop delay stayed low. The wait was asynchronous, so the process was not blocked.

The provider duration histogram split by channel showed the difference:

```promql
histogram_quantile(0.95,
  sum by (le, channel) (
    rate(notification_provider_duration_milliseconds_bucket{job="rastrix-demo"}[2m])
  )
)
```

Only `channel="email"` went above 2.5 s. `sms` and `push` stayed around 230 ms. In Tempo, the `email.send` spans lasted 3 to 3.2 seconds and took almost the whole duration of the parent `POST /notifications` span.

The logs did not help. Emails were still being sent and there were no error logs. Logs alone did not show the problem.

## Root cause

v2.19.0 moved the email client from the provider's `/v3/send` endpoint (accepts the message and returns at once) to `/v3/send-and-confirm` (waits until the receiving mail server confirms the delivery). The new endpoint takes 2.8 to 3.5 seconds per message. The change was meant to give us delivery status, but nobody measured its latency before the deploy.

Contributing factor: the HTTP call to the email provider had no timeout. A slow provider was always going to make our API slow.

## Resolution

Rolled back to v2.18.4. p95 went back to 0.25 s within 3 minutes.

The fix that shipped later in v2.19.1 uses the fast endpoint again and adds a timeout to every provider call:

```ts
const response = await fetch(`${baseUrl}/v3/send`, {
  method: "POST",
  headers: { Authorization: `Bearer ${apiKey}` },
  body: JSON.stringify(message),
  signal: AbortSignal.timeout(2000), // never wait more than 2 s for a provider
});
```

## Lessons

- A provider call without a timeout lets a slow provider slow down our whole route.
- Sending inside the request couples our latency to the provider's latency. A queue would decouple them.
- No errors does not mean healthy: check latency per channel, not only the error rate.

## Action items

| Action | Owner | Status |
|---|---|---|
| Add a 2 s timeout to every provider HTTP call (email, SMS, push) | Notifications team | done |
| Measure p95 of a new provider endpoint in staging before switching to it | Notifications team | done |
| Move email sending to a background queue and return `202 Accepted` | Notifications team | open |
