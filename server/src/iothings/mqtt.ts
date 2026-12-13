import mqtt, { type MqttClient } from "mqtt";
import { SystemAlert, Telemetry, type TelemetryStatus } from "./models";
import chalk from "chalk";

type InboundTelemetry = {
    homeId: string;
    deviceId: string;
    deviceType: string;
    room: string;
    timestamp?: string;
    event: string;
    status?: TelemetryStatus;
    telemetry: Record<string, unknown>;
};

function isInboundTelemetry(value: unknown): value is InboundTelemetry {
    if (!value || typeof value !== "object") return false;
    const candidate = value as Partial<InboundTelemetry>;
    return [
        candidate.homeId,
        candidate.deviceId,
        candidate.deviceType,
        candidate.room,
        candidate.event,
        candidate.telemetry,
    ].every(Boolean);
}

export function startMqttIngestion(options: {
    brokerUrl: string;
    publish: (topic: string, message: string) => void;
}): MqttClient {

    const client = mqtt.connect(options.brokerUrl, { reconnectPeriod: 2000 });

    client.on("connect", () => {
        client.subscribe("iothings/+/+/telemetry", { qos: 1 }, (error) => {
            if (error) console.error(chalk.red("[MQTT] Subscription failed:"), error.message);
            else console.log(chalk.blue("[MQTT] Subscribed to iothings/+/+/telemetry"));
        });
    });

    client.on("reconnect", () => console.log(chalk.yellow("[MQTT] Reconnecting to broker...")));
    client.on("error", (error) => console.error(chalk.red("[MQTT] Broker error:"), error.message));

    client.on("message", async (_topic, rawMessage) => {
        try {
            const parsed: unknown = JSON.parse(rawMessage.toString());
            if (!isInboundTelemetry(parsed))
                throw new Error("Telemetry payload is missing required fields");

            const telemetry = await Telemetry.create({
                ...parsed,
                status: parsed.status ?? "NORMAL",
                timestamp: parsed.timestamp ? new Date(parsed.timestamp) : new Date(),
                ingestedAt: new Date(),
            });

            if (telemetry.status === "CRITICAL") {
                const alert = await SystemAlert.create({
                    homeId: telemetry.homeId,
                    deviceId: telemetry.deviceId,
                    severity: "URGENT",
                    message: `CRITICAL event (${telemetry.event}) detected on ${telemetry.deviceId} in ${telemetry.room}`,
                });
                options.publish(
                    `home:${telemetry.homeId}`,
                    JSON.stringify({ type: "CRITICAL_ALERT", payload: alert }),
                );
            }

            options.publish(
                `home:${telemetry.homeId}`,
                JSON.stringify({ type: "TELEMETRY_UPDATE", payload: telemetry }),
            );
        } catch (error) {
            console.error(chalk.red("[MQTT Ingestion Error]"), error instanceof Error ? error.message : error);
        }
    });

    return client;
}
