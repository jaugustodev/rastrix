# Simulated incidents and alerts (roadmap Phases 3 + 4)

Date: 2026-12-04
Status: approved (the user asked to go straight from spec to plan to implementation)

## Intent

Rastrix is an agent that investigates incidents by reading metrics, then traces, then logs.
To build and evaluate that agent we first need **incidents we can trigger on demand**, which:

1. look different from each other in the telemetry (so the agent has to reason, not guess),
2. fire a **real alert** (the alert is what will start an investigation in Phase 7),
3. have a written **answer key** (root cause + expected evidence) for the evaluation in Phase 8.

Phases 3 (simulated incidents) and 4 (alerts) of the roadmap are merged into one piece of work
because an incident without its alert is not useful to the agent.

## Goals

- Provider calls show up as their own spans in traces.
- Failures and slowness can be turned on **per channel** without touching business code.
- Traces and metrics carry the deployed version (`service.version`) for the "bad deploy" story.
- Normal traffic and two incident scenarios run with one command each.
  - **Scenario 1, SMS outage:** 80% of SMS sends fail, so `POST /notifications` returns many 502s.
  - **Scenario 2, slow email:** email sends take +3 s, so p95 latency of `POST /notifications` rises.
- Grafana alert rules (provisioned as files) fire for both scenarios.
- Alerts go to Slack and to a webhook that stands in for the future agent (it only logs the payload).
- Each scenario has an answer key in `eval/scenarios/*.yaml`.

## Non-goals

- Postgres and the "database down" scenario (Phase 5).
- The real agent (Phase 7) or evaluation runs (Phase 8).
- Memory leak, blocked event loop, slow list (later ideas).
- A runtime "chaos" HTTP endpoint. The roadmap decided faults come from env vars.

## Anti-goals

- Fault injection code mixed into the providers or the use case.
- Alerts that also fire on healthy baseline traffic (noisy alerts teach the agent nothing).
- Secrets (Slack webhook URL) committed to the repo.

## Constraints

- TypeScript, Express 5, ESM, Vitest, existing clean-architecture layers.
- Every injected dependency typed as an interface; concretes only in `container.ts`.
- No new npm packages. k6 runs from the official `grafana/k6` Docker image (k6 is named in the roadmap).
- Everything local with Docker Compose. Grafana provisioning reads files from the repo.
- Grafana does not hot-reload provisioned files on this Windows setup; a restart is needed after changes.

## Approaches considered

| Approach | Trade-off | Picked |
|---|---|---|
| **Decorators around providers** (`TracingProvider`, `FaultInjectionProvider`) composed in `container.ts` | One class per concern, providers untouched, easy to unit test. One more layer to read. | **Yes** |
| Add spans and fault checks inside each provider | Fewer classes, but the same code three times and fault logic in "real" providers. | No |
| Runtime chaos endpoint (`POST /admin/faults`) | No restart to switch scenario, but a new route and state the roadmap ruled out. | No |

For alert delivery:

| Approach | Trade-off | Picked |
|---|---|---|
| **One contact point with two integrations (webhook + Slack)**, Slack URL from env | Both receivers get every alert; one policy. Needs a Slack URL to be set. | **Yes** |
| Separate contact points + nested policies | More flexible routing; not needed yet (routing per alert type is Phase 7.10). | No |

## Design

### 1. Provider spans (`TracingProvider`)

- `infra/providers/tracing.provider.ts`: `TracingProvider implements NotificationProvider`, wraps another provider.
- `send()` runs inside `tracer.startActiveSpan("<channel>.send")` with attributes
  `notification.channel` and `notification.id`.
- On error: `span.recordException(error)`, status `ERROR`, rethrow. Always `span.end()`.
- The `Tracer` comes from `@opentelemetry/api` and is injected (constructor), so tests use a fake.

### 2. Fault injection (`FaultInjectionProvider`)

- `infra/providers/fault-injection.provider.ts`: `FaultInjectionProvider implements NotificationProvider`.
- Options: `failureRate` (0 to 1) and `extraLatencyMs` (>= 0).
- `send()`: wait `extraLatencyMs` (if > 0), then if `Math.random() < failureRate` throw
  `Error("Injected failure: <channel> provider unavailable")`, else call the inner provider.
