import mqtt from "mqtt";
import { sensorDefinitions } from "./sensor-catalog";
import chalk from "chalk";

const brokerUrl = process.env.MQTT_URL ?? "mqtt://localhost:1883";
const homeId = process.env.HOME_ID ?? "home_bham_01";
const intervalMs = Number(process.env.SIMULATOR_INTERVAL_MS ?? 2000);
const client = mqtt.connect(brokerUrl, { reconnectPeriod: 2000 });
let timer: ReturnType<typeof setInterval> | undefined;

client.on("connect", () => {
    // Log The Connection
    console.log(
        chalk.green(
            `[Simulator] Connected to ${brokerUrl} -> streaming data from ${homeId}`,
        ),
    );

    // Create Event Timer -> Triggers Once Every 2 Seconds
    timer = setInterval(() => {
        const sensor =
            sensorDefinitions[
                Math.floor(Math.random() * sensorDefinitions.length)
            ];

        // Get The Reading And Prepare The Sensor Playload
        const reading = sensor.generateReading();
        const payload = {
            homeId,
            deviceId: sensor.deviceId,
            deviceType: sensor.deviceType,
            room: sensor.room,
            timestamp: new Date().toISOString(),
            ...reading,
        };

        // Publish Playload To The Topic Pool
        const topic = `iothings/${homeId}/${sensor.deviceId}/telemetry`;
        client.publish(topic, JSON.stringify(payload), { qos: 1 }, (error) => {
            if (error)
                console.error(
                    chalk.red("[Simulator] Publish failed:"),
                    error.message,
                );
            else {
                let sensorMessage;
                switch (reading.status) {
                    case "NORMAL": {
                        sensorMessage = chalk.green("NORMAL");
                        break;
                    }
                    case "WARNING": {
                        sensorMessage = chalk.yellow("WARNING");
                        break;
                    }
                    case "CRITICAL": {
                        sensorMessage = chalk.red("CRITICAL");
                        break;
                    }
                    default: {
                        sensorMessage = chalk.blue("Connecting....");
                    }
                }
                console.log(
                    `${chalk.bold.green("[PUB]")} ${topic} -> ${reading.event} (${sensorMessage})`,
                );
            }
        });
    }, intervalMs);
});

client.on("error", (error) =>
    console.error(
        chalk.bold.red(
            "[Simulator] MQTT error - Unable To Connet To MQTT Broker :-",
            error.message,
        ),
    ),
);

// Clear The Timer
for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
        if (timer) clearInterval(timer);
        client.end(true, () => process.exit(0));
    });
}
