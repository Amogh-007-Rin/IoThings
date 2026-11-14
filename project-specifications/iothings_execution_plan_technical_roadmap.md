# IoThings Home Automation Platform — Technical Execution Plan & Roadmap

**Target Module:** CMP6233 Modern Data Stores & Data Protection  
**Tech Stack:**
- **Database:** MongoDB 7.0+ (3-Node Replica Set via Docker)
- **Message Broker:** Eclipse Mosquitto (MQTT over TCP 1883)
- **Backend / API / Worker:** Bun + ElysiaJS + Mongoose + `mqtt.js` + `@elysiajs/swagger`
- **Frontend (Web):** React + TypeScript + Vite + Tailwind CSS + shadcn/ui + Recharts
- **Desktop Client:** Tauri v2 + React (wrapping the shared Web UI)

---

## Master Execution Checklist (High-Level)

- [ ] **Phase 1:** Project Monorepo & Docker Infrastructure Setup
- [ ] **Phase 2:** MongoDB 3-Node Replica Set Initialization & Failover Testing
- [ ] **Phase 3:** Database Schema, Indexes & UK GDPR TTL Setup
- [ ] **Phase 4:** Synthetic Dataset & Edge IoT MQTT Simulator Script
- [ ] **Phase 5:** Bun + ElysiaJS Backend, MQTT Ingestion & WebSocket Gateway
- [ ] **Phase 6:** Web Application (React + Vite + shadcn/ui)
- [ ] **Phase 7:** Desktop Application (Tauri v2 Native Build)
- [ ] **Phase 8:** Assessment Evidence Capture (Screenshots, Logs, Viva Prep)

---

## Phase 1: Project Monorepo & Docker Infrastructure Setup

### Objective
Establish a clean, modular workspace housing your infrastructure definitions, backend ingestion server, sensor simulators, web app, and Tauri desktop shell.

### Directory Architecture
```text
iothings-platform/
├── docker/
│   ├── docker-compose.yml          # 3-Node MongoDB + Mosquitto Broker
│   └── mosquitto/
│       └── config/
│           └── mosquitto.conf      # Broker listener & persistence rules
├── apps/
│   ├── backend/                    # Bun + ElysiaJS API & MQTT Consumer
│   └── web/                        # React + Vite + shadcn/ui + Tauri v2
├── scripts/
│   ├── init-replica.js             # MongoDB rs.initiate() & index bootstrap
│   └── iot-simulator.ts            # Synthetic MQTT edge publisher
└── execution.md
```

### Step-by-Step Tasks
- [ ] **1.1 Create Root Workspace**
  ```bash
  mkdir -p iothings-platform/{docker/mosquitto/config,apps,scripts}
  cd iothings-platform
  ```
- [ ] **1.2 Configure Mosquitto Broker (`docker/mosquitto/config/mosquitto.conf`)**
  ```conf
  listener 1883
  allow_anonymous true
  persistence true
  persistence_location /mosquitto/data/
  log_dest stdout
  ```
- [ ] **1.3 Create Multi-Container Compose File (`docker/docker-compose.yml`)**
  Configure three distinct MongoDB instances on ports `27017`, `27018`, and `27019` under replica set name `rs0`, alongside the Mosquitto MQTT broker.
  ```yaml
  version: '3.8'

  services:
    mongo1:
      image: mongo:7.0
      container_name: mongo1
      command: ["mongod", "--replSet", "rs0", "--bind_ip_all", "--port", "27017"]
      ports:
        - "27017:27017"
      volumes:
        - mongo1_data:/data/db
      networks:
        - iothings_net

    mongo2:
      image: mongo:7.0
      container_name: mongo2
      command: ["mongod", "--replSet", "rs0", "--bind_ip_all", "--port", "27018"]
      ports:
        - "27018:27018"
      volumes:
        - mongo2_data:/data/db
      networks:
        - iothings_net

    mongo3:
      image: mongo:7.0
      container_name: mongo3
      command: ["mongod", "--replSet", "rs0", "--bind_ip_all", "--port", "27019"]
      ports:
        - "27019:27019"
      volumes:
        - mongo3_data:/data/db
      networks:
        - iothings_net

    mosquitto:
      image: eclipse-mosquitto:2.0
      container_name: mosquitto
      ports:
        - "1883:1883"
      volumes:
        - ./mosquitto/config/mosquitto.conf:/mosquitto/config/mosquitto.conf
        - mosquitto_data:/mosquitto/data
      networks:
        - iothings_net

  volumes:
    mongo1_data:
    mongo2_data:
    mongo3_data:
    mosquitto_data:

  networks:
    iothings_net:
      driver: bridge
  ```
