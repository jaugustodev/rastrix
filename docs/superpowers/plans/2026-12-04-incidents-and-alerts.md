# Simulated Incidents and Alerts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trigger two distinguishable incidents (SMS outage, slow email) on demand, alert on them in Grafana (Slack + agent webhook), and write their answer keys.

**Architecture:** Two decorators around the notification providers (`TracingProvider` outside, `FaultInjectionProvider` inside), configured per channel from env vars and composed only in `container.ts`. k6 (Docker image) generates load; a shell runner restarts the API with scenario env vars. Grafana alert rules, contact point and policy are provisioned from files; a dependency-free Node stub receives the webhook.

**Tech Stack:** TypeScript (ESM), Express 5, Vitest, `@opentelemetry/api`, Grafana 13 provisioning, k6 (`grafana/k6` image), Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-04-incidents-and-alerts-design.md`

## Global Constraints

- No new npm packages.
- Every injected dependency typed as an interface; concretes only in `demo/src/container.ts`.
- All repo content in English.
- Commits: Conventional Commits, no Claude attribution lines.
- Fault env vars: `FAULT_{EMAIL,SMS,PUSH}_FAILURE_RATE` (0–1), `FAULT_{EMAIL,SMS,PUSH}_EXTRA_LATENCY_MS` (>= 0). Unset = 0.
- Span names: `email.send`, `sms.send`, `push.send`; attributes `notification.channel`, `notification.id`.
- Injected error message: `Injected failure: <channel> provider unavailable`.
- `service.version` from `APP_VERSION` (default `dev`); `deployment.environment.name` from `DEPLOYMENT_ENVIRONMENT` (default `local`).
- Alert thresholds: 5xx share > 5% (2 m window, for 1 m); p95 > 1 s (2 m window, for 1 m); evaluation every 30 s.
- Grafana needs a restart to pick up provisioning changes.

## Review Focus

1. Fault env var set to garbage (`abc`, `1.5`, `-1`) → API refuses to start with a message naming the variable. Test in Task 3.
2. Failure rate `0` with `Math.random()` returning `0` → must NOT fail (strict `<`). Test in Task 2.
3. Provider throws a non-`Error` value → span still ends with status ERROR and the value is rethrown unchanged. Test in Task 1.
4. Idle API (no traffic) → alerts stay Normal, not NoData/Error firing. Covered by rule config in Task 6 (`noDataState: OK`, `execErrState: OK`), checked in Task 8.
5. `SLACK_WEBHOOK_URL` unset → Grafana still starts and the webhook integration still works. Checked in Task 6.

---

### Task 1: TracingProvider decorator

**Files:**
- Create: `demo/src/infra/providers/tracing.provider.ts`
- Test: `demo/test/infra/providers/tracing.provider.test.ts`

**Interfaces:**
- Consumes: `NotificationProvider` (`domain/notification/notification.provider.ts`), `Tracer`, `Span`, `SpanStatusCode` from `@opentelemetry/api`.
- Produces: `class TracingProvider implements NotificationProvider { constructor(inner: NotificationProvider, tracer: Tracer) }`, `channel` = `inner.channel`.

- [ ] **Step 1: Write failing tests** with a fake tracer whose `startActiveSpan(name, options, fn)` calls `fn(fakeSpan)`:
  - `starts a "<channel>.send" span with channel and id attributes` → `startActiveSpan` called with `"sms.send"` and `{ attributes: { "notification.channel": "sms", "notification.id": n.id } }`; inner `send` called with `n`; `span.end` called once.
  - `marks the span as error and rethrows when the provider fails` → inner rejects `new Error("boom")`; `send` rejects with that same error; `span.recordException` called with it; `span.setStatus` called with `{ code: SpanStatusCode.ERROR, message: "boom" }`; `span.end` called once.
  - `rethrows non-Error values unchanged` → inner rejects `"oops"`; rejects with `"oops"`; `setStatus` `{ code: ERROR, message: "oops" }`; `end` once.
  - `uses the inner provider channel` → `channel` equals inner's.
- [ ] **Step 2:** `npx vitest run test/infra/providers/tracing.provider.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement. `try { await inner.send } catch { recordException (only for Error, else String(value)), setStatus, throw } finally { span.end() }`.
- [ ] **Step 4:** Run the test → PASS.
- [ ] **Step 5:** Commit `feat(demo): add provider spans with a tracing decorator`.

### Task 2: FaultInjectionProvider decorator

**Files:**
- Create: `demo/src/infra/providers/fault-injection.provider.ts`
- Modify: `demo/src/shared/config.ts` (export `FaultOptions` type only, used here and in Task 3)
- Test: `demo/test/infra/providers/fault-injection.provider.test.ts`

