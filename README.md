# IoThings Home Automation Platform

This repository contains the IoThings implementation for the Modern Data
Stores & Data Protection module. The existing authentication flow remains in
place, while the IoThings domain is organised as infrastructure, ingestion,
development scripts, and a shared React/Tauri client.

## Run locally

1. Start and bootstrap MongoDB replica set + Mosquitto:

   ```bash
   bash scripts/bootstrap-local.sh
   ```

2. Install dependencies and start the API:

   ```bash
   (cd server && bun install && bun run dev)
   ```

   The API runs on `http://localhost:3001`; Swagger is at `/swagger`.

3. Seed a rich seven-day history and/or stream live MQTT telemetry:

   ```bash
   (cd scripts && bun install && bun run seed:history)
   (cd scripts && bun run simulate)
   ```

4. Start the React web client:

   ```bash
   (cd client && bun install && bun run dev)
   ```

   Sign in, then open `/dashboard`. The dashboard now includes sidebar pages
   for Overview, Analytics, Sensors, Alerts, Cluster, and Governance. The same
   UI is packaged by the existing Tauri v2 shell with `bun run desktop:dev` or
   `bun run desktop:build`.

The infrastructure details and the Kiri Docker-runtime bootstrap workaround
are documented in [docker/README.md](docker/README.md). The implementation
roadmap remains in
[project-specifications/iothings_execution_plan_technical_roadmap.md](project-specifications/iothings_execution_plan_technical_roadmap.md).
