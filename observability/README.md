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

## Stop

```bash
docker compose down      # keep data
docker compose down -v   # delete data volumes
```
