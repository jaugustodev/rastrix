# Push notifications failing after credentials rotation (v2.6.0)

Short postmortem, written the same day. SEV-3, 2025-11-14, 25 minutes.

Deploy v2.6.0 at 10:30 UTC rotated the push provider credentials: the old key was revoked and the app now reads a new env var, PUSH_PROVIDER_KEY_V2. The new env var was added to staging but forgotten in production. In production the app started with an empty key, and from 10:31 every push send failed with "push provider rejected request: 401 invalid credentials". POST /notifications returned 502 for 100% of push sends. Email and SMS were fine, so the overall 5xx share of the route was about 33% (push is one third of the sends).

The High HTTP 5xx error rate alert fired at 10:34. In Grafana the failure rate per channel was 100% for channel="push" and 0 for the others, and the errors started exactly when service_version changed to v2.6.0. The push.send spans were all ERROR and fast. Logs: "Notification send failed" with channel=push and the 401 message.

We could not roll back, because the old key had already been revoked. The fix was to add PUSH_PROVIDER_KEY_V2 to the production secrets and restart the API, at 10:55.

Why the app started at all with an empty key: config.ts did not validate it. It does now: a missing or empty provider key throws at startup, so a bad deploy fails before it takes traffic.

Lessons: rotate credentials in two steps (add the new key, deploy, check, then revoke the old one), so a rollback is still possible. Compare the env vars of staging and production as part of the deploy check.
