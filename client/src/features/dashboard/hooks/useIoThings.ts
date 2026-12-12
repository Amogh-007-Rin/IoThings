import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL, apiRequest } from "@/lib/api";

export type TelemetryStatus = "NORMAL" | "WARNING" | "CRITICAL";

export interface TelemetryRecord {
    _id?: string;
    homeId: string;
    deviceId: string;
    deviceType: string;
    room: string;
    timestamp: string;
    event: string;
    status: TelemetryStatus;
    telemetry: Record<string, number | string | boolean | null>;
}

export interface AlertRecord {
    _id?: string;
    homeId: string;
    deviceId: string;
    severity: string;
    message: string;
    createdAt: string;
}

export interface ClusterMember {
    id: number;
    name: string;
    stateStr: string;
    health: number;
    uptime: number;
}

export interface HourlyPoint {
    _id: string;
    eventCount: number;
    criticalCount: number;
    avgTemperature?: number;
}

export interface SummaryPoint {
    _id: string;
    totalEvents: number;
    criticalAlerts: number;
    avgTemp?: number;
    avgSmokePpm?: number;
    lastSeen?: string;
}

export interface SensorAnalytics {
    deviceId: string;
    deviceType: string;
    room: string;
    totalEvents: number;
    warningEvents: number;
    criticalEvents: number;
    avgTemperature?: number;
    avgHumidity?: number;
    avgSmokePpm?: number;
    avgPowerWatts?: number;
    avgEnergyKwh?: number;
    lastSeen?: string;
}

export interface EventAnalytics {
    event: string;
    totalEvents: number;
    warningEvents: number;
    criticalEvents: number;
    lastSeen?: string;
}

export interface RoomAnalytics {
    room: string;
    totalEvents: number;
    deviceCount: number;
    criticalEvents: number;
    avgTemperature?: number;
    avgHumidity?: number;
    lastSeen?: string;
}

export interface StatusAnalytics {
    status: TelemetryStatus;
    totalEvents: number;
}

export interface SensorTimelinePoint {
    bucket: string;
    events: number;
    critical: number;
    avgTemperature?: number;
    avgHumidity?: number;
    avgPowerWatts?: number;
}

const homeId = "home_bham_01";

function websocketUrl() {
    return `${API_BASE_URL.replace(/^http/, "ws")}/ws/telemetry?homeId=${encodeURIComponent(homeId)}`;
}

