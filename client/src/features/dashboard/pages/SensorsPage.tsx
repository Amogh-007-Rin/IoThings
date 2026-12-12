import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, Radio, Search, Thermometer } from "lucide-react";
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useIoThings, type SensorTimelinePoint } from "@/features/dashboard/hooks/useIoThings";
import {
    EmptyState,
    formatNumber,
    Metric,
    PageIntro,
} from "@/features/dashboard/components/dashboard-ui";

export default function SensorsPage() {
    const { sensorAnalytics, getSensorTimeline, error } = useIoThings(168);
    const [search, setSearch] = useState("");
    const [selectedDevice, setSelectedDevice] = useState("");
    const [timeline, setTimeline] = useState<SensorTimelinePoint[]>([]);

    const activeDeviceId = selectedDevice || sensorAnalytics[0]?.deviceId || "";

    useEffect(() => {
        if (!activeDeviceId) return;
        void getSensorTimeline(activeDeviceId)
            .then(setTimeline)
            .catch(() => setTimeline([]));
    }, [activeDeviceId, getSensorTimeline]);

    const filteredSensors = useMemo(
        () =>
            sensorAnalytics.filter((sensor) =>
                `${sensor.deviceId} ${sensor.deviceType} ${sensor.room}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
            ),
        [search, sensorAnalytics],
    );
    const selected = sensorAnalytics.find((sensor) => sensor.deviceId === activeDeviceId);
    const timelineData = timeline.map((item) => ({
        ...item,
        hour: new Date(item.bucket).toLocaleDateString("en-GB", {
            day: "2-digit",
            hour: "2-digit",
        }),
    }));
    const totalCritical = sensorAnalytics.reduce((sum, sensor) => sum + sensor.criticalEvents, 0);
    const avgEvents = sensorAnalytics.length
        ? sensorAnalytics.reduce((sum, sensor) => sum + sensor.totalEvents, 0) /
          sensorAnalytics.length
        : 0;

    return (
        <div className="space-y-6">
            <PageIntro
                eyebrow="Sensor intelligence"
                title="Every sensor, one view"
                description="Compare device volume, reliability signals, environmental readings, and per-sensor timelines across the last seven days."
                action={
                    <div className="flex items-center gap-2 border bg-card px-3">
                        <Search className="size-4 text-muted-foreground" />
                        <input
                            className="h-9 w-44 bg-transparent text-sm outline-none"
                            placeholder="Search sensors"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>
                }
            />
            {error && (
                <div className="border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                    Sensor analytics unavailable: {error}
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                    label="Sensor count"
                    value={sensorAnalytics.length.toString()}
                    detail="Unique devices reporting"
                    icon={Radio}
                />
                <Metric
                    label="Events per sensor"
                    value={formatNumber(avgEvents)}
                    detail="Seven-day average"
                    icon={Activity}
                />
                <Metric
                    label="Critical readings"
                    value={totalCritical.toLocaleString()}
                    detail="Across all sensors"
                    icon={AlertTriangle}
                />
                <Metric
                    label="Sensors with climate data"
                    value={sensorAnalytics
                        .filter((sensor) => sensor.avgTemperature != null)
                        .length.toString()}
                    detail="Temperature-capable devices"
                    icon={Thermometer}
                />
            </div>
            <div className="grid gap-6 xl:grid-cols-[0.75fr_1.25fr]">
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Sensor directory</CardTitle>
                        <CardDescription>Select a device to inspect its timeline.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        {filteredSensors.length === 0 ? (
                            <EmptyState message="No sensors match this search." />
                        ) : (
                            <div className="max-h-[34rem] divide-y overflow-auto">
                                {filteredSensors.map((sensor) => (
                                    <button
                                        type="button"
                                        key={sensor.deviceId}
                                        onClick={() => setSelectedDevice(sensor.deviceId)}
                                        className={`flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/40 ${selectedDevice === sensor.deviceId ? "bg-muted" : ""}`}
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold">
                                                {sensor.deviceType}
                                            </p>
                                            <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                                                {sensor.deviceId}
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {sensor.room}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-semibold">
                                                {sensor.totalEvents.toLocaleString()}
                                            </p>
                                            <p className="text-[10px] tracking-wider text-muted-foreground uppercase">
                                                events
                                            </p>
                                            {sensor.criticalEvents > 0 && (
                                                <Badge className="mt-1" variant="critical">
                                                    {sensor.criticalEvents} critical
                                                </Badge>
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="border-b">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <CardTitle>{selected?.deviceType ?? "Sensor timeline"}</CardTitle>
                                <CardDescription>
                                    {selected
                                        ? `${selected.deviceId} · ${selected.room}`
                                        : "Select a sensor to begin"}
                                </CardDescription>
                            </div>
                            {selected && (
                                <Badge variant={selected.criticalEvents ? "warning" : "success"}>
                                    {selected.criticalEvents ? "Needs attention" : "Healthy"}
                                </Badge>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="h-96 p-5">
                        {timelineData.length === 0 ? (
                            <EmptyState message="No timeline data for this sensor." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={timelineData}>
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                                    <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                    <Tooltip />
                                    <Area
                                        type="monotone"
                                        dataKey="events"
                                        stroke="#2563eb"
                                        fill="#2563eb"
                                        fillOpacity={0.13}
                                        name="Events"
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="critical"
                                        stroke="#ef4444"
                                        fill="#ef4444"
                                        fillOpacity={0.14}
                                        name="Critical"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
            </div>
            <Card>
                <CardHeader className="border-b">
                    <CardTitle>Sensor performance table</CardTitle>
                    <CardDescription>
                        Aggregated readings include only metrics emitted by each sensor type.
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[920px] text-left text-sm">
                            <thead className="bg-muted/50 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-5 py-3">Sensor</th>
                                    <th className="px-5 py-3">Room</th>
                                    <th className="px-5 py-3">Events</th>
                                    <th className="px-5 py-3">Warnings</th>
                                    <th className="px-5 py-3">Critical</th>
                                    <th className="px-5 py-3">Avg temp</th>
                                    <th className="px-5 py-3">Avg humidity</th>
                                    <th className="px-5 py-3">Avg power</th>
                                    <th className="px-5 py-3">Last seen</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {filteredSensors.map((sensor) => (
                                    <tr className="hover:bg-muted/30" key={sensor.deviceId}>
                                        <td className="px-5 py-3">
                                            <p className="font-semibold">{sensor.deviceType}</p>
                                            <p className="font-mono text-[11px] text-muted-foreground">
                                                {sensor.deviceId}
                                            </p>
                                        </td>
                                        <td className="px-5 py-3">{sensor.room}</td>
                                        <td className="px-5 py-3">
                                            {sensor.totalEvents.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3 text-amber-600">
                                            {sensor.warningEvents.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3 text-red-600">
                                            {sensor.criticalEvents.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3">
                                            {sensor.avgTemperature == null
                                                ? "—"
                                                : `${formatNumber(sensor.avgTemperature)}°C`}
                                        </td>
                                        <td className="px-5 py-3">
                                            {sensor.avgHumidity == null
                                                ? "—"
                                                : `${formatNumber(sensor.avgHumidity)}%`}
                                        </td>
                                        <td className="px-5 py-3">
                                            {sensor.avgPowerWatts == null
                                                ? "—"
                                                : `${formatNumber(sensor.avgPowerWatts)} W`}
                                        </td>
                                        <td className="px-5 py-3 text-muted-foreground">
                                            {sensor.lastSeen
                                                ? new Date(sensor.lastSeen).toLocaleString("en-GB")
                                                : "—"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
