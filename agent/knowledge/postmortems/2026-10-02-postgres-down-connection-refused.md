# Postmortem: Postgres down after host maintenance

## Facts

- Date: 2026-10-02, 22:10 to 22:38 UTC (28 minutes)
- Severity: SEV-1 (whole API down for writes and reads)
- Service: notifications API (`rastrix-demo`) and its Postgres database
- Trigger: planned maintenance of the database host (kernel update and reboot)

## What happened

- 22:10: the database host was rebooted as planned. The maintenance plan said the Postgres container would start again by itself.
- It did not. The container had no restart policy, so after the reboot Postgres stayed stopped.
- Every route that touches the database failed: `POST /notifications`, `GET /notifications` and `GET /notifications/:id` all returned `500`.
- The **High HTTP 5xx error rate** alert fired at 22:13 for all three routes at the same time. That pattern (every route at once) pointed to a shared dependency and not to one provider.
- The health check kept answering `200`, because it does not check the database. The load balancer kept sending traffic to an API that could not serve anything.
- 22:31: the on-call engineer started the container by hand. 22:38: error rate back to zero.

## Evidence

- Logs: `Unhandled error` with `connect ECONNREFUSED 10.0.3.12:5432`, thousands per minute, one per request.
- Traces: the database span of every request ended in ERROR right away. Provider spans were not there for most requests, because the failing requests never reached the provider.
- Metrics: 5xx share near 100% on every route. Latency went down instead of up, because failed requests returned in a few milliseconds.
- In the first minute, some requests took up to 5 s: they were waiting for a connection from the pool until the pool's connect timeout.

## Not the cause

- The notification providers: email, SMS and push spans were healthy for the few requests that reached them.
- The deploy: nothing was deployed that day. All errors came from the same `service_version` that had been running for a week.
- Disk space: the database host had 60% free disk.

## Root cause

The Postgres container was created without `restart: unless-stopped`. The maintenance plan assumed it would come back after the reboot, and nobody checked that it did.

## Action items

- Add `restart: unless-stopped` and a healthcheck to the Postgres container. Done.
- Make the API health check run `SELECT 1` against the database, so the load balancer stops sending traffic when the database is down. Done.
- Add a "check the database is accepting connections" step at the end of every host maintenance plan. Done.
- Alert on `up` of the Postgres exporter, so a stopped database fires its own alert before the API errors do. Open.
