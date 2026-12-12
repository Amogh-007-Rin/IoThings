const replicaSetName = "rs0";
const replicaHosts = (
    process.env.REPLICA_HOSTS ??
    "host.docker.internal:27017,host.docker.internal:27018,host.docker.internal:27019"
).split(",");
const members = replicaHosts.map((host, _id) => ({ _id, host, priority: _id === 0 ? 2 : 1 }));

function sameIndexKey(left, right) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    return (
        leftKeys.length === rightKeys.length &&
        leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key])
    );
}

function ensureIndex(collection, key, options) {
    const existing = collection.getIndexes().find((index) => sameIndexKey(index.key, key));
    if (existing) {
        print(`Index ${existing.name} already covers ${JSON.stringify(key)}.`);
        return existing.name;
    }

    const created = collection.createIndex(key, options);
    print(`Created index ${created}.`);
    return created;
}

try {
    rs.status();
    print("Replica set rs0 is already initialized.");
} catch (_error) {
    rs.initiate({ _id: replicaSetName, members });
    print("Replica set rs0 initialized.");
}

let ready = false;
for (let attempt = 0; attempt < 30 && !ready; attempt += 1) {
    try {
        ready = rs.status().members.filter((member) => member.health === 1).length === 3;
    } catch (_error) {
        // The election can take a few seconds after rs.initiate().
    }
    if (!ready) sleep(1000);
}

const database = db.getSiblingDB("iothings_db");
const collectionNames = ["users", "homes", "devices", "sensor_telemetry", "system_alerts"];
for (const name of collectionNames) {
    if (!database.getCollectionNames().includes(name)) database.createCollection(name);
}

ensureIndex(database.users, { email: 1 }, { unique: true, name: "idx_user_email_unique" });
ensureIndex(database.homes, { homeId: 1 }, { unique: true, name: "idx_home_id_unique" });
ensureIndex(database.devices, { deviceId: 1 }, { unique: true, name: "idx_device_id_unique" });
ensureIndex(database.devices, { homeId: 1, isOnline: 1 }, { name: "idx_home_device_status" });
ensureIndex(database.sensor_telemetry, { homeId: 1, timestamp: -1 }, { name: "idx_home_timeline" });
ensureIndex(
    database.sensor_telemetry,
    { homeId: 1, deviceType: 1, timestamp: -1 },
    { name: "idx_home_devicetype_timeline" },
);
ensureIndex(
    database.sensor_telemetry,
    { homeId: 1, status: 1, timestamp: -1 },
    { name: "idx_home_critical_status" },
);
ensureIndex(
    database.sensor_telemetry,
    { timestamp: 1 },
    { expireAfterSeconds: 7_776_000, name: "idx_gdpr_90d_ttl" },
);
ensureIndex(database.system_alerts, { homeId: 1, createdAt: -1 }, { name: "idx_home_alerts" });

const now = new Date();
database.homes.updateOne(
    { homeId: "home_bham_01" },
    {
        $setOnInsert: {
            homeId: "home_bham_01",
            owner: { fullName: "Alex Mercer", email: "alex.mercer@example.co.uk" },
            address: {
                street: "42 Corporation Street",
                city: "Birmingham",
                postcode: "B2 4LP",
                country: "UK",
            },
            gdprConsent: { telemetryRetentionDays: 90, analyticsAllowed: true, updatedAt: now },
            createdAt: now,
        },
    },
    { upsert: true },
);

const devices = [
    ["dev_smoke_kitchen_01", "SMOKE_DETECTOR", "Kitchen"],
    ["dev_thermostat_lounge_01", "THERMOSTAT", "Living Room"],
    ["dev_lock_frontdoor_01", "SMART_LOCK", "Hallway"],
    ["dev_lights_bedroom_01", "LIGHT_SWITCH", "Master Bedroom"],
    ["dev_blinds_office_01", "BLIND_SHUTTER", "Office"],
    ["dev_air_quality_lounge_01", "AIR_QUALITY", "Living Room"],
    ["dev_leak_utility_01", "WATER_LEAK", "Utility Room"],
    ["dev_motion_hallway_01", "MOTION_SENSOR", "Hallway"],
    ["dev_energy_meter_01", "ENERGY_METER", "Utility Room"],
    ["dev_contact_backdoor_01", "CONTACT_SENSOR", "Garden"],
    ["dev_weather_garden_01", "WEATHER_STATION", "Garden"],
];
for (const [deviceId, deviceType, room] of devices) {
    database.devices.updateOne(
        { deviceId },
        {
            $set: { homeId: "home_bham_01", deviceType, room, isOnline: true, lastSeenAt: now },
            $setOnInsert: { installedAt: now, firmwareVersion: "1.0.0" },
        },
        { upsert: true },
    );
}

print("Database schema, indexes, and initial home/device seed completed successfully.");