- [ ] **1.4 Start Infrastructure Containers**
  ```bash
  docker compose -f docker/docker-compose.yml up -d
  docker ps # Verify all 4 containers are running
  ```

---

## Phase 2: MongoDB 3-Node Replica Set Initialization & Failover Testing

### Objective
Configure high availability, automated leader elections, and distributed replication to satisfy **LO4 (Distributed Data Management Frameworks)** in both the report and live presentation.

### Step-by-Step Tasks
- [ ] **2.1 Initiate Replica Set (`rs0`)**
  > **Note on Host Networking:** Using `localhost:27017`, `localhost:27018`, and `localhost:27019` allows your host Bun backend and MongoDB Compass to connect seamlessly. Ensure `/etc/hosts` or container networking resolves cleanly, or use host IP/ports mapped directly:
  ```bash
  docker exec -it mongo1 mongosh --port 27017 --eval '
  rs.initiate({
    _id: "rs0",
    members: [
      { _id: 0, host: "host.docker.internal:27017", priority: 2 },
      { _id: 1, host: "host.docker.internal:27018", priority: 1 },
      { _id: 2, host: "host.docker.internal:27019", priority: 1 }
    ]
  })
  '
  ```
  *(Note: On Linux, add `extra_hosts: ["host.docker.internal:host-gateway"]` to each MongoDB service in `docker-compose.yml` so containers resolve `host.docker.internal`.)*
- [ ] **2.2 Verify Cluster Topology & Capture Evidence**
  ```bash
  docker exec -it mongo1 mongosh --port 27017 --eval 'rs.status()'
  ```
  - **Action:** Take a clean screenshot showing `mongo1` in state `PRIMARY` and `mongo2`/`mongo3` in state `SECONDARY`.
- [ ] **2.3 Execute & Document Automated Failover Test**
  1. Stop the primary container: `docker stop mongo1`
  2. Wait ~10–12 seconds for Raft-like election timeout.
  3. Query `mongo2`: `docker exec -it mongo2 mongosh --port 27018 --eval 'rs.status()'`
  4. **Action:** Screenshot `mongo2` or `mongo3` promoted to `PRIMARY` (Evidence for Section 6 of your report).
  5. Restart `mongo1`: `docker start mongo1` and verify it rejoins cleanly.

---

## Phase 3: Database Schema, Indexes & UK GDPR TTL Setup

### Objective
Bootstrap `iothings_db` with proper collections, compound query indexes, and automated UK GDPR storage limitation rules (TTL index).

### Step-by-Step Tasks
- [ ] **3.1 Create Bootstrap Script (`scripts/init-replica.js`)**
  ```javascript
  const db = connect("mongodb://localhost:27017/iothings_db?directConnection=true");

  // 1. Create Collections
  db.createCollection("users");
  db.createCollection("homes");
  db.createCollection("devices");
  db.createCollection("sensor_telemetry");
  db.createCollection("system_alerts");

  // 2. Unique Entity Indexes
  db.users.createIndex({ email: 1 }, { unique: true, name: "idx_user_email_unique" });
  db.homes.createIndex({ homeId: 1 }, { unique: true, name: "idx_home_id_unique" });
  db.devices.createIndex({ deviceId: 1 }, { unique: true, name: "idx_device_id_unique" });

  // 3. Compound Performance Indexes for Telemetry Queries
  db.sensor_telemetry.createIndex(
    { homeId: 1, timestamp: -1 },
    { name: "idx_home_timeline" }
  );
  db.sensor_telemetry.createIndex(
    { homeId: 1, deviceType: 1, timestamp: -1 },
    { name: "idx_home_devicetype_timeline" }
  );
  db.sensor_telemetry.createIndex(
    { homeId: 1, status: 1, timestamp: -1 },
    { name: "idx_home_critical_status" }
  );

  // 4. UK GDPR Compliance: Storage Limitation TTL Index (90 Days = 7,776,000 seconds)
  db.sensor_telemetry.createIndex(
    { timestamp: 1 },
    { expireAfterSeconds: 7776000, name: "idx_gdpr_90d_ttl" }
  );

  // 5. Seed Initial Tenant Home & Devices
  db.homes.updateOne(
    { homeId: "home_bham_01" },
    {
      $setOnInsert: {
        homeId: "home_bham_01",
        owner: { fullName: "Alex Mercer", email: "alex.mercer@example.co.uk" },
        address: { street: "42 Corporation Street", city: "Birmingham", postcode: "B2 4LP", country: "UK" },
        gdprConsent: { telemetryRetentionDays: 90, analyticsAllowed: true, updatedAt: new Date() },
        createdAt: new Date()
      }
    },
    { upsert: true }
  );

  print("Database schema, indexes, and initial seed completed successfully.");
  ```
