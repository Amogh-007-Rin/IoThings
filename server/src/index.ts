import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { Elysia, t } from "elysia";
import { connectDB } from "./db/db";
import { config } from "./lib/config";
import { startMqttIngestion } from "./iothings/mqtt";
import { iothingsRouter } from "./iothings/router";
import { authRouter } from "./routes/auth/authRouter";
import getServerHealth from "./lib/logger";
import chalk from "chalk";

async function startServer(): Promise<void> {

    // Awaiting For Database Connection
    await connectDB();

    let mqttClient: ReturnType<typeof startMqttIngestion>;

    const app = (new Elysia() as any)
        .use(
            cors({
                origin: config.clientOrigins,
                credentials: true,
                allowedHeaders: ["Content-Type", "Authorization"],
            }),
        )
        .use(
            swagger({
                documentation: {
                    info: {
                        title: "IoThings Home Automation API",
                        version: "1.0.0",
                        description:
                            "REST and WebSocket telemetry gateway backed by a MongoDB replica set.",
                    },
                    tags: [
                        {
                            name: "Telemetry",
                            description: "Recent device events",
                        },
                        {
                            name: "Analytics",
                            description: "Aggregation pipelines",
                        },
                        {
                            name: "Cluster",
                            description: "Replica set diagnostics",
                        },
                        {
                            name: "GDPR",
                            description: "Data access and erasure controls",
                        },
                    ],
                },
            }),
        )
        .use(authRouter)
        .use(iothingsRouter)
        .get("/health", getServerHealth)
        .ws("/ws/telemetry", {
            query: t.Object({ homeId: t.String() }),
            open(ws: any) {
                ws.subscribe(`home:${ws.data.query.homeId}`);
            },
            message(ws: any, message: unknown) {
                const payload = (
                    typeof message === "string" ? JSON.parse(message) : message
                ) as Record<string, unknown>;
                if (
                    payload?.action === "CONTROL_DEVICE" &&
                    typeof payload.deviceId === "string"
                ) {
                    mqttClient.publish(
                        `iothings/${ws.data.query.homeId}/${payload.deviceId}/command`,
                        JSON.stringify(payload.command ?? {}),
                        { qos: 1 },
                    );
                }
            },
            close(ws: any) {
                ws.unsubscribe(`home:${ws.data.query.homeId}`);
            },
        })
        .listen({ hostname: "0.0.0.0", port: config.port });

    mqttClient = startMqttIngestion({
        brokerUrl: config.mqttUrl,
        publish: (topic, message) => app.server?.publish(topic, message),
    });

    console.log(
        chalk.bold.green(`IoThings server is running at: http://localhost:${app.server?.port}`),
    );

    console.log(
        chalk.green(`Swagger docs available at http://localhost:${app.server?.port}/swagger`),
    );
}

startServer().catch((error: unknown) => {
    console.error(chalk.bold.red("Unable to start server:"), error);
    process.exitCode = 1;
});
