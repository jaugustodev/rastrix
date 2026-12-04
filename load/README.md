# Load and incident scenarios

Traffic for the demo API with [k6](https://k6.io), run from the `grafana/k6` Docker image (nothing to install).

## Requirements

- The observability stack running (`cd observability && docker compose up -d`).
- Docker. The script starts and restarts the demo API itself (`demo/docker-compose.yml`).

## Run

```bash
bash load/run.sh baseline     # normal traffic only
bash load/run.sh sms-outage   # scenario 1: many 5xx errors
bash load/run.sh email-slow   # scenario 2: slow API
```

Each incident run has three phases:

| Phase | Default | API version | Faults |
|---|---|---|---|
| Warmup | `WARMUP=1m` | `v-good` | none |
| Incident | `FAULT_DURATION=5m` | scenario version | scenario faults |
| Recovery | `RECOVERY=2m` | `v-good` | none |

Other settings: `RATE` (iterations per second, default `10`), `BASE_URL` (as seen from the k6 container, default `http://host.docker.internal:3000`).
If you stop the script with Ctrl+C during the incident phase, it restores the normal version.

## Scenarios

| Scenario | Fault | Version | Expected alert |
|---|---|---|---|
| `sms-outage` | `FAULT_SMS_FAILURE_RATE=0.8` | `v-bad-sms` | High HTTP 5xx error rate |
| `email-slow` | `FAULT_EMAIL_EXTRA_LATENCY_MS=3000` | `v-slow-email` | High HTTP p95 latency |

The root cause and the expected evidence of each scenario are in [`eval/scenarios/`](../eval/scenarios).

## Fault injection

The API reads these env vars at startup (unset or `0` means no fault):

| Variable | Meaning |
|---|---|
| `FAULT_<CHANNEL>_FAILURE_RATE` | Chance from 0 to 1 that a send fails; the API returns `502` |
| `FAULT_<CHANNEL>_EXTRA_LATENCY_MS` | Delay added before every send |

`<CHANNEL>` is `EMAIL`, `SMS` or `PUSH`. Example without the script:

```bash
FAULT_SMS_FAILURE_RATE=0.8 APP_VERSION=v-bad-sms docker compose -f demo/docker-compose.yml up -d
```