- [ ] **3.2 Run Schema Initialization**
  ```bash
  docker cp scripts/init-replica.js mongo1:/tmp/init-replica.js
  docker exec -it mongo1 mongosh --port 27017 /tmp/init-replica.js
  ```
- [ ] **3.3 Verify Explain Plan (`IXSCAN` vs `COLLSCAN`)**
  Run `.explain("executionStats")` on a sample query in `mongosh` and capture a screenshot showing `IXSCAN` using `idx_home_timeline` to prove index efficiency in your report.

---

## Phase 4: Synthetic Dataset & Edge IoT MQTT Simulator Script

### Objective
Since real customer datasets are withheld under UK GDPR, build a realistic TypeScript simulator using Bun that mimics multiple smart home devices publishing heterogeneous telemetry payloads over MQTT.

### Step-by-Step Tasks
- [ ] **4.1 Initialize Scripts Environment**
  ```bash
  cd scripts
  bun init -y
  bun add mqtt
  ```
- [ ] **4.2 Implement Heterogeneous Sensor Simulator (`scripts/iot-simulator.ts`)**
  ```typescript
  import mqtt from "mqtt";

  const BROKER_URL = "mqtt://localhost:1883";
  const HOME_ID = "home_bham_01";
  const client = mqtt.connect(BROKER_URL);

  interface SensorBlueprint {
    deviceId: string;
    deviceType: "SMOKE_DETECTOR" | "THERMOSTAT" | "SMART_LOCK" | "LIGHT_SWITCH" | "BLIND_SHUTTER";
    room: string;
    generateReading: () => { event: string; status: "NORMAL" | "WARNING" | "CRITICAL"; payload: Record<string, any> };
  }

  const sensors: SensorBlueprint[] = [
    {
      deviceId: "dev_smoke_kitchen_01",
      deviceType: "SMOKE_DETECTOR",
      room: "Kitchen",
      generateReading: () => {
        const isFire = Math.random() < 0.08; // 8% chance of critical smoke spike
        const ppm = isFire ? Number((180 + Math.random() * 120).toFixed(1)) : Number((5 + Math.random() * 15).toFixed(1));
        return {
          event: isFire ? "ALARM_TRIGGERED" : "PERIODIC_CHECK",
          status: isFire ? "CRITICAL" : "NORMAL",
          payload: { smokePpm: ppm, temperatureCelsius: isFire ? 49.5 : 22.1, batteryPercent: 94 }
        };
      }
    },
    {
      deviceId: "dev_thermostat_lounge_01",
      deviceType: "THERMOSTAT",
      room: "Living Room",
      generateReading: () => {
        const temp = Number((18.5 + Math.random() * 5).toFixed(1));
        return {
          event: "CLIMATE_READING",
          status: "NORMAL",
          payload: { temperatureCelsius: temp, humidityPercent: Math.floor(42 + Math.random() * 15), targetSetpoint: 21.0, heatingActive: temp < 21.0 }
        };
      }
    },
    {
      deviceId: "dev_lock_frontdoor_01",
      deviceType: "SMART_LOCK",
      room: "Hallway",
      generateReading: () => {
        const locked = Math.random() > 0.3;
        return {
          event: locked ? "DOOR_LOCKED" : "DOOR_UNLOCKED",
          status: locked ? "NORMAL" : "WARNING",
          payload: { lockState: locked ? "LOCKED" : "UNLOCKED", method: "KEYPAD_PIN", tamperDetected: false }
        };
      }
    },
    {
      deviceId: "dev_lights_bedroom_01",
      deviceType: "LIGHT_SWITCH",
      room: "Master Bedroom",
      generateReading: () => {
        const isOn = Math.random() > 0.5;
        return {
          event: "SWITCH_TOGGLED",
          status: "NORMAL",
          payload: { powerState: isOn ? "ON" : "OFF", brightnessPercent: isOn ? Math.floor(40 + Math.random() * 60) : 0, powerWatts: isOn ? 11.4 : 0.2 }
        };
      }
    }
  ];

  client.on("connect", () => {
    console.log(`[Simulator] Connected to Mosquitto at ${BROKER_URL}`);
    console.log(`[Simulator] Streaming telemetry for Home: ${HOME_ID}...`);

    // Publish a random sensor packet every 2 seconds
    setInterval(() => {
      const sensor = sensors[Math.floor(Math.random() * sensors.length)];
      const reading = sensor.generateReading();

      const message = {
        homeId: HOME_ID,
        deviceId: sensor.deviceId,
        deviceType: sensor.deviceType,
        room: sensor.room,
        timestamp: new Date().toISOString(),
        event: reading.event,
        status: reading.status,
        telemetry: reading.payload
      };

      const topic = `iothings/${HOME_ID}/${sensor.deviceId}/telemetry`;
      client.publish(topic, JSON.stringify(message), { qos: 1 });
      console.log(`[PUB] ${topic} -> ${reading.event} (${reading.status})`);
    }, 2000);
  });
  ```