export function useIoThings(hours = 24) {
    const [telemetry, setTelemetry] = useState<TelemetryRecord[]>([]);
    const [alerts, setAlerts] = useState<AlertRecord[]>([]);
    const [summary, setSummary] = useState<SummaryPoint[]>([]);
    const [hourly, setHourly] = useState<HourlyPoint[]>([]);
    const [sensorAnalytics, setSensorAnalytics] = useState<SensorAnalytics[]>([]);
    const [eventAnalytics, setEventAnalytics] = useState<EventAnalytics[]>([]);
    const [roomAnalytics, setRoomAnalytics] = useState<RoomAnalytics[]>([]);
    const [statusAnalytics, setStatusAnalytics] = useState<StatusAnalytics[]>([]);
    const [cluster, setCluster] = useState<ClusterMember[]>([]);
    const [socketState, setSocketState] = useState<"connecting" | "live" | "offline">("connecting");
    const [isLoading, setIsLoading] = useState(true);
    const [isClusterLoading, setIsClusterLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadCluster = useCallback(async (silent = false) => {
        if (!silent) setIsClusterLoading(true);
        try {
            const response = await apiRequest<{ members: ClusterMember[] }>(
                "/api/v1/cluster/status",
            );
            setCluster(response.members);
        } catch {
            setCluster([]);
        } finally {
            setIsClusterLoading(false);
        }
    }, []);

    const loadData = useCallback(
        async (silent = false) => {
            if (!silent) setIsLoading(true);
            try {
                const range = `?hours=${hours}`;
                const [
                    recent,
                    nextSummary,
                    nextHourly,
                    nextAlerts,
                    nextSensors,
                    nextEvents,
                    nextRooms,
                    nextStatuses,
                ] = await Promise.all([
                    apiRequest<{ items: TelemetryRecord[] }>(
                        `/api/v1/telemetry/${homeId}?limit=100`,
                    ),
                    apiRequest<SummaryPoint[]>(`/api/v1/analytics/summary/${homeId}`),
                    apiRequest<HourlyPoint[]>(`/api/v1/analytics/hourly/${homeId}${range}`),
                    apiRequest<AlertRecord[]>(`/api/v1/alerts/${homeId}`),
                    apiRequest<SensorAnalytics[]>(`/api/v1/analytics/sensors/${homeId}${range}`),
                    apiRequest<EventAnalytics[]>(`/api/v1/analytics/events/${homeId}${range}`),
                    apiRequest<RoomAnalytics[]>(`/api/v1/analytics/rooms/${homeId}${range}`),
                    apiRequest<StatusAnalytics[]>(`/api/v1/analytics/status/${homeId}${range}`),
                ]);
                setTelemetry(recent.items);
                setSummary(nextSummary);
                setHourly(nextHourly);
                setAlerts(nextAlerts);
                setSensorAnalytics(nextSensors);
                setEventAnalytics(nextEvents);
                setRoomAnalytics(nextRooms);
                setStatusAnalytics(nextStatuses);
                setError(null);
            } catch (requestError) {
                setError(
                    requestError instanceof Error
                        ? requestError.message
                        : "Unable to reach the IoThings API",
                );
            } finally {
                setIsLoading(false);
            }
        },
        [hours],
    );

    useEffect(() => {
        // The fetch is intentionally started when the hook mounts or the analysis window changes.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadData();
        void loadCluster();
        const interval = window.setInterval(() => {
            void loadData(true);
            void loadCluster(true);
        }, 5000);
        return () => window.clearInterval(interval);
    }, [loadCluster, loadData]);

    useEffect(() => {
        const socket = new WebSocket(websocketUrl());
        socket.onopen = () => setSocketState("live");
        socket.onclose = () => setSocketState("offline");
        socket.onerror = () => setSocketState("offline");
        socket.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data) as {
                    type: string;
                    payload: TelemetryRecord | AlertRecord;
                };
                if (message.type === "TELEMETRY_UPDATE") {
                    setTelemetry((current) =>
                        [message.payload as TelemetryRecord, ...current].slice(0, 100),
                    );
                }
                if (message.type === "CRITICAL_ALERT") {
                    setAlerts((current) =>
                        [message.payload as AlertRecord, ...current].slice(0, 50),
                    );
                }
            } catch {
                // Ignore malformed frames without interrupting the live stream.
            }
        };
        return () => socket.close();
    }, []);

    const getSensorTimeline = useCallback((deviceId: string, timelineHours = 168) => {
        return apiRequest<SensorTimelinePoint[]>(
            `/api/v1/analytics/sensors/${homeId}/${encodeURIComponent(deviceId)}/timeline?hours=${timelineHours}`,
        );
    }, []);

    const controlDevice = useCallback((deviceId: string, command: Record<string, unknown>) => {
        const socket = new WebSocket(websocketUrl());
        socket.onopen = () => {
            socket.send(JSON.stringify({ action: "CONTROL_DEVICE", deviceId, command }));
            window.setTimeout(() => socket.close(), 200);
        };
    }, []);

    const exportData = useCallback(async () => {
        const data = await apiRequest<Record<string, unknown>>(`/api/v1/gdpr/export/${homeId}`);
        const blob = new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${homeId}-data-export.json`;
        anchor.click();
        URL.revokeObjectURL(url);
    }, []);

    const purgeData = useCallback(async () => {
        await apiRequest(`/api/v1/gdpr/erasure/${homeId}`, { method: "DELETE" });
        setTelemetry([]);
        setAlerts([]);
        await loadData();
    }, [loadData]);

    const totalEvents = summary.reduce((total, item) => total + item.totalEvents, 0);
    const criticalAlerts = summary.reduce((total, item) => total + item.criticalAlerts, 0);
    const activeDevices = sensorAnalytics.length || summary.length;
    const averageTemperature = sensorAnalytics
        .filter((item) => item.avgTemperature != null)
        .reduce(
            (total, item, _index, values) => total + (item.avgTemperature ?? 0) / values.length,
            0,
        );

    const refresh = useCallback(async () => {
        await Promise.all([loadData(true), loadCluster(true)]);
    }, [loadCluster, loadData]);

    return {
        telemetry,
        alerts,
        summary,
        hourly,
        sensorAnalytics,
        eventAnalytics,
        roomAnalytics,
        statusAnalytics,
        cluster,
        socketState,
        isLoading,
        isClusterLoading,
        error,
        totalEvents,
        criticalAlerts,
        activeDevices,
        averageTemperature,
        controlDevice,
        exportData,
        purgeData,
        getSensorTimeline,
        refresh,
    };
}

export { homeId };
