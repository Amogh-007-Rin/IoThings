# Architecture

This module contains the design artefacts used to reason about IoThings storage,
telemetry flow, and the sensor catalogue.

## Contents

- [Artefacts](#artefacts)
- [Runtime topology](#runtime-topology)
- [Keeping artefacts current](#keeping-artefacts-current)

## Artefacts

| File                                           | Purpose                                              |
| ---------------------------------------------- | ---------------------------------------------------- |
| architecture/System-Architecture.excalidraw    | End-to-end application, MQTT, API, and database flow |
| architecture/Database-Design.excalidraw        | Logical persistence and data relationships           |
| architecture/Database-Schema-Design.excalidraw | MongoDB collections, indexes, and document shape     |
| architecture/sensor-device-list.txt            | Implemented sensor/device inventory                  |
| architecture/bucketing-problem-solved.txt      | Time-series bucketing and analytics notes            |

The Excalidraw files can be opened in Excalidraw or a compatible editor.

## Runtime topology

    MQTT publishers
          │
          ▼
     Mosquitto ──► server/src/iothings/mqtt.ts
                              │
                              ├── sensor_telemetry
                              ├── system_alerts
                              └── WebSocket subscribers
                                        │
                                        ▼
                                   client dashboard

The MongoDB deployment uses three replica members. The server reads from the
replica-set URI, while analytics are implemented as MongoDB aggregation
pipelines over telemetry documents. The TTL index provides a default 90-day
retention window.

## Keeping artefacts current

When changing a collection, index, sensor type, MQTT topic, or dashboard data
flow, update the relevant diagram or text artefact and the corresponding module
README. Prefer documenting stable contracts rather than transient local IPs or
generated build output.