- [ ] **4.3 Create Bulk Historical Seeder (`scripts/seed-history.ts`)**
  Generate 2,000 backdated records spanning the past 7 days so your MongoDB Aggregation Pipelines and Recharts analytics graphs look rich immediately during demos.

---

## Phase 5: Bun + ElysiaJS Backend, MQTT Ingestion & WebSocket Gateway

### Objective
Implement the core server fulfilling all backend requirements:
1. Subscribes to MQTT topics over raw TCP.
2. Persists validated documents into the 3-node MongoDB replica set (`w: "majority"`).
3. Broadcasts real-time events to subscribed WebSocket clients.
4. Exposes a documented OpenAPI / Swagger REST API for historical telemetry, aggregations, cluster health inspection, and GDPR data erasure.

### Step-by-Step Tasks
- [ ] **5.1 Initialize Backend Project**
  ```bash
  cd ../apps
  bun create elysia backend
  cd backend
  bun add mongoose mqtt @elysiajs/swagger @elysiajs/cors
  ```
- [ ] **5.2 Create Database Models (`apps/backend/src/db.ts`)**
  ```typescript
  import mongoose, { Schema, model } from "mongoose";

  const MONGO_URI =
    "mongodb://localhost:27017,localhost:27018,localhost:27019/iothings_db?replicaSet=rs0&w=majority&readPreference=primaryPreferred";

  export async function connectDatabase() {
    await mongoose.connect(MONGO_URI);
    console.log("[MongoDB] Connected to 3-Node Replica Set (rs0)");
  }

  const TelemetrySchema = new Schema(
    {
      homeId: { type: String, required: true, index: true },
      deviceId: { type: String, required: true, index: true },
      deviceType: { type: String, required: true },
      room: { type: String, required: true },
      timestamp: { type: Date, default: Date.now, index: true },
      event: { type: String, required: true },
      status: { type: String, enum: ["NORMAL", "WARNING", "CRITICAL"], default: "NORMAL" },
      telemetry: { type: Schema.Types.Mixed, required: true },
      ingestedAt: { type: Date, default: Date.now }
    },
    { versionKey: false, collection: "sensor_telemetry" }
  );

  const AlertSchema = new Schema(
    {
      homeId: { type: String, required: true, index: true },
      deviceId: { type: String, required: true },
      severity: { type: String, enum: ["INFO", "WARNING", "HIGH", "URGENT"], default: "HIGH" },
      message: { type: String, required: true },
      acknowledged: { type: Boolean, default: false },
      createdAt: { type: Date, default: Date.now }
    },
    { versionKey: false, collection: "system_alerts" }
  );

  export const Telemetry = model("Telemetry", TelemetrySchema);
  export const SystemAlert = model("SystemAlert", AlertSchema);
  ```
