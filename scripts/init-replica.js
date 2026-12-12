const replicaSetName = "rs0";

const rawReplicaHosts =
    typeof process !== "undefined" && process.env && process.env.REPLICA_HOSTS
        ? String(process.env.REPLICA_HOSTS).trim()
        : "";
const replicaHosts = (
    rawReplicaHosts ||
    "host.docker.internal:27017,host.docker.internal:27018,host.docker.internal:27019"
)
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);

if (replicaHosts.length === 0) {
    throw new Error("REPLICA_HOSTS must include at least one host.");
}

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

function sameMembers(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
        return false;
    }
    const leftById = [...left].sort((a, b) => a._id - b._id);
    const rightById = [...right].sort((a, b) => a._id - b._id);
    return leftById.every(
        (member, index) =>
            member._id === rightById[index]._id &&
            member.host === rightById[index].host &&
            (member.priority ?? 1) === (rightById[index].priority ?? 1),
    );
}

function isNotYetInitializedError(error) {
    const message = String(
        error && typeof error === "object" && "message" in error ? error.message : error || "",
    );
    return (
        Boolean(error && (error.code === 94 || error.codeName === "NotYetInitialized")) ||
        /no replset config/i.test(message) ||
        /NotYetInitialized/i.test(message)
    );
}

function assertCommandOk(result, action) {
    if (result && result.ok === 0) {
        throw new Error(`${action} failed: ${result.errmsg ?? JSON.stringify(result)}`);
    }
}

function reconfigureReplicaSet(currentConfig, nextMembers) {
    const { term: _term, ...baseConfig } = currentConfig;
    const nextConfig = {
        ...baseConfig,
        members: nextMembers,
        version: (currentConfig.version ?? 1) + 1,
    };

    if (db.hello().isWritablePrimary) {
        assertCommandOk(rs.reconfig(nextConfig), "rs.reconfig");
        return;
    }

    try {
        const status = rs.status();
        const primaryMember = Array.isArray(status.members)
            ? status.members.find((member) => member.stateStr === "PRIMARY")
            : null;
        if (primaryMember && !primaryMember.self) {
            const primaryAdminDb = new Mongo(primaryMember.name).getDB("admin");
            if (primaryAdminDb.hello().isWritablePrimary) {
                const configResp = primaryAdminDb.runCommand({ replSetGetConfig: 1 });
                assertCommandOk(configResp, "replSetGetConfig");
                const { term: _primaryTerm, ...primaryBaseConfig } = configResp.config;
                const reconfigResp = primaryAdminDb.runCommand({
                    replSetReconfig: {
                        ...primaryBaseConfig,
                        members: nextMembers,
                        version: (configResp.config.version ?? 1) + 1,
                    },
                });
                assertCommandOk(reconfigResp, "replSetReconfig");
                return;
            }
        }
    } catch (_error) {
        // Fall back to a forced reconfig when no primary is reachable.
    }

    assertCommandOk(rs.reconfig(nextConfig, { force: true }), "rs.reconfig (force)");
}

let replicaSetConfig = null;
try {
    replicaSetConfig = rs.conf();
} catch (error) {
    // A missing replica-set configuration is the only case that requires initiation.
    if (!isNotYetInitializedError(error)) {
        throw error;
    }
}

if (replicaSetConfig) {
    if (replicaSetConfig._id !== replicaSetName) {
        throw new Error(
            `MongoDB is already configured with replica set ${replicaSetConfig._id}, expected ${replicaSetName}.`,
        );
    }

    if (!sameMembers(replicaSetConfig.members, members)) {
        reconfigureReplicaSet(replicaSetConfig, members);
        print("Replica set rs0 member addresses were updated.");
    } else {
        print("Replica set rs0 is already initialized.");
    }
} else {
    assertCommandOk(rs.initiate({ _id: replicaSetName, members }), "rs.initiate");
    print("Replica set rs0 initialized.");
}

let database = null;
for (let attempt = 0; attempt < 30 && !database; attempt += 1) {
    try {
        const status = rs.status();
        const statusMembers = Array.isArray(status.members) ? status.members : [];
        const healthyMembers = statusMembers.filter((member) => member.health === 1).length;
        const primaryMember = statusMembers.find((member) => member.stateStr === "PRIMARY");

        if (healthyMembers === members.length && primaryMember) {
            if (primaryMember.self && db.hello().isWritablePrimary) {
                database = db.getSiblingDB("iothings_db");
            } else if (!primaryMember.self && attempt >= 10) {
                const candidateDb = new Mongo(primaryMember.name).getDB("iothings_db");
                if (candidateDb.hello().isWritablePrimary) {
                    database = candidateDb;
                }
            }
        }
    } catch (_error) {
        // The election or a forced reconfiguration can take a few seconds.
    }
    if (!database) sleep(1000);
}

if (!database) {
    throw new Error(
        "Replica set rs0 did not elect a writable primary with all members healthy within 30 seconds.",
    );
}

const collectionNames = ["users", "homes", "devices", "sensor_telemetry", "system_alerts"];
const existingCollections = new Set(database.getCollectionNames());
for (const name of collectionNames) {
    if (!existingCollections.has(name)) database.createCollection(name);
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
