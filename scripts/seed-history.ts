import { MongoClient } from "mongodb";
import { sensorDefinitions } from "./sensor-catalog";
import chalk from "chalk";

const mongoUrl = process.env.MONGO_URL ?? "mongodb://localhost:27017,localhost:27018,localhost:27019/iothings_db?replicaSet=rs0&w=majority";
const homeId = process.env.HOME_ID ?? "home_bham_01";
const count = Number(process.env.HISTORY_COUNT ?? 2000);

// Telemetry
const telemetry = Array.from({ length: count }, (_, index) => {
    const sensor = sensorDefinitions[index % sensorDefinitions.length];
    const timestamp = new Date( Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000);
    const reading = sensor.generateReading();
    const status = Math.random() < 0.04 ? "CRITICAL" : reading.status === "NORMAL" && Math.random() < 0.12 ? "WARNING": reading.status;

    return {
        homeId,
        deviceId: sensor.deviceId,
        deviceType: sensor.deviceType,
        room: sensor.room,
        timestamp,
        event: status === "CRITICAL" ? "ALARM_TRIGGERED" : reading.event,
        status,
        telemetry: reading.telemetry,
        ingestedAt: new Date(timestamp.getTime() + Math.random() * 5000),
    };
});

const client = new MongoClient(mongoUrl, { retryWrites: true, w: "majority" });
try {
    await client.connect();
    console.log(chalk.bold.green("Connected To Database Successfully"));
} catch (error) {
    console.log(chalk.bold.red("Error While Connecting To Database"));
}


try {
    const result = await client
        .db("iothings_db")
        .collection("sensor_telemetry")
        .insertMany(telemetry, { ordered: false });
    console.log(
        `[History Seeder] Inserted ${result.insertedCount} records for ${homeId}.`,
    );
} finally {
    await client.close();
}