- [ ] **5.3 Implement Elysia Server, MQTT Worker & API Routes (`apps/backend/src/index.ts`)**
  ```typescript
  import { Elysia, t } from "elysia";
  import { swagger } from "@elysiajs/swagger";
  import { cors } from "@elysiajs/cors";
  import mqtt from "mqtt";
  import mongoose from "mongoose";
  import { connectDatabase, Telemetry, SystemAlert } from "./db";

  await connectDatabase();

  const mqttClient = mqtt.connect("mqtt://localhost:1883");

  const app = new Elysia()
    .use(cors())
    .use(
      swagger({
        documentation: {
          info: {
            title: "IoThings Home Automation API",
            version: "1.0.0",
            description: "REST & WebSocket Telemetry Gateway backed by MongoDB Replica Set"
          }
        }
      })
    )
    // 1. WebSocket Real-Time Pub/Sub Gateway
    .ws("/ws/telemetry", {
      query: t.Object({ homeId: t.String() }),
      open(ws) {
        ws.subscribe(`home:${ws.data.query.homeId}`);
      },
      message(ws, msg: any) {
        // Bidirectional Device Control (e.g. Lock Door / Toggle Lights)
        if (msg?.action === "CONTROL_DEVICE" && msg.deviceId) {
          mqttClient.publish(
            `iothings/${ws.data.query.homeId}/${msg.deviceId}/command`,
            JSON.stringify(msg.command)
          );
        }
      },
      close(ws) {
        ws.unsubscribe(`home:${ws.data.query.homeId}`);
      }
    })
    // 2. REST API Endpoints
    .group("/api/v1", (api) =>
      api
        // Fetch paginated recent telemetry
        .get(
          "/telemetry/:homeId",
          async ({ params: { homeId }, query }) => {
            const limit = Math.min(Number(query.limit) || 50, 500);
            const filter: any = { homeId };
            if (query.deviceType) filter.deviceType = query.deviceType;
            if (query.status) filter.status = query.status;

            return await Telemetry.find(filter).sort({ timestamp: -1 }).limit(limit).lean();
          },
          {
            params: t.Object({ homeId: t.String() }),
            query: t.Object({
              limit: t.Optional(t.String()),
              deviceType: t.Optional(t.String()),
              status: t.Optional(t.String())
            })
          }
        )

        // MongoDB Aggregation Pipeline: Analytics Summary by Device Type
        .get("/analytics/summary/:homeId", async ({ params: { homeId } }) => {
          return await Telemetry.aggregate([
            { $match: { homeId } },
            {
              $group: {
                _id: "$deviceType",
                totalEvents: { $sum: 1 },
                criticalAlerts: {
                  $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] }
                },
                avgTemp: { $avg: "$telemetry.temperatureCelsius" },
                avgSmokePpm: { $avg: "$telemetry.smokePpm" },
                lastSeen: { $max: "$timestamp" }
              }
            },
            { $sort: { totalEvents: -1 } }
          ]);
        })

        // Hourly Time-Series Aggregation for Line Charts
        .get("/analytics/hourly/:homeId", async ({ params: { homeId } }) => {
          const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
          return await Telemetry.aggregate([
            { $match: { homeId, timestamp: { $gte: since } } },
            {
              $group: {
                _id: {
                  hour: { $hour: "$timestamp" }
                },
                eventCount: { $sum: 1 },
                avgTemperature: { $avg: "$telemetry.temperatureCelsius" }
              }
            },
            { $sort: { "_id.hour": 1 } }
          ]);
        })

        // Distributed Cluster Status Endpoint (Live Replica Set Diagnostics)
        .get("/cluster/status", async () => {
          const adminDb = mongoose.connection.db?.admin();
          if (!adminDb) return { error: "Database not connected" };
          const status = await adminDb.command({ replSetGetStatus: 1 });
          return {
            setName: status.set,
            date: status.date,
            members: status.members.map((m: any) => ({
              id: m._id,
              name: m.name,
              stateStr: m.stateStr,
              health: m.health,
              uptime: m.uptime
            }))
          };
        })

        // Active System Alerts
        .get("/alerts/:homeId", async ({ params: { homeId } }) => {
          return await SystemAlert.find({ homeId }).sort({ createdAt: -1 }).limit(20).lean();
        })

        // UK GDPR Compliance: Right to Erasure (Delete All Home Telemetry)
        .delete("/gdpr/erasure/:homeId", async ({ params: { homeId } }) => {
          const deletedTelemetry = await Telemetry.deleteMany({ homeId });
          const deletedAlerts = await SystemAlert.deleteMany({ homeId });
          return {
            compliant: true,
            article: "UK GDPR Article 17 (Right to Erasure)",
            deletedTelemetryCount: deletedTelemetry.deletedCount,
            deletedAlertsCount: deletedAlerts.deletedCount
          };
        })
    )
    .listen(3001);

  // 3. MQTT Ingestion Worker
  mqttClient.on("connect", () => {
    console.log("[MQTT] Subscribed to iothings/+/+/telemetry");
    mqttClient.subscribe("iothings/+/+/telemetry");
  });

  mqttClient.on("message", async (_topic, rawBuffer) => {
    try {
      const parsed = JSON.parse(rawBuffer.toString());
      const doc = await Telemetry.create({
        ...parsed,
        timestamp: parsed.timestamp ? new Date(parsed.timestamp) : new Date(),
        ingestedAt: new Date()
      });

      // Trigger high-priority alert if status is CRITICAL
      if (parsed.status === "CRITICAL") {
        const alert = await SystemAlert.create({
          homeId: parsed.homeId,
          deviceId: parsed.deviceId,
          severity: "URGENT",
          message: `CRITICAL event (${parsed.event}) detected on ${parsed.deviceId} in ${parsed.room}`
        });
        app.server?.publish(`home:${parsed.homeId}`, JSON.stringify({ type: "CRITICAL_ALERT", payload: alert }));
      }

      // Broadcast real-time update to WebSocket subscribers
      app.server?.publish(`home:${parsed.homeId}`, JSON.stringify({ type: "TELEMETRY_UPDATE", payload: doc }));
    } catch (err) {
      console.error("[MQTT Ingestion Error]", err);
    }
  });

  console.log(`IoThings Server running at http://localhost:3001`);
  console.log(`Swagger Docs available at http://localhost:3001/swagger`);
  ```
- [ ] **5.4 Test API via Swagger UI**
  Start the server (`bun run src/index.ts`), open `http://localhost:3001/swagger`, and screenshot the interactive documentation for Section 7 of your report.

