# IoThings development scripts

From the repository root, bootstrap the local Docker infrastructure with:

```bash
bash scripts/bootstrap-local.sh
```

Then install these script dependencies once with `bun install` from this directory.

```bash
bun run simulate       # publishes 11 sensor types and rich events every 2s
bun run seed:history   # inserts 2,000 records across the last 7 days
```

The scripts use the local Docker endpoints by default. Override `MQTT_URL`,
`MONGO_URL`, `HOME_ID`, `HISTORY_COUNT`, or `SIMULATOR_INTERVAL_MS` when needed.

The shared catalog in `sensor-catalog.ts` includes smoke, climate, security,
lighting, blinds, air quality, water leak, motion, energy, contact, and weather
sensors. New sensor definitions automatically flow into both the simulator and
the historical seed data.
