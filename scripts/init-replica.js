import { MongoClient } from "mongodb";

const replicaSetName = "rs0";
const databaseName = "iothings_db";
const defaultMongoUrl = "mongodb://127.0.0.1:27017/iothings_db?directConnection=true";
const defaultReplicaHosts = [
    "127.0.0.1:27017",
    "127.0.0.1:27018",
    "127.0.0.1:27019",
];

function sleep(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function parseReplicaHosts() {
    const rawHosts = process.env.REPLICA_HOSTS?.trim();

    if (!rawHosts) {
        return null;
    }

    const hosts = rawHosts
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean);

    if (hosts.length === 0) {
        throw new Error("REPLICA_HOSTS must include at least one host.");
    }

    return hosts;
}

function buildMembers(hosts) {
    return hosts.map((host, _id) => ({
        _id,
        host,
        priority: _id === 0 ? 2 : 1,
    }));
}

function sameIndexKey(left, right) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);

    return (
        leftKeys.length === rightKeys.length &&
        leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key])
    );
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
    const message = String(error?.message ?? error ?? "");

    return (
        error?.code === 94 ||
        error?.codeName === "NotYetInitialized" ||
        /no replset config/i.test(message) ||
        /notyetinitialized/i.test(message)
    );
}

function assertCommandOk(result, action) {
    if (!result || result.ok !== 1) {
        throw new Error(action + " failed: " + (result?.errmsg ?? JSON.stringify(result)));
    }
}

async function getReplicaConfig(adminDb) {
    try {
        const result = await adminDb.command({ replSetGetConfig: 1 });
        assertCommandOk(result, "replSetGetConfig");
        return result.config;
    } catch (error) {
        if (isNotYetInitializedError(error)) {
            return null;
        }

        throw error;
    }
}

async function getReplicaStatus(adminDb) {
    const result = await adminDb.command({ replSetGetStatus: 1 });
    assertCommandOk(result, "replSetGetStatus");
    return result;
}

async function reconfigureReplicaSet(adminDb, currentConfig, nextMembers) {
    const { term: _term, ...baseConfig } = currentConfig;
    const nextConfig = {
        ...baseConfig,
        members: nextMembers,
        version: (currentConfig.version ?? 1) + 1,
    };
    const hello = await adminDb.command({ hello: 1 });

    if (hello.isWritablePrimary || hello.ismaster) {
        assertCommandOk(
            await adminDb.command({ replSetReconfig: nextConfig }),
            "replSetReconfig",
        );
        return;
    }

    try {
        const status = await getReplicaStatus(adminDb);
        const primaryMember = status.members?.find((member) => member.stateStr === "PRIMARY");

        if (primaryMember) {
            const primaryClient = new MongoClient(
                "mongodb://" + primaryMember.name + "/?directConnection=true",
                {
                    serverSelectionTimeoutMS: 5000,
                },
            );

            try {
                await primaryClient.connect();
                const primaryAdminDb = primaryClient.db("admin");
                const primaryHello = await primaryAdminDb.command({ hello: 1 });

                if (primaryHello.isWritablePrimary || primaryHello.ismaster) {
                    const primaryConfig = await getReplicaConfig(primaryAdminDb);
                    const { term: _primaryTerm, ...primaryBaseConfig } = primaryConfig;
                    assertCommandOk(
                        await primaryAdminDb.command({
                            replSetReconfig: {
                                ...primaryBaseConfig,
                                members: nextMembers,
                                version: (primaryConfig.version ?? 1) + 1,
                            },
                        }),
                        "replSetReconfig on primary",
                    );
                    return;
                }
            } finally {
                await primaryClient.close();
            }
        }
    } catch (_error) {
        // A forced reconfiguration is the fallback when the primary is not reachable.
    }

    assertCommandOk(
        await adminDb.command({ replSetReconfig: nextConfig, force: true }),
        "replSetReconfig (force)",
    );
}

async function waitForWritablePrimary(adminDb, directClient, memberCount) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
        try {
            const status = await getReplicaStatus(adminDb);
            const healthyMembers = status.members?.filter((member) => member.health === 1) ?? [];
            const primaryMember = status.members?.find(
                (member) => member.stateStr === "PRIMARY",
            );
            const hello = await adminDb.command({ hello: 1 });

            if (
                healthyMembers.length === memberCount &&
                primaryMember &&
                (hello.isWritablePrimary || hello.ismaster)
            ) {
                return directClient;
            }

            if (healthyMembers.length === memberCount && primaryMember) {
                const primaryClient = new MongoClient(
                    "mongodb://" + primaryMember.name + "/?directConnection=true",
                    {
                        serverSelectionTimeoutMS: 5000,
                    },
                );

                try {
                    await primaryClient.connect();
                    const primaryAdminDb = primaryClient.db("admin");
                    const primaryHello = await primaryAdminDb.command({ hello: 1 });

                    if (primaryHello.isWritablePrimary || primaryHello.ismaster) {
                        return primaryClient;
                    }
                } catch (_error) {
                    await primaryClient.close();
                }
            }
        } catch (_error) {
            // Elections and replica-set reconfiguration can take a few seconds.
        }

        await sleep(1000);
    }

    throw new Error(
        "Replica set rs0 did not elect a writable primary with all members healthy within 30 seconds.",
    );
}