**Interfaces:**
- Produces: `interface FaultOptions { failureRate: number; extraLatencyMs: number }` in `shared/config.ts`; `class FaultInjectionProvider implements NotificationProvider { constructor(inner: NotificationProvider, options: FaultOptions) }`.

- [ ] **Step 1: Write failing tests** (fake timers, `vi.spyOn(Math, "random")`):
  - `passes through when no faults are configured` → options `{0,0}`, inner called, resolves.
  - `fails when the random draw is below the failure rate` → rate `0.8`, random `0.79` → rejects `"Injected failure: sms provider unavailable"`, inner NOT called.
  - `does not fail when the random draw equals the failure rate` → rate `0.8`, random `0.8` → inner called.
  - `never fails with a failure rate of 0` → rate `0`, random `0` → inner called.
  - `waits the extra latency before calling the provider` → latency `3000`; after 2999 ms inner not called; after 1 more ms inner called.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement: sleep with `setTimeout` if `extraLatencyMs > 0`; then `Math.random() < failureRate` → throw; else `inner.send`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(demo): add fault injection provider decorator`.

### Task 3: Fault config from env vars

**Files:**
- Modify: `demo/src/shared/config.ts`
- Test: `demo/test/shared/config.test.ts`

**Interfaces:**
- Produces: `type FaultConfig = Record<Channel, FaultOptions>`; `function loadFaultConfig(env: NodeJS.ProcessEnv): FaultConfig`; `config.faults: FaultConfig`.

- [ ] **Step 1: Write failing tests:**
  - `defaults every channel to no faults` → `loadFaultConfig({})` equals `{ email: {0,0}, sms: {0,0}, push: {0,0} }`.
  - `reads failure rate and extra latency per channel` → `{ FAULT_SMS_FAILURE_RATE: "0.8", FAULT_EMAIL_EXTRA_LATENCY_MS: "3000" }` → sms rate 0.8, email latency 3000, others 0.
  - `rejects a failure rate outside 0..1` → `"1.5"` and `"-0.1"` throw `/FAULT_SMS_FAILURE_RATE/`.
  - `rejects a non-numeric value` → `FAULT_PUSH_EXTRA_LATENCY_MS: "abc"` throws `/FAULT_PUSH_EXTRA_LATENCY_MS/`.
  - `rejects a negative latency` → `"-1"` throws.
  - `treats an empty string as unset` → `""` → 0.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; iterate over `CHANNELS` from the entity module; error text `Invalid <VAR>: "<value>" (expected ...)`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(demo): read fault injection settings from env vars`.

### Task 4: Wire decorators, deploy version and compose env

**Files:**
- Modify: `demo/src/container.ts`, `demo/src/infra/observability/otel.ts`, `demo/docker-compose.yml`, `demo/.env.example`

- [ ] **Step 1:** In `container.ts`, wrap each provider: `new TracingProvider(new FaultInjectionProvider(new EmailProvider(logger), config.faults.email), tracer)` with `tracer = trace.getTracer("rastrix-demo")`.
- [ ] **Step 2:** In `otel.ts`, `ATTR_SERVICE_VERSION: process.env.APP_VERSION ?? "dev"` and `"deployment.environment.name": process.env.DEPLOYMENT_ENVIRONMENT ?? "local"`.
- [ ] **Step 3:** In `demo/docker-compose.yml` add `APP_VERSION: ${APP_VERSION:-dev}` and the six `FAULT_*: ${FAULT_*:-0}`; document them in `.env.example`.
- [ ] **Step 4:** `npm run typecheck && npm test` → all pass (existing e2e tests must still pass with zero faults).
- [ ] **Step 5:** `docker compose up -d --build`, send one SMS, confirm in Tempo a `sms.send` child span under `POST /notifications`, and `target_info{service_version="dev"}` in Mimir.
- [ ] **Step 6:** Commit `feat(demo): compose fault injection and tracing, expose deploy version`.

### Task 5: Load generator and scenario runner

**Files:**
- Create: `load/baseline.js`, `load/run.sh`, `load/README.md`

**Interfaces:**
- Produces: `load/run.sh <baseline|sms-outage|email-slow>`; env `WARMUP` (default `1m`), `FAULT_DURATION` (default `5m`), `BASE_URL` (default `http://host.docker.internal:3000`).

