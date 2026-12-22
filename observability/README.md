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

The demo uses OpenTelemetry auto-instrumentation (`demo/backend/src/infra/observability/otel.ts`): HTTP/Express traces, HTTP and Node runtime metrics, and `pino` logs, all sent via OTLP to Alloy.

```bash
cd demo/backend
npm run dev:api             # local: sends to http://localhost:4318
docker compose up --build   # container: sends to http://host.docker.internal:4318
```

Call `curl localhost:3000/notifications` a few times, then open the **Rastrix Demo API** dashboard in Grafana (provisioned from `grafana/dashboards/`). Metrics are exported every 5s (`OTEL_METRIC_EXPORT_INTERVAL`).

## Stop

```bash
docker compose down      # keep data
docker compose down -v   # delete data volumes
```