async function ensureIndex(collection, key, options) {
    const existingIndexes = await collection.listIndexes().toArray();
    const existing = existingIndexes.find((index) => sameIndexKey(index.key, key));

    if (existing) {
        console.log("Index " + existing.name + " already covers " + JSON.stringify(key) + ".");
        return existing.name;
    }

    const created = await collection.createIndex(key, options);
    console.log("Created index " + created + ".");
    return created;
}

async function ensureSchema(database) {
    const collectionNames = ["users", "homes", "devices", "sensor_telemetry", "system_alerts"];
    const existingCollections = new Set(
        (await database.listCollections({}, { nameOnly: true }).toArray()).map(
            (collection) => collection.name,
        ),
    );

    for (const name of collectionNames) {
        if (!existingCollections.has(name)) {
            await database.createCollection(name);
        }
    }

    await ensureIndex(
        database.collection("users"),
        { email: 1 },
        { unique: true, name: "idx_user_email_unique" },
    );
    await ensureIndex(
        database.collection("homes"),
        { homeId: 1 },
        { unique: true, name: "idx_home_id_unique" },
    );
    await ensureIndex(
        database.collection("devices"),
        { deviceId: 1 },
        { unique: true, name: "idx_device_id_unique" },
    );
    await ensureIndex(
        database.collection("devices"),
        { homeId: 1, isOnline: 1 },
        { name: "idx_home_device_status" },
    );
    await ensureIndex(
        database.collection("sensor_telemetry"),
        { homeId: 1, timestamp: -1 },
        { name: "idx_home_timeline" },
    );
    await ensureIndex(
        database.collection("sensor_telemetry"),
        { homeId: 1, deviceType: 1, timestamp: -1 },
        { name: "idx_home_devicetype_timeline" },
    );
    await ensureIndex(
        database.collection("sensor_telemetry"),
        { homeId: 1, status: 1, timestamp: -1 },
        { name: "idx_home_critical_status" },
    );
    await ensureIndex(
        database.collection("sensor_telemetry"),
        { timestamp: 1 },
        { expireAfterSeconds: 7_776_000, name: "idx_gdpr_90d_ttl" },
    );
    await ensureIndex(
        database.collection("system_alerts"),
        { homeId: 1, createdAt: -1 },
        { name: "idx_home_alerts" },
    );

    const now = new Date();
    await database.collection("homes").updateOne(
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
                gdprConsent: {
                    telemetryRetentionDays: 90,
                    analyticsAllowed: true,
                    updatedAt: now,
                },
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
        await database.collection("devices").updateOne(
            { deviceId },
            {
                $set: {
                    homeId: "home_bham_01",
                    deviceType,
                    room,
                    isOnline: true,
                    lastSeenAt: now,
                },
                $setOnInsert: {
                    installedAt: now,
                    firmwareVersion: "1.0.0",
                },
            },
            { upsert: true },
        );
    }

    console.log("Database schema, indexes, and initial home/device seed completed successfully.");
}

async function main() {
    const mongoUrl = process.env.MONGO_URL || defaultMongoUrl;
    const configuredHosts = parseReplicaHosts();
    const directClient = new MongoClient(mongoUrl, {
        directConnection: true,
        serverSelectionTimeoutMS: 5000,
    });

    await directClient.connect();
    let writableClient = directClient;

    try {
        const adminDb = directClient.db("admin");
        const currentConfig = await getReplicaConfig(adminDb);
        const targetMembers = buildMembers(
            configuredHosts ??
                currentConfig?.members?.map((member) => member.host) ??
                defaultReplicaHosts,
        );

        if (currentConfig) {
            if (currentConfig._id !== replicaSetName) {
                throw new Error(
                    "MongoDB is already configured with replica set " +
                        currentConfig._id +
                        ", expected " +
                        replicaSetName +
                        ".",
                );
            }

            if (configuredHosts && !sameMembers(currentConfig.members, targetMembers)) {
                await reconfigureReplicaSet(adminDb, currentConfig, targetMembers);
                console.log("Replica set rs0 member addresses were updated.");
            } else {
                console.log("Replica set rs0 is already initialized.");
            }
        } else {
            assertCommandOk(
                await adminDb.command({
                    replSetInitiate: { _id: replicaSetName, members: targetMembers },
                }),
                "replSetInitiate",
            );
            console.log("Replica set rs0 initialized.");
        }

        writableClient = await waitForWritablePrimary(
            adminDb,
            directClient,
            targetMembers.length,
        );
        await ensureSchema(writableClient.db(databaseName));
    } finally {
        if (writableClient !== directClient) {
            await writableClient.close();
        }
        await directClient.close();
    }
}

await main().catch((error) => {
    console.error("Replica initialization failed: " + error.message);
    process.exitCode = 1;
});
