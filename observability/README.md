# Observability stack

Local Grafana LGTM stack for development: **L**oki (logs), **G**rafana (UI), **T**empo (traces), **M**imir (metrics), with **Grafana Alloy** as the OpenTelemetry collector.

```
app --OTLP--> Alloy --> Tempo (traces) --span metrics--> Mimir
                    --> Mimir (metrics)
                    --> Loki  (logs)
Grafana queries Tempo, Mimir and Loki
```

Not for production: no auth, single replica, filesystem storage.

## Run

```bash
cd observability
docker compose up -d
```

Loki and Mimir take ~30s to become ready.

## Ports

| Service | URL | Use |
|---------|-----|-----|
| Grafana | http://localhost:3001 | UI (anonymous admin, no login) |
| Alloy | `localhost:4317` (gRPC), `localhost:4318` (HTTP) | Send OTLP here |
| Alloy UI | http://localhost:12345 | Pipeline graph and debug |
| Tempo | http://localhost:3200 | Traces API |
| Mimir | http://localhost:9009 | Metrics API (Prometheus-compatible at `/prometheus`) |
| Loki | http://localhost:3100 | Logs API |

## Check it works

```bash
curl localhost:3100/ready   # Loki
curl localhost:3200/ready   # Tempo
curl localhost:9009/ready   # Mimir
```

In Grafana, go to **Connections → Data sources**. Mimir, Tempo and Loki are already provisioned and linked (trace → logs, trace → metrics, log → trace).

## Send telemetry from the demo API

The demo uses OpenTelemetry auto-instrumentation (`demo/src/infra/observability/otel.ts`): HTTP/Express traces, HTTP and Node runtime metrics, and `pino` logs, all sent via OTLP to Alloy.

```bash
cd demo
npm run dev                 # local: sends to http://localhost:4318
docker compose up --build   # container: sends to http://host.docker.internal:4318
```

Call `curl localhost:3000/health` a few times, then open the **Rastrix Demo API** dashboard in Grafana (provisioned from `grafana/dashboards/`). Metrics are exported every 5s (`OTEL_METRIC_EXPORT_INTERVAL`).

## Alerts

Grafana alerting is provisioned from `grafana/provisioning/alerting/`:

| File | What it defines |
|---|---|
| `rules.yaml` | Folder **Rastrix**, group **demo-api** (evaluated every 30s): **High HTTP 5xx error rate** (> 5% per route over 2m, for 1m) and **High HTTP p95 latency** (> 1s per route over 2m, for 1m) |
| `contact-points.yaml` | Contact point **rastrix** with two integrations: a webhook to the agent stub and Slack |
| `policies.yaml` | Every alert goes to **rastrix**, grouped by alert name and route |

Both rules stay quiet when the API has no traffic (`noDataState: OK`). They are linked to dashboard panels, so their state shows on the graphs.

### Agent stub

`agent-stub` (http://localhost:8081) stands in for the Rastrix agent: it receives the alert webhook on `POST /alerts` and only logs it.

```bash
docker compose logs -f agent-stub
```

### Slack

Create a Slack app with an **Incoming Webhook**, then:

```bash
cp .env.example .env   # set SLACK_WEBHOOK_URL
docker compose up -d   # recreates Grafana with the new value
```

Without `SLACK_WEBHOOK_URL`, the Slack integration posts to the agent stub (`POST /slack`), which logs the message Slack would show.

### Trigger alerts

Run an incident scenario from the repo root (see [`load/README.md`](../load/README.md)):

```bash
bash load/run.sh sms-outage   # fires High HTTP 5xx error rate
bash load/run.sh email-slow   # fires High HTTP p95 latency
```

Grafana does not reload provisioned files by itself on every setup: after changing a file here, run `docker compose restart grafana`.

## Stop

```bash
docker compose down      # keep data
docker compose down -v   # delete data volumes
```
