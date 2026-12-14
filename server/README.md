# IoThings server

The `server` module is an Elysia API running on Bun. It provides authentication,
telemetry ingestion, analytics, alerts, cluster diagnostics, GDPR operations,
Swagger documentation, and a WebSocket channel for live dashboard updates.

## Contents

- [Responsibilities](#responsibilities)
- [Module layout](#module-layout)
- [Configuration](#configuration)
- [Running the server](#running-the-server)
- [Container runtime](#container-runtime)
- [REST API](#rest-api)
- [MQTT and WebSocket contract](#mqtt-and-websocket-contract)
- [Data model and retention](#data-model-and-retention)
- [Password reset and OAuth](#password-reset-and-oauth)

## Responsibilities

1. Load and validate environment configuration.
2. Connect to the MongoDB replica set through Mongoose.
3. Subscribe to the MQTT telemetry topic hierarchy.
4. Persist validated telemetry and create alerts for critical events.
5. Serve REST analytics and governance endpoints.
6. Authenticate browser sessions with HTTP-only JWT cookies.
7. Broadcast telemetry and alert events over WebSocket.

## Module layout

```text
src/
├── index.ts                 Elysia application entry point
├── db/
│   ├── db.ts                Mongoose connection lifecycle
│   └── model.ts             User and OAuth account models
├── iothings/
│   ├── models.ts            Telemetry and system-alert schemas
│   ├── mqtt.ts              MQTT consumer and event publisher
│   └── router.ts            Telemetry, analytics, cluster, and GDPR routes
├── lib/
│   ├── config.ts            Normalised runtime configuration
│   ├── email.ts             SMTP and reset-email delivery
│   ├── env.ts               Stable server/.env loading
│   └── logger.ts            Health response
├── routes/auth/
│   ├── authRouter.ts        Password, OAuth, session, and reset endpoints
│   ├── authHelpers.ts       JWT and reset-token helpers
│   └── oauth.ts             Provider authorization and profile handling
└── types/types.ts           Shared server domain types
```

## Configuration

Create the environment file from the checked-in template:

```bash
cp .env.example .env
```

Required values:

| Variable       | Purpose                                   |
| -------------- | ----------------------------------------- |
| `DATABASE_URL` | MongoDB replica-set URI                   |
| `JWT_SECRET`   | Signs seven-day sessions; no safe default |

Common optional values:

| Variable                            | Default                 | Purpose                           |
| ----------------------------------- | ----------------------- | --------------------------------- |
| `PORT`                              | `3001`                  | HTTP and WebSocket port           |
| `APP_URL`                           | `http://localhost:3001` | API issuer and OAuth base URL     |
| `CLIENT_URL`                        | `http://localhost:5173` | Credentialed CORS origin(s)       |
| `WEB_URL`                           | First client origin     | Password-reset link origin        |
| `MQTT_URL`                          | `mqtt://localhost:1883` | Mosquitto broker URL              |
| `NODE_ENV`                          | development             | Secure production-cookie behavior |
| `SMTP_*`                            | unset                   | Password-reset email delivery     |
| `GOOGLE_*`, `GITHUB_*`, `DISCORD_*` | unset                   | Optional OAuth providers          |

`CLIENT_URL` accepts comma-separated origins. Because authentication uses
credentials, configure explicit origins rather than `*`.

## Running the server

```bash
bun install
bun run dev # Watch mode
bun run start # Start without watch mode
bun run typecheck # TypeScript validation
```

The server loads `server/.env` regardless of the directory from which the
command is launched. It starts only after MongoDB is reachable and prints the
HTTP and Swagger URLs when ready.

## Container runtime

The production API image is defined in `server/Dockerfile`. It installs the
locked production dependencies with Bun, copies the server source, and listens
on port `3001`:

```bash
docker compose up -d --build server
```

Inside the full Compose stack, the API uses `mongo1`, `mongo2`, `mongo3`, and
`mosquitto` as service-DNS names. These values are supplied by the root Compose
file; host development continues to use `localhost` endpoints.

## REST API

### Authentication

| Method | Path                                            | Description                                        |
| ------ | ----------------------------------------------- | -------------------------------------------------- |
| `POST` | `/auth/signup`                                  | Create a password account and set a session cookie |
| `POST` | `/auth/login`                                   | Verify credentials and set a session cookie        |
| `GET`  | `/auth/google`, `/auth/github`, `/auth/discord` | Start configured OAuth flow                        |
| `GET`  | `/auth/:provider/callback`                      | Complete OAuth flow and redirect to the client     |
| `GET`  | `/auth/me`                                      | Restore the current cookie or Bearer-token session |
| `POST` | `/auth/logout`                                  | Clear the session cookie                           |
| `POST` | `/auth/forgot-password`                         | Request a one-hour password-reset token            |
| `POST` | `/auth/reset-password`                          | Consume a valid reset token and sign in            |

### IoThings and analytics

All IoThings endpoints are prefixed with `/api/v1`.

| Method   | Path                                            | Description                                          |
| -------- | ----------------------------------------------- | ---------------------------------------------------- |
| `GET`    | `/telemetry/:homeId`                            | Paginated telemetry; filter by type or status        |
| `GET`    | `/analytics/summary/:homeId`                    | Device-type totals and averages                      |
| `GET`    | `/analytics/sensors/:homeId`                    | Per-sensor volume, warnings, criticals, and averages |
| `GET`    | `/analytics/sensors/:homeId/:deviceId/timeline` | Hourly timeline for one sensor                       |
| `GET`    | `/analytics/events/:homeId`                     | Event ranking and alert counts                       |
| `GET`    | `/analytics/rooms/:homeId`                      | Room activity, device count, and averages            |
| `GET`    | `/analytics/status/:homeId`                     | Normal/warning/critical distribution                 |
| `GET`    | `/analytics/hourly/:homeId`                     | Hourly volume, critical count, and temperature       |
| `GET`    | `/cluster/status`                               | MongoDB replica-set state and uptime                 |
| `GET`    | `/alerts/:homeId`                               | Latest 50 alerts for a home                          |
| `GET`    | `/gdpr/export/:homeId`                          | JSON export of telemetry and alerts                  |
| `DELETE` | `/gdpr/erasure/:homeId`                         | Delete telemetry and alerts for a home               |

Analytics routes accept `?hours=` and clamp the window between 1 and 720 hours.
The OpenAPI document is available at `http://localhost:3001/swagger`.

## MQTT and WebSocket contract

The consumer subscribes to:

```text
iothings/+/+/telemetry
```

Minimum payload shape:

```json
{
    "homeId": "home_bham_01",
    "deviceId": "dev_energy_meter_01",
    "deviceType": "ENERGY_METER",
    "room": "Utility Room",
    "event": "ENERGY_READING",
    "status": "NORMAL",
    "telemetry": {
        "powerWatts": 840.2,
        "energyKwh": 0.42
    },
    "timestamp": "2026-12-13T12:00:00.000Z"
}
```

Subscribers connect to `/ws/telemetry?homeId=<homeId>`. Server messages use
`TELEMETRY_UPDATE` and `CRITICAL_ALERT` types. Critical events also create
a record in `system_alerts`. WebSocket clients can send a
`CONTROL_DEVICE` action with a device ID and command; the server forwards it
to the corresponding MQTT command topic.

## Data model and retention

- `users` stores normalised identities, password hashes, OAuth providers, and
  temporary reset-token hashes.
- `homes` stores the example home, owner, address, consent, and creation data.
- `devices` stores seeded device and online metadata.
- `sensor_telemetry` stores immutable event records with mixed sensor fields.
- `system_alerts` stores critical-event notifications.

Telemetry has indexes for home timelines, device-type timelines, critical status
queries, and a 90-day TTL index on `timestamp`. The bootstrap script creates
the same indexes for a new local database.

## Password reset and OAuth

SMTP reset emails contain an HTML button and plain-text fallback. In development
without SMTP, the token is printed to the server console and returned only
outside production. Forgot-password requests always use a generic response to
avoid account enumeration.

Provider callback URLs are:

```text
http://localhost:3001/auth/google/callback
http://localhost:3001/auth/github/callback
http://localhost:3001/auth/discord/callback
```

Only providers with all required credentials configured are enabled.
