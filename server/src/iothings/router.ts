import mongoose from "mongoose";
import { Elysia, t } from "elysia";
import { SystemAlert, Telemetry } from "./models";

const statusValues = t.Union([t.Literal("NORMAL"), t.Literal("WARNING"), t.Literal("CRITICAL")]);

function sinceHours(value: string | undefined, fallback = 24): Date {
    const hours = Math.min(Math.max(Number(value ?? fallback), 1), 720);
    return new Date(Date.now() - hours * 60 * 60 * 1000);
}

export const iothingsRouter = new Elysia({ prefix: "/api/v1" })
    .get(
        "/telemetry/:homeId",
        async ({ params: { homeId }, query }) => {
            const limit = Math.min(Math.max(Number(query.limit ?? 50), 1), 500);
            const page = Math.max(Number(query.page ?? 1), 1);
            const filter: Record<string, unknown> = { homeId };
            if (query.deviceType) filter.deviceType = query.deviceType;
            if (query.status) filter.status = query.status;

            const [items, total] = await Promise.all([
                Telemetry.find(filter)
                    .sort({ timestamp: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                Telemetry.countDocuments(filter),
            ]);
            return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
        },
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            query: t.Object({
                limit: t.Optional(t.String()),
                page: t.Optional(t.String()),
                deviceType: t.Optional(t.String()),
                status: t.Optional(statusValues),
            }),
            detail: { summary: "Fetch recent telemetry", tags: ["Telemetry"] },
        },
    )
    .get(
        "/analytics/summary/:homeId",
        async ({ params: { homeId } }) =>
            Telemetry.aggregate([
                { $match: { homeId } },
                {
                    $group: {
                        _id: "$deviceType",
                        totalEvents: { $sum: 1 },
                        criticalAlerts: {
                            $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] },
                        },
                        avgTemp: { $avg: "$telemetry.temperatureCelsius" },
                        avgSmokePpm: { $avg: "$telemetry.smokePpm" },
                        lastSeen: { $max: "$timestamp" },
                    },
                },
                { $sort: { totalEvents: -1 } },
            ]),
        { detail: { summary: "Summarize telemetry by device type", tags: ["Analytics"] } },
    )
    .get(
        "/analytics/sensors/:homeId",
        async ({ params: { homeId }, query }) =>
            Telemetry.aggregate([
                { $match: { homeId, timestamp: { $gte: sinceHours(query.hours) } } },
                {
                    $group: {
                        _id: { deviceId: "$deviceId", deviceType: "$deviceType", room: "$room" },
                        totalEvents: { $sum: 1 },
                        warningEvents: { $sum: { $cond: [{ $eq: ["$status", "WARNING"] }, 1, 0] } },
                        criticalEvents: {
                            $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] },
                        },
                        avgTemperature: { $avg: "$telemetry.temperatureCelsius" },
                        avgHumidity: { $avg: "$telemetry.humidityPercent" },
                        avgSmokePpm: { $avg: "$telemetry.smokePpm" },
                        avgPowerWatts: { $avg: "$telemetry.powerWatts" },
                        avgEnergyKwh: { $avg: "$telemetry.energyKwh" },
                        lastSeen: { $max: "$timestamp" },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        deviceId: "$_id.deviceId",
                        deviceType: "$_id.deviceType",
                        room: "$_id.room",
                        totalEvents: 1,
                        warningEvents: 1,
                        criticalEvents: 1,
                        avgTemperature: 1,
                        avgHumidity: 1,
                        avgSmokePpm: 1,
                        avgPowerWatts: 1,
                        avgEnergyKwh: 1,
                        lastSeen: 1,
                    },
                },
                { $sort: { totalEvents: -1 } },
            ]),
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            query: t.Object({ hours: t.Optional(t.String()) }),
            detail: {
                summary: "Compare telemetry health and volume by sensor",
                tags: ["Analytics"],
            },
        },
    )
    .get(
        "/analytics/sensors/:homeId/:deviceId/timeline",
        async ({ params: { homeId, deviceId }, query }) =>
            Telemetry.aggregate([
                { $match: { homeId, deviceId, timestamp: { $gte: sinceHours(query.hours, 168) } } },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: "%Y-%m-%dT%H:00:00.000Z", date: "$timestamp" },
                        },
                        events: { $sum: 1 },
                        critical: { $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] } },
                        avgTemperature: { $avg: "$telemetry.temperatureCelsius" },
                        avgHumidity: { $avg: "$telemetry.humidityPercent" },
                        avgPowerWatts: { $avg: "$telemetry.powerWatts" },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        bucket: "$_id",
                        events: 1,
                        critical: 1,
                        avgTemperature: 1,
                        avgHumidity: 1,
                        avgPowerWatts: 1,
                    },
                },
                { $sort: { bucket: 1 } },
            ]),
        {
            params: t.Object({
                homeId: t.String({ minLength: 1 }),
                deviceId: t.String({ minLength: 1 }),
            }),
            query: t.Object({ hours: t.Optional(t.String()) }),
            detail: { summary: "Return hourly analytics for one sensor", tags: ["Analytics"] },
        },
    )
    .get(
        "/analytics/events/:homeId",
        async ({ params: { homeId }, query }) =>
            Telemetry.aggregate([
                { $match: { homeId, timestamp: { $gte: sinceHours(query.hours) } } },
                {
                    $group: {
                        _id: "$event",
                        totalEvents: { $sum: 1 },
                        warningEvents: { $sum: { $cond: [{ $eq: ["$status", "WARNING"] }, 1, 0] } },
                        criticalEvents: {
                            $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] },
                        },
                        lastSeen: { $max: "$timestamp" },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        event: "$_id",
                        totalEvents: 1,
                        warningEvents: 1,
                        criticalEvents: 1,
                        lastSeen: 1,
                    },
                },
                { $sort: { totalEvents: -1 } },
            ]),
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            query: t.Object({ hours: t.Optional(t.String()) }),
            detail: { summary: "Rank event types and alert rates", tags: ["Analytics"] },
        },
    )
    .get(
        "/analytics/rooms/:homeId",
        async ({ params: { homeId }, query }) =>
            Telemetry.aggregate([
                { $match: { homeId, timestamp: { $gte: sinceHours(query.hours) } } },
                {
                    $group: {
                        _id: "$room",
                        totalEvents: { $sum: 1 },
                        devices: { $addToSet: "$deviceId" },
                        criticalEvents: {
                            $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] },
                        },
                        avgTemperature: { $avg: "$telemetry.temperatureCelsius" },
                        avgHumidity: { $avg: "$telemetry.humidityPercent" },
                        lastSeen: { $max: "$timestamp" },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        room: "$_id",
                        totalEvents: 1,
                        deviceCount: { $size: "$devices" },
                        criticalEvents: 1,
                        avgTemperature: 1,
                        avgHumidity: 1,
                        lastSeen: 1,
                    },
                },
                { $sort: { totalEvents: -1 } },
            ]),
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            query: t.Object({ hours: t.Optional(t.String()) }),
            detail: { summary: "Compare activity and risk by room", tags: ["Analytics"] },
        },
    )
    .get(
        "/analytics/status/:homeId",
        async ({ params: { homeId }, query }) =>
            Telemetry.aggregate([
                { $match: { homeId, timestamp: { $gte: sinceHours(query.hours) } } },
                { $group: { _id: "$status", totalEvents: { $sum: 1 } } },
                { $project: { _id: 0, status: "$_id", totalEvents: 1 } },
                { $sort: { totalEvents: -1 } },
            ]),
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            query: t.Object({ hours: t.Optional(t.String()) }),
            detail: { summary: "Summarize telemetry status distribution", tags: ["Analytics"] },
        },
    )
    .get(
        "/analytics/hourly/:homeId",
        async ({ params: { homeId }, query }) => {
            const since = sinceHours(query.hours, 24);
            return Telemetry.aggregate([
                { $match: { homeId, timestamp: { $gte: since } } },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: "%Y-%m-%dT%H:00:00.000Z", date: "$timestamp" },
                        },
                        eventCount: { $sum: 1 },
                        criticalCount: {
                            $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] },
                        },
                        avgTemperature: { $avg: "$telemetry.temperatureCelsius" },
                    },
                },
                { $sort: { _id: 1 } },
            ]);
        },
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            query: t.Object({ hours: t.Optional(t.String()) }),
            detail: { summary: "Return hourly telemetry aggregates", tags: ["Analytics"] },
        },
    )
    .get(
        "/cluster/status",
        async () => {
            const adminDb = mongoose.connection.db?.admin();
            if (!adminDb) return { connected: false, members: [] };
            const status = await adminDb.command({ replSetGetStatus: 1 });
            return {
                connected: true,
                setName: status.set,
                date: status.date,
                members: status.members.map(
                    (member: {
                        _id: number;
                        name: string;
                        stateStr: string;
                        health: number;
                        uptime: number;
                    }) => ({
                        id: member._id,
                        name: member.name,
                        stateStr: member.stateStr,
                        health: member.health,
                        uptime: member.uptime,
                    }),
                ),
            };
        },
        { detail: { summary: "Inspect MongoDB replica set health", tags: ["Cluster"] } },
    )
    .get(
        "/alerts/:homeId",
        ({ params: { homeId } }) =>
            SystemAlert.find({ homeId }).sort({ createdAt: -1 }).limit(50).lean(),
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            detail: { summary: "List active system alerts", tags: ["Alerts"] },
        },
    )
    .get(
        "/gdpr/export/:homeId",
        async ({ params: { homeId } }) => {
            const [telemetry, alerts] = await Promise.all([
                Telemetry.find({ homeId }).sort({ timestamp: -1 }).lean(),
                SystemAlert.find({ homeId }).sort({ createdAt: -1 }).lean(),
            ]);
            return {
                article: "UK GDPR Article 15 (Right of Access)",
                exportedAt: new Date(),
                homeId,
                telemetry,
                alerts,
            };
        },
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            detail: { summary: "Export home data as JSON", tags: ["GDPR"] },
        },
    )
    .delete(
        "/gdpr/erasure/:homeId",
        async ({ params: { homeId } }) => {
            const [deletedTelemetry, deletedAlerts] = await Promise.all([
                Telemetry.deleteMany({ homeId }),
                SystemAlert.deleteMany({ homeId }),
            ]);
            return {
                compliant: true,
                article: "UK GDPR Article 17 (Right to Erasure)",
                deletedTelemetryCount: deletedTelemetry.deletedCount,
                deletedAlertsCount: deletedAlerts.deletedCount,
            };
        },
        {
            params: t.Object({ homeId: t.String({ minLength: 1 }) }),
            detail: { summary: "Erase home telemetry and alerts", tags: ["GDPR"] },
        },
    );
