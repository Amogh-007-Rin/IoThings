# IoThings local infrastructure

The `docker` module defines the local data and messaging layer. It is isolated
from application code so infrastructure can be started, inspected, and reset
independently.

## Contents

- [Services](#services)
- [Start infrastructure](#start-infrastructure)
- [Start the complete application](#start-the-complete-application)
- [Replica-set connection strings](#replica-set-connection-strings)
- [Mosquitto](#mosquitto)
- [Useful operations](#useful-operations)
- [Manual Compose bootstrap](#manual-compose-bootstrap)

## Services

| Service         | Image                   | Host port | Purpose                    |
| --------------- | ----------------------- | --------- | -------------------------- |
| `mongo1`        | `mongo:8.0`             | `27017`   | Priority-2 replica member  |
| `mongo2`        | `mongo:8.0`             | `27018`   | Replica member             |
| `mongo3`        | `mongo:8.0`             | `27019`   | Replica member             |
| `mosquitto`     | `eclipse-mosquitto:2.0` | `1883`    | MQTT broker                |
| `mongo-express` | `mongo-express:1.0.2-20-alpine3.19` | `8081` | Optional database browser |
| `replica-init`  | `mongo:8.0`             | —         | Optional bootstrap profile |

MongoDB data is stored in named volumes `mongo1_data`, `mongo2_data`, and
`mongo3_data`. Mosquitto persistence is stored in `mosquitto_data`.

## Start infrastructure

From the repository root:

```bash
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml ps
```

The supported project bootstrap is:

```bash
bash scripts/setup-local.sh
```

It starts Compose services, waits for all MongoDB health checks, verifies
Mosquitto, initialises or repairs `rs0`, and creates the local schema. It is
safe to run while containers are already running. The root
`docker-compose.yml` is a compatibility entry point that includes this file.

## Start the complete application

From the repository root, build and start every application component with one
command:

```bash
docker compose up -d --build
```

The root stack adds these services to the infrastructure defined here:

| Service            | Image                       | Lifecycle    | Purpose                                        |
| ------------------ | --------------------------- | ------------ | ---------------------------------------------- |
| `application-init` | `mongo:8.0`                 | One-shot     | Replica set, schema, indexes, and seed devices |
| `server`           | `server/Dockerfile`         | Long-running | API, authentication, MQTT ingestion, WebSocket |
| `client`           | `client/Dockerfile` + Nginx | Long-running | Production React bundle                        |
| `history-seeder`   | `scripts/Dockerfile`        | One-shot     | Inserts configurable history records           |
| `simulation`       | `scripts/Dockerfile`        | Long-running | Publishes live MQTT sensor events              |

Startup order is deliberate: MongoDB health checks complete before
`application-init`; the API waits for successful initialization; and the client
and simulator wait for a healthy API. Inspect the stack with:

```bash
docker compose ps
docker compose logs -f server simulation
```

The client is available at `http://localhost:8080`, the API at
`http://localhost:3001`, Swagger at `http://localhost:3001/swagger`, and Mongo
Express at `http://localhost:8081`.

Build-time and runtime values can be overridden without editing Compose:

```bash
JWT_SECRET='use-a-long-random-secret' \
VITE_API_URL='http://localhost:3001' \
HISTORY_COUNT=10000 \
docker compose up -d --build
```

The default client build points at the host API URL because the browser loads
the UI from the host. Container-to-container traffic uses Compose DNS names
such as `server`, `mongo1`, and `mosquitto`.

## Replica-set connection strings

Host applications use the published ports:

```text
mongodb://localhost:27017,localhost:27018,localhost:27019/iothings_db?replicaSet=rs0&w=majority&readPreference=primaryPreferred
```

The project bootstrap resolves the current Docker bridge addresses and passes
them to the initializer:

```text
<mongo1-bridge-ip>:27017
<mongo2-bridge-ip>:27018
<mongo3-bridge-ip>:27019
```

The initializer compares the persisted members with the current addresses and
repairs stale members when a writable node is available. This matters after
containers are recreated because Docker bridge IPs can be reassigned. The
repair does not delete application data.

## Mosquitto

Development configuration lives at
`docker/mosquitto/config/mosquitto.conf`. It enables port `1883`, anonymous
local connections, persistent broker storage, and logs to standard output.
Production deployments should add authentication, TLS, topic authorization, and
restricted network access.

## Useful operations

```bash

# Follow service logs

docker compose -f docker/docker-compose.yml logs -f mongo1
docker compose -f docker/docker-compose.yml logs -f mosquitto

# Stop services while preserving named volumes

docker compose -f docker/docker-compose.yml down

# Show service and health state

docker compose -f docker/docker-compose.yml ps
```

To intentionally remove local database and broker data:

```bash
docker compose -f docker/docker-compose.yml down -v
```

Use `down -v` only when a clean development environment is explicitly
required.

## Manual Compose bootstrap

On a standard Docker Engine, the profile initializer can also be used:

```bash
docker compose -f docker/docker-compose.yml --profile bootstrap run --rm replica-init
```

The project script remains preferred because it handles health waits, current
bridge endpoints, idempotent member repair, schema creation, indexes, and seed
devices in one repeatable command.
