#!/usr/bin/env bash
# Runs one incident scenario against the demo API:
#   1. WARMUP of normal traffic (healthy version)
#   2. restart the API with the scenario's faults and version, FAULT_DURATION of traffic
#   3. restart the API back to normal, RECOVERY of traffic (alerts resolve)
#
# Usage: bash load/run.sh <baseline|sms-outage|email-slow>
# Env:   WARMUP (1m), FAULT_DURATION (5m), RECOVERY (2m), RATE (10 req/s),
#        BASE_URL (http://host.docker.internal:3000, as seen from the k6 container)
set -euo pipefail

SCENARIO="${1:-}"
WARMUP="${WARMUP:-1m}"
FAULT_DURATION="${FAULT_DURATION:-5m}"
RECOVERY="${RECOVERY:-2m}"
RATE="${RATE:-10}"
BASE_URL="${BASE_URL:-http://host.docker.internal:3000}"
GOOD_VERSION="v-good"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT/demo/docker-compose.yml"
FAULT_VARS=(FAULT_EMAIL_FAILURE_RATE FAULT_EMAIL_EXTRA_LATENCY_MS FAULT_SMS_FAILURE_RATE
  FAULT_SMS_EXTRA_LATENCY_MS FAULT_PUSH_FAILURE_RATE FAULT_PUSH_EXTRA_LATENCY_MS)

case "$SCENARIO" in
  baseline)   SCENARIO_ENV=();                                 SCENARIO_VERSION="$GOOD_VERSION" ;;
  sms-outage) SCENARIO_ENV=(FAULT_SMS_FAILURE_RATE=0.8);       SCENARIO_VERSION="v-bad-sms" ;;
  email-slow) SCENARIO_ENV=(FAULT_EMAIL_EXTRA_LATENCY_MS=3000); SCENARIO_VERSION="v-slow-email" ;;
  *)
    echo "Usage: bash load/run.sh <baseline|sms-outage|email-slow>" >&2
    exit 1
    ;;
esac

log() { echo "[$(date +%H:%M:%S)] $*"; }

# Restart the API with the given version and env vars (all faults reset to 0 first).
deploy() {
  local version="$1"
  shift
  log "Deploying API version=$version ${*:-(no faults)}"
  (
    for var in "${FAULT_VARS[@]}"; do export "$var=0"; done
    for pair in "$@"; do export "${pair?}"; done
    export APP_VERSION="$version"
    docker compose -f "$COMPOSE_FILE" up -d --build --quiet-pull >/dev/null 2>&1
  )
  for _ in $(seq 1 60); do
    curl -sf "http://localhost:3000/health" >/dev/null && return 0
    sleep 1
  done
  echo "API did not become healthy" >&2
  exit 1
}

# Run k6 (Docker image) for the given duration.
load() {
  local duration="$1"
  log "Load: $RATE req/s for $duration"
  docker run --rm -i \
    -e BASE_URL="$BASE_URL" -e RATE="$RATE" -e DURATION="$duration" \
    grafana/k6:2.4.0 run --quiet - <"$ROOT/load/baseline.js"
}

restore() {
  log "Restoring normal version"
  deploy "$GOOD_VERSION"
}

log "Scenario: $SCENARIO"
deploy "$GOOD_VERSION"
load "$WARMUP"

if [ "$SCENARIO" = "baseline" ]; then
  log "Done (baseline has no fault phase)"
  exit 0
fi

trap restore EXIT
deploy "$SCENARIO_VERSION" "${SCENARIO_ENV[@]}"
load "$FAULT_DURATION"

trap - EXIT
restore
load "$RECOVERY"
log "Done"
