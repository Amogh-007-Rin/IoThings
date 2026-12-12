import { useMemo, useState } from "react";
import {
    Activity,
    AlertCircle,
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
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import type { MagicBentoItem } from "@/components/MagicBento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    BentoHeader,
    BentoMetric,
    buildBentoSkeletonItems,
    ChartFrame,
    ChartTooltip,
    DashboardBento,
    EmptyState,
    formatDateTime,
    formatNumber,
    PageIntro,
    type BentoSkeletonSpec,
} from "@/features/dashboard/components/dashboard-ui";

const analyticsSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-window-events", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-critical-rate", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-warning-rate", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-sensor-load", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-time-series", colSpan: 3, rowSpan: 2, variant: "chart", bars: 12 },
    { id: "sk-status-mix", colSpan: 1, rowSpan: 2, variant: "list", rows: 3 },
    { id: "sk-sensor-ranking", colSpan: 2, rowSpan: 2, variant: "chart", bars: 7 },
    { id: "sk-room-activity", colSpan: 2, rowSpan: 2, variant: "chart", bars: 6 },
    { id: "sk-event-catalogue", colSpan: 4, rowSpan: 3, variant: "table", rows: 6, columns: 5 },
    { id: "sk-note-dist", colSpan: 2, rowSpan: 1, variant: "summary" },
    { id: "sk-note-drill", colSpan: 2, rowSpan: 1, variant: "summary" },
];

const statusColors = {
    NORMAL: "var(--chart-2)",
    WARNING: "var(--chart-3)",
    CRITICAL: "var(--chart-5)",
};

const rangeLabels: Record<string, string> = {
    "24": "Last 24 hours",
    "72": "Last 3 days",
    "168": "Last 7 days",
};

