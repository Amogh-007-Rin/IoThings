import {
    Activity,
    AlertTriangle,
    ArrowUpRight,
    CheckCircle2,
    Radio,
    RefreshCw,
    Thermometer,
    Wifi,
} from "lucide-react";
import { Link } from "react-router";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    EmptyState,
    formatTime,
    Metric,
    PageIntro,
    statusVariant,
} from "@/features/dashboard/components/dashboard-ui";

export default function OverviewPage() {
    const {
        telemetry,
        alerts,
        hourly,
        socketState,
        error,
        totalEvents,
        criticalAlerts,
        activeDevices,
        averageTemperature,
        refresh,
    } = useIoThings();
    const chartData = hourly.map((point) => ({
        hour: new Intl.DateTimeFormat("en-GB", { hour: "2-digit" }).format(new Date(point._id)),
        events: point.eventCount,
        critical: point.criticalCount,
    }));

    return (
        <div className="space-y-6">
            <PageIntro
                eyebrow="Home Bham 01 / operations"
                title="IoThings monitor"
                description="A live command centre for telemetry, device behaviour, distributed storage, and privacy controls."
                action={
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Wifi className="size-4" />
                            <span
                                className={
                                    socketState === "live"
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-amber-600 dark:text-amber-400"
                                }
                            >
                                {socketState === "live"
                                    ? "Live stream"
                                    : socketState === "connecting"
                                      ? "Connecting"
                                      : "Offline"}
                            </span>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => void refresh}>
                            <RefreshCw className="size-3.5" />
                            Refresh
                        </Button>
                    </div>
                }
            />
            {error && (
                <div className="border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                    API unavailable: {error}
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                    label="Total events"
                    value={totalEvents.toLocaleString()}
                    detail="All device types"
                    icon={Activity}
                />
                <Metric
                    label="Active sensors"
                    value={String(activeDevices)}
                    detail="Reporting in selected window"
                    icon={Radio}
                />
                <Metric
                    label="Critical alarms"
                    value={String(criticalAlerts)}
                    detail="Across the telemetry history"
                    icon={AlertTriangle}
                />
                <Metric
                    label="Average temperature"
                    value={`${averageTemperature.toFixed(1)}°C`}
                    detail="Climate-capable sensors"
                    icon={Thermometer}
                />
            </div>
            <div className="grid gap-6 xl:grid-cols-[1.45fr_0.55fr]">
                <Card>
                    <CardHeader className="border-b">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <CardTitle>Activity pulse</CardTitle>
                                <CardDescription>
                                    Events and critical readings bucketed by hour.
                                </CardDescription>
                            </div>
                            <Link
                                className="flex items-center gap-1 text-xs font-semibold uppercase hover:underline"
                                to="/dashboard/analytics"
                            >
                                Open analytics <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardHeader>
                    <CardContent className="h-80 p-5">
                        {chartData.length === 0 ? (
                            <EmptyState message="Seed history or start the simulator to populate charts." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                    <Tooltip />
                                    <Area
                                        type="monotone"
                                        dataKey="events"
                                        stroke="currentColor"
                                        fill="currentColor"
                                        fillOpacity={0.12}
                                        name="Events"
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="critical"
                                        stroke="#ef4444"
                                        fill="#ef4444"
                                        fillOpacity={0.16}
                                        name="Critical"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>System posture</CardTitle>
                        <CardDescription>Quick signals from the live data plane.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 p-5">
                        <div className="flex items-center gap-3">
                            <CheckCircle2 className="size-5 text-emerald-500" />
                            <div>
                                <p className="text-sm font-semibold">Telemetry ingestion</p>
                                <p className="text-xs text-muted-foreground">
                                    {socketState === "live"
                                        ? "Connected to WebSocket stream"
                                        : "Waiting for stream connection"}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Activity className="size-5 text-blue-500" />
                            <div>
                                <p className="text-sm font-semibold">Data freshness</p>
                                <p className="text-xs text-muted-foreground">
                                    {telemetry[0]
                                        ? `Latest event ${formatTime(telemetry[0].timestamp)}`
                                        : "No recent event"}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <AlertTriangle className="size-5 text-amber-500" />
                            <div>
                                <p className="text-sm font-semibold">Open critical alerts</p>
                                <p className="text-xs text-muted-foreground">
                                    {alerts.length
                                        ? `${alerts.length} alerts in the current feed`
                                        : "No alerts in the current feed"}
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
            <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Live event feed</CardTitle>
                        <CardDescription>
                            Newest MQTT events are prepended as they arrive.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        {telemetry.length === 0 ? (
                            <EmptyState message="Waiting for telemetry…" />
                        ) : (
                            <div className="max-h-[30rem] divide-y overflow-auto">
                                {telemetry.slice(0, 14).map((event, index) => (
                                    <div
                                        className="flex items-center justify-between gap-4 px-5 py-4"
                                        key={
                                            event._id ??
                                            `${event.deviceId}-${event.timestamp}-${index}`
                                        }
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant={statusVariant(event.status)}>
                                                    {event.status}
                                                </Badge>
                                                <span className="truncate text-sm font-medium">
                                                    {event.event}
                                                </span>
                                            </div>
                                            <p className="mt-1 truncate text-xs text-muted-foreground">
                                                {event.deviceId} · {event.room}
                                            </p>
                                        </div>
                                        <time className="shrink-0 text-xs text-muted-foreground">
                                            {formatTime(event.timestamp)}
                                        </time>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Recent alerts</CardTitle>
                        <CardDescription>Critical events raised by ingestion.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        {alerts.length === 0 ? (
                            <EmptyState message="No alerts recorded." />
                        ) : (
                            <div className="divide-y">
                                {alerts.slice(0, 8).map((alert) => (
                                    <div className="px-5 py-4" key={alert._id ?? alert.createdAt}>
                                        <div className="flex items-center justify-between gap-3">
                                            <Badge variant="critical">{alert.severity}</Badge>
                                            <span className="text-xs text-muted-foreground">
                                                {formatTime(alert.createdAt)}
                                            </span>
                                        </div>
                                        <p className="mt-2 text-xs leading-5">{alert.message}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="border-t p-4">
                            <Link
                                className="flex items-center gap-1 text-xs font-semibold uppercase hover:underline"
                                to="/dashboard/alerts"
                            >
                                Review alert history <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