- [ ] **Step 1:** `baseline.js`: `constant-arrival-rate` scenario, `rate` from `RATE` env (default 10/s), `duration` from `DURATION`; each iteration picks one of: email send, sms send, push send, get by id of a created notification, list (weights 3/3/3/1/1). Thresholds: none that fail the run (it is used for incidents too).
- [ ] **Step 2:** `run.sh`: `set -euo pipefail`; for the scenario set fault env + `APP_VERSION` (`baseline`: `v-good`; `sms-outage`: `v-bad-sms`; `email-slow`: `v-slow-email`); run k6 for `WARMUP` with no faults, restart the API (`docker compose -f demo/docker-compose.yml up -d`) with faults, run k6 for `FAULT_DURATION`, then restore (restart with no faults, `APP_VERSION=v-good`). `trap` restores normal on Ctrl+C.
- [ ] **Step 3:** `bash load/run.sh baseline` with `WARMUP=10s FAULT_DURATION=20s` → k6 summary printed, `http_req_failed` near 0.
- [ ] **Step 4:** Commit `feat(load): add k6 baseline load and scenario runner`.

### Task 6: Alert rules, contact point, agent stub

**Files:**
- Create: `observability/grafana/provisioning/alerting/rules.yaml`, `contact-points.yaml`, `policies.yaml`, `observability/agent-stub/server.mjs`, `observability/.env.example`
- Modify: `observability/docker-compose.yml`, `observability/grafana/dashboards/demo-api.json`

- [ ] **Step 1:** `server.mjs`: `node:http` on port 8080; `POST /alerts` → parse JSON, log one line per alert `{status, alertname, labels, values, startsAt}` plus the raw payload; respond 200. `GET /health` → 200.
- [ ] **Step 2:** Compose: service `agent-stub` (`node:26-alpine`, `command: ["node", "/app/server.mjs"]`, port `8081:8080`); Grafana gets `SLACK_WEBHOOK_URL: ${SLACK_WEBHOOK_URL:-}` and `GF_UNIFIED_ALERTING_MIN_INTERVAL` left default.
- [ ] **Step 3:** `rules.yaml`: folder `Rastrix`, group `demo-api`, interval `30s`, two rules (thresholds from Global Constraints), each a Mimir query (A) + threshold expression (B), `for: 1m`, `noDataState: OK`, `execErrState: OK`, labels `severity`, annotations `summary`, `description`, `__dashboardUid__: rastrix-demo-api`, `__panelId__` (11 for 5xx, 1 for p95).
- [ ] **Step 4:** `contact-points.yaml`: contact point `rastrix` with a `webhook` integration (`http://agent-stub:8080/alerts`) and a `slack` integration (`url: $SLACK_WEBHOOK_URL`). Check Grafana starts with the var empty; if the Slack integration breaks startup when empty, keep Slack in a separate file documented in `.env.example`.
- [ ] **Step 5:** `policies.yaml`: receiver `rastrix`, `group_by: [alertname, http_route]`, `group_wait: 10s`, `group_interval: 1m`, `repeat_interval: 1h`.
- [ ] **Step 6:** Dashboard: add panel **HTTP 5xx rate by version** (HTTP row) using the `target_info` join; legend `{{service_version}}`.
- [ ] **Step 7:** `docker compose up -d` in `observability/`, restart Grafana; Alerting → Alert rules lists both rules as Normal; contact point test from the UI reaches the stub (`docker logs` shows the payload).
- [ ] **Step 8:** Commit `feat(observability): provision alert rules, contact point and agent webhook stub`.

### Task 7: Answer keys and docs

**Files:**
- Create: `eval/scenarios/sms-outage.yaml`, `eval/scenarios/email-slow.yaml`
- Modify: `observability/README.md`, `demo/README.md` (if present) / root `README.md` section on scenarios

- [ ] **Step 1:** YAML fields: `id`, `title`, `description`, `trigger` (`command`, `env`, `app_version`), `root_cause`, `expected_alerts`, `expected_evidence.metrics[]` (`query`, `expectation`), `expected_evidence.traces[]`, `expected_evidence.logs[]`, `not_the_cause[]`.
- [ ] **Step 2:** Docs: how to run scenarios, how to set `SLACK_WEBHOOK_URL`, where alerts arrive.
- [ ] **Step 3:** Commit `docs: add scenario answer keys and alerting docs`.

### Task 8: End-to-end verification and release

- [ ] **Step 1:** `bash load/run.sh sms-outage` → within ~3 min of the fault, **High HTTP 5xx error rate** firing for `POST /notifications`; stub logs it; Tempo shows `sms.send` spans with error; version panel shows errors on `v-bad-sms`; after restore the alert resolves.
- [ ] **Step 2:** `bash load/run.sh email-slow` → **High HTTP p95 latency** firing; Tempo shows ~3 s inside `email.send`.
- [ ] **Step 3:** Baseline traffic alone → no alert.
- [ ] **Step 4:** PR, merge by the user, release `v0.5.0`.
