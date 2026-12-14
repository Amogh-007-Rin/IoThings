#!/usr/bin/env bash
set -Eeuo pipefail

on_error() {
  local exit_code=$?
  echo "[IoThings bootstrap] failed on line ${BASH_LINENO[0]} with exit code ${exit_code}." >&2
  echo "[IoThings bootstrap] inspect Docker with: docker compose -f docker/docker-compose.yml ps" >&2
  exit "$exit_code"
}
trap on_error ERR

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
compose_file="$project_root/docker/docker-compose.yml"

container_id() {
  local service="$1"
  docker compose -f "$compose_file" ps -q "$service" | tr -d '[:space:]'
}

docker compose -f "$compose_file" up -d

for service in mongo1 mongo2 mongo3 mosquitto; do
  container="$(container_id "$service")"
  if [[ -z "$container" ]] || ! docker inspect "$container" >/dev/null 2>&1; then
    echo "[IoThings bootstrap] expected container for service $service was not created." >&2
    exit 1
  fi
done

for service in mongo1 mongo2 mongo3; do
  container="$(container_id "$service")"
  ready=false
  for attempt in {1..30}; do
    health="$(docker inspect --format '{{.State.Health.Status}}' "$container" 2>/dev/null || true)"
    if [[ "$health" == "healthy" ]]; then
      ready=true
      break
    fi
    sleep 1
  done
  if [[ "$ready" != true ]]; then
    echo "[IoThings bootstrap] $container did not become healthy." >&2
    docker inspect --format '{{.State.Status}} {{.State.Health.Status}}' "$container" >&2 || true
    exit 1
  fi
done

mosquitto_container="$(container_id mosquitto)"
if ! docker inspect --format '{{.State.Running}}' "$mosquitto_container" | grep -qx true; then
  echo "[IoThings bootstrap] iothings-mosquitto is not running." >&2
  exit 1
fi

mongo1_container="$(container_id mongo1)"
mongo2_container="$(container_id mongo2)"
mongo3_container="$(container_id mongo3)"

docker cp "$project_root/scripts/init-replica.js" "$mongo1_container:/tmp/init-replica.js"

mongo1_ip="$(docker inspect "$mongo1_container" --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' | tr -d '[:space:]')"
mongo2_ip="$(docker inspect "$mongo2_container" --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' | tr -d '[:space:]')"
mongo3_ip="$(docker inspect "$mongo3_container" --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' | tr -d '[:space:]')"
if [[ -z "$mongo1_ip" || -z "$mongo2_ip" || -z "$mongo3_ip" ]]; then
  echo "[IoThings bootstrap] unable to resolve MongoDB container IPs." >&2
  exit 1
fi
replica_hosts="$mongo1_ip:27017,$mongo2_ip:27018,$mongo3_ip:27019"

initialized=false
for attempt in {1..5}; do
  if docker exec -e "REPLICA_HOSTS=$replica_hosts" "$mongo1_container" \
    mongosh --quiet --port 27017 /tmp/init-replica.js; then
    initialized=true
    break
  fi
  echo "[IoThings bootstrap] replica initialization attempt $attempt failed; retrying..." >&2
  sleep 2
done
if [[ "$initialized" != true ]]; then
  echo "[IoThings bootstrap] MongoDB replica-set initialization failed after retries." >&2
  exit 1
fi

echo "IoThings infrastructure is ready. Replica members: $replica_hosts"
