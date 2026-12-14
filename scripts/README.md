# IoThings development scripts

The `scripts` module contains the repeatable local workflow: Docker bootstrap,
MongoDB schema setup, historical telemetry seeding, and live MQTT simulation.

## Contents

- [Install](#install)
- [Commands](#commands)
- [setup-local.sh](#setup-localsh)
- [Sensor catalogue](#sensor-catalogue)
- [Environment overrides](#environment-overrides)
- [Container execution](#container-execution)

## Install

```bash
cd scripts
bun install
```

## Commands

| Command                         | Description                                            |
| ------------------------------- | ------------------------------------------------------ |
| `bun run initialize-containers` | Run `setup-local.sh`                                   |
| `bun run seed:history`          | Insert synthetic telemetry across seven days           |
| `bun run simulate`              | Publish live telemetry approximately every two seconds |
| `bun run setup-everything`      | Bootstrap, seed history, then start the simulator      |

From the repository root:

```bash
bash scripts/setup-local.sh
```

## `setup-local.sh`

The shell bootstrap is idempotent. It:

1. Starts `docker/docker-compose.yml` in detached mode.
2. Confirms the MongoDB and Mosquitto containers exist.
3. Waits up to 30 seconds for each MongoDB health check.
4. Copies `init-replica.js` into the Compose-managed `mongo1` container.
5. Resolves the current MongoDB bridge addresses and supplies them to the
   initializer.
6. Retries transient replica-election failures.
7. Prints a useful Docker inspection command on fatal errors.

The initializer creates the `iothings_db` collections, indexes, example home,
and eleven example devices. It also repairs stale replica-set addresses left by
older configurations that advertised Docker bridge IPs.

## Sensor catalogue

`sensor-catalog.ts` is the source of truth for the simulator and history
seeder. Each definition supplies a stable `deviceId`, `deviceType`, room,
and `generateReading()` function.

| Device type       | Example events                      | Example telemetry                     |
| ----------------- | ----------------------------------- | ------------------------------------- |
| `SMOKE_DETECTOR`  | `PERIODIC_CHECK`, `ALARM_TRIGGERED` | Smoke PPM, temperature, battery       |
| `THERMOSTAT`      | `CLIMATE_READING`                   | Temperature, humidity, setpoint       |
| `SMART_LOCK`      | `DOOR_LOCKED`, `DOOR_UNLOCKED`      | Lock state, method, tamper            |
| `LIGHT_SWITCH`    | `SWITCH_TOGGLED`                    | Power state, brightness, watts        |
| `BLIND_SHUTTER`   | `BLIND_POSITION_CHANGED`            | Position and motor state              |
| `AIR_QUALITY`     | `AIR_QUALITY_READING`, `VOC_SPIKE`  | CO₂, VOC, PM2.5, temperature          |
| `WATER_LEAK`      | `WATER_CHECK`, `LEAK_DETECTED`      | Moisture, valve, leak state           |
| `MOTION_SENSOR`   | `MOTION_DETECTED`, `MOTION_CLEARED` | Motion, confidence, lux               |
| `ENERGY_METER`    | `ENERGY_READING`                    | Power, voltage, current, energy       |
| `CONTACT_SENSOR`  | `DOOR_OPENED`, `DOOR_CLOSED`        | Contact and tamper state              |
| `WEATHER_STATION` | `WEATHER_READING`                   | Temperature, humidity, wind, rain, UV |

Adding a definition automatically enables it in live and historical data
generation. Keep metric names stable and treat sensor-specific fields as sparse
values so analytics remain composable.

## Environment overrides

| Variable                | Default                      | Used by              |
| ----------------------- | ---------------------------- | -------------------- |
| `MQTT_URL`              | `mqtt://localhost:1883`      | Simulator            |
| `MONGO_URL`             | Local three-node replica URI | History seeder       |
| `HOME_ID`               | `home_bham_01`               | Simulator and seeder |
| `HISTORY_COUNT`         | `2000`                       | History seeder       |
| `SIMULATOR_INTERVAL_MS` | `2000`                       | Simulator            |
| `REPLICA_HOSTS`         | Current bridge endpoints     | Replica initializer  |

Examples:

```bash
HISTORY_COUNT=10000 bun run seed:history
SIMULATOR_INTERVAL_MS=500 bun run simulate
HOME_ID=home_test_02 bun run seed:history
```

## Container execution

The `scripts/Dockerfile` packages the simulator and history seeder with the
locked Bun dependencies. The root Compose stack runs both automatically:

```bash
docker compose up -d --build simulation history-seeder
```

The simulation container stays running and publishes to `mosquitto:1883`.
The history seeder exits with status 0 after inserting `HISTORY_COUNT` records.
Both use `home_bham_01` by default and can be overridden through Compose
environment variables.

The simulator handles `SIGINT` and `SIGTERM` and closes its MQTT connection
cleanly. Stop it with `Ctrl+C` when the dashboard has enough live data.
