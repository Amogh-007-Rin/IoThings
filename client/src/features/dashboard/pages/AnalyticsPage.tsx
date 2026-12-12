import { useMemo, useState } from "react";
import {
    Activity,
    AlertTriangle,
    Gauge,
    Layers3,
    PieChart as PieChartIcon,
    Table2,
} from "lucide-react";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    EmptyState,
    formatNumber,
    Metric,
    PageIntro,
} from "@/features/dashboard/components/dashboard-ui";

const statusColors = { NORMAL: "#10b981", WARNING: "#f59e0b", CRITICAL: "#ef4444" };

export default function AnalyticsPage() {
    const [range, setRange] = useState("24");
    const { hourly, sensorAnalytics, eventAnalytics, roomAnalytics, statusAnalytics, error } =
        useIoThings(Number(range));
    const total = statusAnalytics.reduce((sum, item) => sum + item.totalEvents, 0);
    const critical = statusAnalytics.find((item) => item.status === "CRITICAL")?.totalEvents ?? 0;
    const warnings = statusAnalytics.find((item) => item.status === "WARNING")?.totalEvents ?? 0;
    const averageSensorLoad = sensorAnalytics.length ? total / sensorAnalytics.length : 0;
    const chartData = useMemo(
        () =>
            hourly.map((point) => ({
                hour: new Intl.DateTimeFormat("en-GB", { hour: "2-digit" }).format(
                    new Date(point._id),
                ),
                events: point.eventCount,
                critical: point.criticalCount,
                temperature: point.avgTemperature ? Number(point.avgTemperature.toFixed(1)) : null,
            })),
        [hourly],
    );

    return (
        <div className="space-y-6">
            <PageIntro
                eyebrow="Analytics workbench"
                title="Understand every signal"
                description="Compare sensors, event types, rooms, status health, and time-series behaviour over a selectable analysis window."
                action={
                    <label className="flex items-center gap-3 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        Window
                        <select
                            className="h-10 border bg-background px-3 text-xs font-semibold text-foreground outline-none"
                            value={range}
                            onChange={(event) => setRange(event.target.value)}
                        >
                            <option value="24">Last 24 hours</option>
                            <option value="72">Last 3 days</option>
                            <option value="168">Last 7 days</option>
                        </select>
                    </label>
                }
            />
            {error && (
                <div className="border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                    Analytics API unavailable: {error}
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric
                    label="Window events"
                    value={total.toLocaleString()}
                    detail={`Last ${range} hours`}
                    icon={Activity}
                />
                <Metric
                    label="Critical rate"
                    value={`${total ? ((critical / total) * 100).toFixed(1) : "0.0"}%`}
                    detail={`${critical.toLocaleString()} critical events`}
                    icon={AlertTriangle}
                />
                <Metric
                    label="Warning rate"
                    value={`${total ? ((warnings / total) * 100).toFixed(1) : "0.0"}%`}
                    detail={`${warnings.toLocaleString()} warnings`}
                    icon={Gauge}
                />
                <Metric
                    label="Events per sensor"
                    value={formatNumber(averageSensorLoad)}
                    detail="Average sensor activity"
                    icon={Layers3}
                />
            </div>
            <div className="grid gap-6 xl:grid-cols-[1.4fr_0.6fr]">
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Time-series analysis</CardTitle>
                        <CardDescription>
                            Hourly volume, critical readings, and average temperature.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-96 p-5">
                        {chartData.length === 0 ? (
                            <EmptyState message="No hourly data for this window." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                                    <YAxis
                                        yAxisId="left"
                                        allowDecimals={false}
                                        tick={{ fontSize: 11 }}
                                    />
                                    <YAxis
                                        yAxisId="right"
                                        orientation="right"
                                        tick={{ fontSize: 11 }}
                                    />
                                    <Tooltip />
                                    <Legend />
                                    <Area
                                        yAxisId="left"
                                        type="monotone"
                                        dataKey="events"
                                        stroke="#2563eb"
                                        fill="#2563eb"
                                        fillOpacity={0.12}
                                        name="Events"
                                    />
                                    <Area
                                        yAxisId="left"
                                        type="monotone"
                                        dataKey="critical"
                                        stroke="#ef4444"
                                        fill="#ef4444"
                                        fillOpacity={0.16}
                                        name="Critical"
                                    />
                                    <Area
                                        yAxisId="right"
                                        type="monotone"
                                        dataKey="temperature"
                                        stroke="#f59e0b"
                                        fill="#f59e0b"
                                        fillOpacity={0.08}
                                        name="Avg °C"
                                        connectNulls
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Status mix</CardTitle>
                        <CardDescription>Normal, warning, and critical readings.</CardDescription>
                    </CardHeader>
                    <CardContent className="h-96 p-5">
                        {statusAnalytics.length === 0 ? (
                            <EmptyState message="No status data for this window." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={statusAnalytics}
                                        dataKey="totalEvents"
                                        nameKey="status"
                                        innerRadius={70}
                                        outerRadius={110}
                                        paddingAngle={3}
                                    >
                                        {statusAnalytics.map((item) => (
                                            <Cell
                                                key={item.status}
                                                fill={statusColors[item.status]}
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend />
                                </PieChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Sensor activity ranking</CardTitle>
                        <CardDescription>
                            Which sensors are generating the most events?
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-96 p-5">
                        {sensorAnalytics.length === 0 ? (
                            <EmptyState message="No sensor data for this window." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={sensorAnalytics.slice(0, 12)}
                                    layout="vertical"
                                    margin={{ left: 20, right: 12 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                                    <XAxis
                                        type="number"
                                        allowDecimals={false}
                                        tick={{ fontSize: 11 }}
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="deviceType"
                                        width={100}
                                        tick={{ fontSize: 10 }}
                                    />
                                    <Tooltip />
                                    <Bar dataKey="totalEvents" fill="#2563eb" name="Events" />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Room activity</CardTitle>
                        <CardDescription>
                            Volume and critical readings by physical area.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-96 p-5">
                        {roomAnalytics.length === 0 ? (
                            <EmptyState message="No room data for this window." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={roomAnalytics}>
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                                    <XAxis
                                        dataKey="room"
                                        tick={{ fontSize: 10 }}
                                        angle={-25}
                                        textAnchor="end"
                                        height={65}
                                    />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                    <Tooltip />
                                    <Legend />
                                    <Bar dataKey="totalEvents" fill="#8b5cf6" name="Events" />
                                    <Bar dataKey="criticalEvents" fill="#ef4444" name="Critical" />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
            </div>
            <Card>
                <CardHeader className="border-b">
                    <CardTitle>Event catalogue</CardTitle>
                    <CardDescription>
                        Ranked event taxonomy with warning and critical rates.
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[680px] text-left text-sm">
                            <thead className="bg-muted/50 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                <tr>
                                    <th className="px-5 py-3">Event</th>
                                    <th className="px-5 py-3">Volume</th>
                                    <th className="px-5 py-3">Warning</th>
                                    <th className="px-5 py-3">Critical</th>
                                    <th className="px-5 py-3">Last seen</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {eventAnalytics.map((item) => (
                                    <tr key={item.event} className="hover:bg-muted/30">
                                        <td className="px-5 py-3 font-medium">{item.event}</td>
                                        <td className="px-5 py-3">
                                            {item.totalEvents.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3 text-amber-600">
                                            {item.warningEvents.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3 text-red-600">
                                            {item.criticalEvents.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3 text-muted-foreground">
                                            {item.lastSeen
                                                ? new Date(item.lastSeen).toLocaleString("en-GB")
                                                : "—"}
                                        </td>
                                    </tr>
                                ))}
                                {eventAnalytics.length === 0 && (
                                    <tr>
                                        <td colSpan={5}>
                                            <EmptyState message="No event data for this window." />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
            <div className="grid gap-4 sm:grid-cols-2">
                <Card>
                    <CardContent className="flex items-center gap-3 p-5">
                        <PieChartIcon className="size-5 text-muted-foreground" />
                        <div>
                            <p className="text-sm font-semibold">Distribution analysis</p>
                            <p className="text-xs text-muted-foreground">
                                Use the status mix to spot risk concentration quickly.
                            </p>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="flex items-center gap-3 p-5">
                        <Table2 className="size-5 text-muted-foreground" />
                        <div>
                            <p className="text-sm font-semibold">Sensor drill-down</p>
                            <p className="text-xs text-muted-foreground">
                                Open Sensors for per-device metrics and a seven-day timeline.
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