- Config in `shared/config.ts`, per channel, from env vars:
  `FAULT_EMAIL_FAILURE_RATE`, `FAULT_EMAIL_EXTRA_LATENCY_MS`, same for `SMS` and `PUSH`.
  Unset means 0. Invalid values throw at startup with a clear message.
- Composition in `container.ts`: `TracingProvider(FaultInjectionProvider(EmailProvider))`.
  Tracing is outermost, so injected latency and failures appear inside the provider span.

### 3. Deploy version in telemetry

- `otel.ts`: `service.version` from `APP_VERSION` (default `dev`),
  `deployment.environment.name` from `DEPLOYMENT_ENVIRONMENT` (default `local`).
- `demo/docker-compose.yml` passes `APP_VERSION` and the `FAULT_*` vars through from the shell
  (`${VAR:-default}`), so scripts can restart the API with a new version and faults.
- Metrics get the version through the standard `target_info` join in PromQL:
  `... * on (job, instance) group_left (service_version) target_info`.
- New dashboard panel: **HTTP 5xx rate by version**.

### 4. Load and scenarios (`load/`)

- `load/baseline.js` (k6): mixed traffic, sends on all three channels + get + list,
  constant arrival rate, duration from `DURATION` env.
- `load/run.sh <scenario>`: restarts the API with the scenario env vars and a new `APP_VERSION`,
  runs k6 in Docker against `host.docker.internal:3000`, then restarts the API back to normal.
  - `baseline`: no faults.
  - `sms-outage`: `FAULT_SMS_FAILURE_RATE=0.8`, `APP_VERSION=<version>-bad`.
  - `email-slow`: `FAULT_EMAIL_EXTRA_LATENCY_MS=3000`.
- Each run: about 1 min of healthy traffic, 5 min with the fault, then back to normal.

### 5. Alerts (Grafana provisioning)

- `observability/grafana/provisioning/alerting/`:
  - `rules.yaml`, folder **Rastrix**, group **demo-api**, evaluated every 30 s:
    - **High HTTP 5xx error rate**: 5xx share per route > 5% over 2 m, for 1 m. Label `severity=critical`.
    - **High HTTP p95 latency**: p95 per route > 1 s over 2 m, for 1 m. Label `severity=warning`.
    - "No data" and "error" states do not fire (quiet when the API is idle).
    - Rules link to their dashboard panels (`__dashboardUid__`, `__panelId__`) so alert state shows on the graphs.
  - `contact-points.yaml`: contact point **rastrix** with a webhook integration
    (`http://agent-stub:8080/alerts`) and a Slack integration (URL from `SLACK_WEBHOOK_URL`).
  - `policies.yaml`: default policy sends everything to **rastrix**, grouped by `alertname` and `http_route`.
- `observability/agent-stub/server.mjs`: tiny `node:http` server (no deps) that logs each alert
  payload as JSON. Runs as `agent-stub` in the observability compose with `node:26-alpine`.
- `observability/.env.example` documents `SLACK_WEBHOOK_URL`; the real `.env` is git-ignored.

### 6. Answer keys (`eval/scenarios/`)

One YAML per scenario: `id`, `description`, `trigger` (env vars, version), `root_cause`,
`expected_alerts`, `expected_evidence` (metrics with PromQL, traces with span names/status,
logs with messages), `not_the_cause` (red herrings to rule out).

## Left to the builder

- Exact k6 rates and thresholds (keep baseline well under any alert threshold).
- Wording of alert summaries/descriptions and Slack message template (keep it short, include route and value).
- Whether `TracingProvider` also records the provider duration (the use case already does; not needed).

## Done when

- `npm test` and typecheck pass, with unit tests for both decorators and the fault config.
- `load/run.sh baseline` shows steady healthy traffic and no alerts.
- `load/run.sh sms-outage` fires **High HTTP 5xx error rate**; the webhook stub logs it;
  traces show failing `sms.send` spans; the version panel shows the errors on the bad version.
- `load/run.sh email-slow` fires **High HTTP p95 latency**; traces show time inside `email.send`.
- Slack receives both alerts once `SLACK_WEBHOOK_URL` is set.
- Release `v0.5.0` (covers old Phases 3 and 4).