---

## Phase 6: Web Application (React + Vite + shadcn/ui)

### Objective
Build a clean, dark-mode capable consultant dashboard showcasing real-time telemetry, historical charts, distributed cluster health, and UK GDPR controls.

### Step-by-Step Tasks
- [ ] **6.1 Scaffold Vite React TypeScript App**
  ```bash
  cd .. # Inside apps/
  bun create vite web --template react-ts
  cd web
  bun install
  bun add lucide-react recharts
  ```
- [ ] **6.2 Configure Tailwind CSS & shadcn/ui**
  ```bash
  bunx shadcn@latest init
  bunx shadcn@latest add card badge button table tabs alert switch progress
  ```
- [ ] **6.3 Build Custom Real-Time Telemetry Hook (`apps/web/src/hooks/useIoThings.ts`)**
  - Fetch initial historical telemetry from `GET http://localhost:3001/api/v1/telemetry/home_bham_01`.
  - Fetch aggregation analytics from `GET http://localhost:3001/api/v1/analytics/summary/home_bham_01`.
  - Poll `GET http://localhost:3001/api/v1/cluster/status` every 5 seconds to visualize live Replica Set primary/secondary elections.
  - Maintain an active `WebSocket` connection to `ws://localhost:3001/ws/telemetry?homeId=home_bham_01` to prepend live incoming MQTT sensor events immediately.
