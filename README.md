# IoThings Home Automation Platform

IoThings is a full-stack home-automation observability platform for the Modern
Data Stores & Data Protection project. It ingests live sensor events over MQTT,
persists telemetry in MongoDB, exposes analytics and privacy APIs, and presents
the system through a responsive React dashboard or an optional Tauri desktop
shell.

## Contents

- [Capabilities](#capabilities)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Full Docker stack](#full-docker-stack)
- [Dashboard pages](#dashboard-pages)
- [API summary](#api-summary)
- [Quality and security](#quality-and-security)
- [Documentation](#documentation)

## Repository map

```text
Modern-Databases/
├── client/                  React + TypeScript + Vite + Tauri application
├── server/                  Elysia API, authentication, MQTT ingestion
├── docker/                  MongoDB, Mosquitto, and local infrastructure
├── scripts/                 Bootstrap, simulator, and history seeder
├── architecture/            Database and system design artefacts
├── project-specification/   Module-level implementation notes
├── project-specifications/  Execution roadmap and technical requirements
├── agents/                  Agent reports and specification material
└── miscellaneous/           MongoDB shell and supporting development notes
```

## Capabilities

- HTTP-only JWT sessions, password accounts, optional Google/GitHub/Discord OAuth,
  and password reset flows.
- MQTT QoS 1 ingestion for eleven sensor types and rich sensor events.
- MongoDB replica-set persistence with targeted indexes and 90-day TTL retention.
- Device-type, sensor, event, room, status, and hourly analytics.
- Live critical alerts and WebSocket telemetry updates.
- Replica-set health diagnostics and MongoDB query tooling.
- GDPR Article 15 export and Article 17 erasure controls.
- Responsive dashboard navigation, charts, tables, light/dark themes, and Tauri
  desktop packaging.

## Architecture

```text
Sensor simulator / edge device
          │  iothings/{homeId}/{deviceId}/telemetry
          ▼
    Mosquitto broker
          │
          ▼
 Elysia API + MQTT consumer ───── WebSocket /ws/telemetry
          │                              │
          ▼                              ▼
 MongoDB replica set                 React dashboard
 telemetry + alerts                 browser or Tauri shell
```

The server validates incoming telemetry, stores it, creates an urgent alert for
critical events, and broadcasts updates for the relevant home. The client loads
initial REST data, refreshes it periodically, and applies WebSocket updates
immediately.

## Prerequisites

- [Bun](https://bun.sh/)
- Docker with Docker Compose
- Rust and Tauri system dependencies for desktop builds
- Free local ports `3001`, `5173`, `1883`, `27017`, `27018`, `27019`,
  and optionally `8081`

## Quick start

Install dependencies:

```bash
(cd scripts && bun install)
(cd server && bun install)
(cd client && bun install)
```

Start and initialise infrastructure:

```bash
bash scripts/setup-local.sh
```

This idempotent command starts MongoDB and Mosquitto, waits for health checks,
initialises or repairs `rs0`, creates collections and indexes, and seeds the
example home and devices. It can be run while containers are already running.

Configure and start the API:

```bash
cp server/.env.example server/.env

# Set a strong JWT_SECRET in server/.env

(cd server && bun run dev)
```

The API is available at `http://localhost:3001`; Swagger is at
`http://localhost:3001/swagger`.

Seed data and stream live events:

```bash
(cd scripts && bun run seed:history)
(cd scripts && bun run simulate)
```

Start the web UI:

```bash
(cd client && bun run dev)
```

Open `http://localhost:5173`, create an account, sign in, and open the dashboard.
The client defaults to `http://localhost:3001`; set `VITE_API_URL` in
`client/.env` to use another API origin.

For the complete local sequence, use:

```bash
(cd scripts && bun run setup-everything)
```

The final simulator process is intentionally long-running.

## Full Docker stack

The root Compose file starts the complete application, including infrastructure,
API, web client, history seeding, and live simulation:

```bash
docker compose up -d --build
```

Once startup completes, use these URLs:

| URL                             | Service                          |
| ------------------------------- | -------------------------------- |
| `http://localhost:8080`         | React client served by Nginx     |
| `http://localhost:3001`         | Elysia API                       |
| `http://localhost:3001/swagger` | API documentation                |
| `http://localhost:8081`         | Mongo Express (`admin` / `pass`) |

The one-shot `application-init` service waits for healthy MongoDB members,
initialises the replica set, creates indexes, and seeds the example home and
devices. The one-shot `history-seeder` then inserts the default 2,000 historical
records. Both are expected to show `Exited (0)` after completing successfully;
the API, client, and `simulation` services remain running.

Useful lifecycle commands:

```bash
docker compose ps
docker compose logs -f server simulation
docker compose down
```

Use `docker compose down -v` only when you intentionally want to remove local
MongoDB and Mosquitto volumes.

## Dashboard pages

| Page          | Route                   | Purpose                                                    |
| ------------- | ----------------------- | ---------------------------------------------------------- |
| Overview      | `/dashboard`            | Live telemetry, totals, device activity, and recent alerts |
| Analytics     | `/dashboard/analytics`  | Charts and cross-sensor analysis                           |
| Sensors       | `/dashboard/sensors`    | Sensor comparison and per-device timelines                 |
| Alerts        | `/dashboard/alerts`     | Critical and warning incidents                             |
| Cluster       | `/dashboard/cluster`    | MongoDB replica-set health                                 |
| Mongo Scripts | `/dashboard/scripts`    | MQL examples and aggregation tooling                       |
| Governance    | `/dashboard/governance` | Export, retention, and erasure controls                    |

## API summary

Telemetry routes are prefixed with `/api/v1`:

```text
GET /api/v1/telemetry/:homeId
GET /api/v1/analytics/summary/:homeId
GET /api/v1/analytics/sensors/:homeId
GET /api/v1/analytics/sensors/:homeId/:deviceId/timeline
GET /api/v1/analytics/events/:homeId
GET /api/v1/analytics/rooms/:homeId
GET /api/v1/analytics/status/:homeId
GET /api/v1/analytics/hourly/:homeId
GET /api/v1/cluster/status
GET /api/v1/alerts/:homeId
GET /api/v1/gdpr/export/:homeId
DELETE /api/v1/gdpr/erasure/:homeId
```

Authentication routes are mounted under `/auth`:

```text
POST /auth/signup
POST /auth/login
GET  /auth/:provider
GET  /auth/:provider/callback
GET  /auth/me
POST /auth/logout
POST /auth/forgot-password
POST /auth/reset-password
```

Analytics endpoints accept `?hours=` and clamp the window to 1–720 hours.
Per-sensor timelines default to 168 hours.

## Quality and security

```bash
(cd client && bun run format:check && bun run lint && bun run build)
(cd server && bun run typecheck)
bash -n scripts/setup-local.sh
```

The project uses four-space indentation and semicolons through the shared
Prettier configuration and ESLint. Never commit `.env` files. Use a strong
`JWT_SECRET`, configure explicit `CLIENT_URL` origins, configure SMTP before
sending real reset email, and replace the anonymous development Mosquitto setup
with authentication and TLS in production.

## Documentation

- [Client application](client/README.md)
- [Server and API](server/README.md)
- [Local infrastructure](docker/README.md)
- [Development scripts](scripts/README.md)
- [Architecture artefacts](architecture/README.md)
- [Project configuration notes](project-specification/README.md)
- [Project specifications](project-specifications/README.md)
- [Execution roadmap](project-specifications/iothings_execution_plan_technical_roadmap.md)
- [Agent workspace](agents/README.md)
- [Miscellaneous resources](miscellaneous/README.md)