export default function AnalyticsPage() {
    const [range, setRange] = useState("24");
    const {
        hourly,
        sensorAnalytics,
        eventAnalytics,
        roomAnalytics,
        statusAnalytics,
        isLoading,
        error,
    } = useIoThings(Number(range));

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

    const bentoItems: MagicBentoItem[] = [
        {
            id: "metric-window-events",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Window events"
                    value={total.toLocaleString()}
                    detail={`Last ${range} hours`}
                    icon={Activity}
                />
            ),
        },
        {
            id: "metric-critical-rate",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Critical rate"
                    value={`${total ? ((critical / total) * 100).toFixed(1) : "0.0"}%`}
                    detail={`${critical.toLocaleString()} critical events`}
                    icon={AlertTriangle}
                    tone={critical > 0 ? "critical" : "default"}
                />
            ),
        },
        {
            id: "metric-warning-rate",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Warning rate"
                    value={`${total ? ((warnings / total) * 100).toFixed(1) : "0.0"}%`}
                    detail={`${warnings.toLocaleString()} warnings`}
                    icon={Gauge}
                    tone={warnings > 0 ? "warning" : "default"}
                />
            ),
        },
        {
            id: "metric-sensor-load",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Events per sensor"
                    value={formatNumber(averageSensorLoad)}
                    detail="Average sensor activity"
                    icon={Layers3}
                />
            ),
        },
        {
            id: "time-series",
            colSpan: 3,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Time-series analysis"
                        description="Hourly volume, critical readings, and average temperature."
                    />
                    {chartData.length === 0 ? (
                        <EmptyState message="No hourly data for this window." />
                    ) : (
                        <ChartFrame className="min-h-[210px] flex-1">
                            <AreaChart
                                data={chartData}
                                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                            >
                                <defs>
                                    <linearGradient id="anEvents" x1="0" y1="0" x2="0" y2="1">
                                        <stop
                                            offset="5%"
                                            stopColor="var(--chart-1)"
                                            stopOpacity={0.26}
                                        />
                                        <stop
                                            offset="95%"
                                            stopColor="var(--chart-1)"
                                            stopOpacity={0.02}
                                        />
                                    </linearGradient>
                                    <linearGradient id="anCritical" x1="0" y1="0" x2="0" y2="1">
                                        <stop
                                            offset="5%"
                                            stopColor="var(--chart-5)"
                                            stopOpacity={0.28}
                                        />
                                        <stop
                                            offset="95%"
                                            stopColor="var(--chart-5)"
                                            stopOpacity={0.02}
                                        />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                    stroke="var(--border)"
                                />
                                <XAxis
                                    dataKey="hour"
                                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    yAxisId="left"
                                    allowDecimals={false}
                                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    yAxisId="right"
                                    orientation="right"
                                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip content={<ChartTooltip />} />
                                <Legend wrapperStyle={{ fontSize: "12px" }} />
                                <Area
                                    yAxisId="left"
                                    type="monotone"
                                    dataKey="events"
                                    stroke="var(--chart-1)"
                                    strokeWidth={2}
                                    fill="url(#anEvents)"
                                    name="Events"
                                />
                                <Area
                                    yAxisId="left"
                                    type="monotone"
                                    dataKey="critical"
                                    stroke="var(--chart-5)"
                                    strokeWidth={2}
                                    fill="url(#anCritical)"
                                    name="Critical"
                                />
                                <Area
                                    yAxisId="right"
                                    type="monotone"
                                    dataKey="temperature"
                                    stroke="var(--chart-3)"
                                    strokeWidth={2}
                                    fill="var(--chart-3)"
                                    fillOpacity={0.08}
                                    name="Avg °C"
                                    connectNulls
                                />
                            </AreaChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "status-mix",
            colSpan: 1,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader title="Status mix" description="Normal, warning, and critical." />
                    {statusAnalytics.length === 0 ? (
                        <EmptyState message="No status data for this window." />
                    ) : (
                        <ChartFrame className="min-h-[210px] flex-1">
                            <PieChart>
                                <Pie
                                    data={statusAnalytics}
                                    dataKey="totalEvents"
                                    nameKey="status"
                                    innerRadius={52}
                                    outerRadius={82}
                                    paddingAngle={3}
                                    stroke="var(--card)"
                                    strokeWidth={2}
                                >
                                    {statusAnalytics.map((item) => (
                                        <Cell key={item.status} fill={statusColors[item.status]} />
                                    ))}
                                </Pie>
                                <Tooltip content={<ChartTooltip />} />
                                <Legend wrapperStyle={{ fontSize: "11px" }} />
                            </PieChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "sensor-ranking",
            colSpan: 2,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Sensor activity ranking"
                        description="Which sensors are generating the most events?"
                    />
                    {sensorAnalytics.length === 0 ? (
                        <EmptyState message="No sensor data for this window." />
                    ) : (
                        <ChartFrame className="min-h-[210px] flex-1">
                            <BarChart
                                data={sensorAnalytics.slice(0, 12)}
                                layout="vertical"
                                margin={{ top: 4, left: 16, right: 16, bottom: 4 }}
                            >
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    horizontal={false}
                                    stroke="var(--border)"
                                />
                                <XAxis
                                    type="number"
                                    allowDecimals={false}
                                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    type="category"
                                    dataKey="deviceType"
                                    width={108}
                                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip content={<ChartTooltip />} />
                                <Bar
                                    dataKey="totalEvents"
                                    fill="var(--chart-1)"
                                    radius={[0, 4, 4, 0]}
                                    name="Events"
                                />
                            </BarChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "room-activity",
            colSpan: 2,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Room activity"
                        description="Volume and critical readings by physical area."
                    />
                    {roomAnalytics.length === 0 ? (
                        <EmptyState message="No room data for this window." />
                    ) : (
                        <ChartFrame className="min-h-[210px] flex-1">
                            <BarChart
                                data={roomAnalytics}
                                margin={{ top: 4, right: 8, left: -12, bottom: 8 }}
                            >
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                    stroke="var(--border)"
                                />
                                <XAxis
                                    dataKey="room"
                                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                                    angle={-25}
                                    textAnchor="end"
                                    height={60}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip content={<ChartTooltip />} />
                                <Legend wrapperStyle={{ fontSize: "12px" }} />
                                <Bar
                                    dataKey="totalEvents"
                                    fill="var(--chart-4)"
                                    radius={[4, 4, 0, 0]}
                                    name="Events"
                                />
                                <Bar
                                    dataKey="criticalEvents"
                                    fill="var(--chart-5)"
                                    radius={[4, 4, 0, 0]}
                                    name="Critical"
                                />
                            </BarChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "event-catalogue",
            colSpan: 4,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Event catalogue"
                        description="Ranked event taxonomy with warning and critical rates."
                        bordered
                        action={
                            <Badge variant="outline">{eventAnalytics.length} event types</Badge>
                        }
                    />
                    {eventAnalytics.length === 0 ? (
                        <EmptyState message="No event data for this window." />
                    ) : (
                        <ScrollArea className="min-h-[240px] flex-1">
                            <Table className="min-w-[680px]">
                                <TableHeader className="bg-muted/40">
                                    <TableRow>
                                        <TableHead>Event</TableHead>
                                        <TableHead>Volume</TableHead>
                                        <TableHead>Warning</TableHead>
                                        <TableHead>Critical</TableHead>
                                        <TableHead>Last seen</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {eventAnalytics.map((item) => (
                                        <TableRow key={item.event}>
                                            <TableCell className="font-medium">
                                                {item.event}
                                            </TableCell>
                                            <TableCell className="font-mono tabular-nums">
                                                {item.totalEvents.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-mono text-amber-600 tabular-nums dark:text-amber-400">
                                                {item.warningEvents.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-mono text-red-600 tabular-nums dark:text-red-400">
                                                {item.criticalEvents.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-muted-foreground">
                                                {formatDateTime(item.lastSeen)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    )}
                </div>
            ),
        },
        {
            id: "note-distribution",
            colSpan: 2,
            rowSpan: 1,
            content: (
                <div className="flex h-full items-center gap-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground">
                        <PieChartIcon className="size-4.5" />
                    </div>
                    <div>
                        <p className="text-sm font-medium">Distribution analysis</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Use the status mix to spot risk concentration quickly.
                        </p>
                    </div>
                </div>
            ),
        },
        {
            id: "note-drilldown",
            colSpan: 2,
            rowSpan: 1,
            content: (
                <div className="flex h-full items-center gap-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground">
                        <Table2 className="size-4.5" />
                    </div>
                    <div>
                        <p className="text-sm font-medium">Sensor drill-down</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Open Sensors for per-device metrics and a seven-day timeline.
                        </p>
                    </div>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-8">
            <PageIntro
                eyebrow="Analytics workbench"
                title="Understand every signal"
                description="Compare sensors, event types, rooms, status health, and time-series behaviour over a selectable analysis window."
                action={
                    <div className="flex items-center gap-2.5">
                        <span className="text-xs font-medium text-muted-foreground">Window</span>
                        <Select
                            value={range}
                            onValueChange={(value) => {
                                if (value) setRange(value);
                            }}
                        >
                            <SelectTrigger className="w-40" aria-label="Analysis window">
                                <SelectValue>{rangeLabels[range]}</SelectValue>
                            </SelectTrigger>
                            <SelectContent align="end">
                                <SelectItem value="24">Last 24 hours</SelectItem>
                                <SelectItem value="72">Last 3 days</SelectItem>
                                <SelectItem value="168">Last 7 days</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                }
            />

            {error && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertTitle>Analytics API unavailable</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            <DashboardBento
                items={isLoading ? buildBentoSkeletonItems(analyticsSkeletonSpecs) : bentoItems}
                columns={4}
                rowHeight={160}
            />
        </div>
    );
}