- [ ] **6.4 Implement Dashboard Views (`apps/web/src/App.tsx`)**
  Organize the UI into 4 clean tabs using shadcn `<Tabs>`:
  1. **Overview & Live Stream:**
     - KPI summary cards (Total Events, Active Devices, Critical Alarms, Avg Temperature).
     - Live scrolling sensor event feed with color-coded `<Badge>` statuses (`NORMAL`, `WARNING`, `CRITICAL`).
     - Interactive Device Control buttons (send WebSocket command to toggle smart lock or lights).
  2. **Analytics & Aggregations:**
     - Recharts `<AreaChart>` or `<BarChart>` consuming `/api/v1/analytics/hourly/home_bham_01` and `/api/v1/analytics/summary/home_bham_01`.
  3. **Distributed Cluster Monitor (LO4 Showcase):**
     - Visual cards for `mongo1 (27017)`, `mongo2 (27018)`, and `mongo3 (27019)` displaying live `PRIMARY` vs `SECONDARY` roles and health status.
     - *Viva Advantage:* During your live demo, stop `mongo1` in your terminal and watch this UI panel dynamically update to show the newly elected Primary node!
  4. **Data Protection & UK GDPR Governance:**
     - Displays the 90-day TTL retention policy status.
     - "Export My Data (JSON)" button (Article 15 Right of Access).
     - "Purge Home Telemetry" button calling `DELETE /api/v1/gdpr/erasure/home_bham_01` (Article 17 Right to Erasure).

---

## Phase 7: Desktop Application (Tauri v2 Native Build)

### Objective
Package the React frontend into a lightweight, cross-platform native desktop executable using Tauri v2.

### Step-by-Step Tasks
- [ ] **7.1 Verify Rust & Tauri Prerequisites**
  Ensure `rustc` and `cargo` are installed (`rustup update`).
- [ ] **7.2 Initialize Tauri v2 inside `apps/web`**
  ```bash
  cd apps/web
  bun add -D @tauri-apps/cli@latest
  bun add @tauri-apps/api@latest
  bunx tauri init
  ```
  - Set App Name: `IoThings Monitor`
  - Set Window Title: `IoThings Home Automation Console`
  - Set Frontend Dist: `../dist`
  - Set Dev URL: `http://localhost:5173`
- [ ] **7.3 Run & Verify Desktop Window**
  ```bash
  bunx tauri dev
  ```
  - Verify that the native desktop window opens, connects to your local Bun backend (`http://localhost:3001`), and streams WebSocket sensor telemetry natively.
- [ ] **7.4 Build Production Desktop Binary (Optional for Viva)**
  ```bash
  bunx tauri build
  ```

---

## Phase 8: Assessment Evidence Capture (For Report & Presentation)

Before finalizing your submission, capture high-resolution, readable screenshots of each of the following items to embed directly into your **4,000-word report** and **Presentation slides**:

- [ ] **Evidence 1:** Terminal output of `rs.status()` showing all 3 MongoDB nodes (`1 PRIMARY`, `2 SECONDARY`).
- [ ] **Evidence 2:** Terminal output of failover test (`docker stop mongo1` followed by `rs.status()` showing automatic promotion of a Secondary to Primary).
- [ ] **Evidence 3:** `mongosh` output of `db.sensor_telemetry.getIndexes()` showing your compound indexes and the 90-day UK GDPR TTL index (`expireAfterSeconds: 7776000`).
- [ ] **Evidence 4:** `.explain("executionStats")` output proving queries use `IXSCAN` rather than `COLLSCAN`.
- [ ] **Evidence 5:** Terminal split-screen showing `iot-simulator.ts` publishing MQTT messages and the Bun server ingesting and persisting them.
- [ ] **Evidence 6:** OpenAPI / Swagger UI (`http://localhost:3001/swagger`) executing an aggregation query with a `200 OK` JSON response.
- [ ] **Evidence 7:** Full-screen capture of your React Web App and Tauri v2 Desktop App displaying live telemetry graphs, cluster health badges, and GDPR erasure controls.