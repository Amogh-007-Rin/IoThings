import { useEffect, useMemo, useState } from "react";
import { Activity, AlertCircle, AlertTriangle, Radio, Search, Thermometer } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { MagicBentoItem } from "@/components/MagicBento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { useIoThings, type SensorTimelinePoint } from "@/features/dashboard/hooks/useIoThings";
import {
    BentoChartSkeleton,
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

const sensorsSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-sensor-count", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-events-per-sensor", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-critical-readings", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-climate-sensors", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-sensor-directory", colSpan: 2, rowSpan: 3, variant: "list", rows: 6 },
    {
        id: "sk-sensor-timeline",
        colSpan: 2,
        rowSpan: 3,
        variant: "chart",
        bars: 10,
        showAction: true,
    },
    { id: "sk-sensor-table", colSpan: 4, rowSpan: 3, variant: "table", rows: 6, columns: 6 },
];

export default function SensorsPage() {
    const { sensorAnalytics, getSensorTimeline, isLoading, error } = useIoThings(168);
    const [search, setSearch] = useState("");
    const [selectedDevice, setSelectedDevice] = useState("");
    const [timelineState, setTimelineState] = useState<{
        deviceId: string;
        data: SensorTimelinePoint[];
    } | null>(null);

    const activeDeviceId = selectedDevice || sensorAnalytics[0]?.deviceId || "";
    const isTimelineLoading = Boolean(activeDeviceId && timelineState?.deviceId !== activeDeviceId);
    const timeline = timelineState?.deviceId === activeDeviceId ? timelineState.data : [];

    useEffect(() => {
        if (!activeDeviceId) return;
        let cancelled = false;
        void getSensorTimeline(activeDeviceId)
            .then((data) => {
                if (!cancelled) {
                    setTimelineState({ deviceId: activeDeviceId, data });
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setTimelineState({ deviceId: activeDeviceId, data: [] });
                }
            });
        return () => {
            cancelled = true;
        };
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

    const bentoItems: MagicBentoItem[] = [
        {
            id: "metric-sensor-count",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Sensor count"
                    value={sensorAnalytics.length.toString()}
                    detail="Unique devices reporting"
                    icon={Radio}
                    tone="success"
                />
            ),
        },
        {
            id: "metric-events-per-sensor",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Events per sensor"
                    value={formatNumber(avgEvents)}
                    detail="Seven-day average"
                    icon={Activity}
                />
            ),
        },
        {
            id: "metric-critical-readings",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Critical readings"
                    value={totalCritical.toLocaleString()}
                    detail="Across all sensors"
                    icon={AlertTriangle}
                    tone={totalCritical > 0 ? "critical" : "default"}
                />
            ),
        },
        {
            id: "metric-climate-sensors",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Climate sensors"
                    value={sensorAnalytics
                        .filter((sensor) => sensor.avgTemperature != null)
                        .length.toString()}
                    detail="Temperature-capable devices"
                    icon={Thermometer}
                    tone="warning"
                />
            ),
        },
        {
            id: "sensor-directory",
            colSpan: 2,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Sensor directory"
                        description="Select a device to inspect its timeline."
                        bordered
                        action={<Badge variant="outline">{filteredSensors.length}</Badge>}
                    />
                    {filteredSensors.length === 0 ? (
                        <EmptyState message="No sensors match this search." />
                    ) : (
                        <ScrollArea className="min-h-[260px] flex-1">
                            <div className="divide-y pr-3">
                                {filteredSensors.map((sensor) => {
                                    const isActive = activeDeviceId === sensor.deviceId;
                                    return (
                                        <button
                                            type="button"
                                            key={sensor.deviceId}
                                            onClick={() => setSelectedDevice(sensor.deviceId)}
                                            className={`flex w-full items-center justify-between gap-3 border-l-2 px-3 py-3 text-left transition-colors hover:bg-muted/40 ${
                                                isActive
                                                    ? "border-l-primary bg-muted/50"
                                                    : "border-l-transparent"
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium">
                                                    {sensor.deviceType}
                                                </p>
                                                <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                                                    {sensor.deviceId}
                                                </p>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    {sensor.room}
                                                </p>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <p className="font-mono text-sm font-semibold tabular-nums">
                                                    {sensor.totalEvents.toLocaleString()}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    events
                                                </p>
                                                {sensor.criticalEvents > 0 && (
                                                    <Badge className="mt-1" variant="critical">
                                                        {sensor.criticalEvents} critical
                                                    </Badge>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </ScrollArea>
                    )}
                </div>
            ),
        },
        {
            id: "sensor-timeline",
            colSpan: 2,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-4">
                    <BentoHeader
                        title={selected?.deviceType ?? "Sensor timeline"}
                        description={
                            selected
                                ? `${selected.deviceId} · ${selected.room}`
                                : "Select a sensor to begin"
                        }
                        action={
                            selected ? (
                                <Badge variant={selected.criticalEvents ? "warning" : "success"}>
                                    {selected.criticalEvents ? "Needs attention" : "Healthy"}
                                </Badge>
                            ) : undefined
                        }
                    />
                    {selected && (
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <div className="rounded-lg border bg-muted/40 px-3 py-2">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Events
                                </p>
                                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                                    {selected.totalEvents.toLocaleString()}
                                </p>
                            </div>
                            <div className="rounded-lg border bg-muted/40 px-3 py-2">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Avg temp
                                </p>
                                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                                    {selected.avgTemperature == null
                                        ? "—"
                                        : `${formatNumber(selected.avgTemperature)}°C`}
                                </p>
                            </div>
                            <div className="rounded-lg border bg-muted/40 px-3 py-2">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Humidity
                                </p>
                                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                                    {selected.avgHumidity == null
                                        ? "—"
                                        : `${formatNumber(selected.avgHumidity)}%`}
                                </p>
                            </div>
                            <div className="rounded-lg border bg-muted/40 px-3 py-2">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Avg power
                                </p>
                                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                                    {selected.avgPowerWatts == null
                                        ? "—"
                                        : `${formatNumber(selected.avgPowerWatts)} W`}
                                </p>
                            </div>
                        </div>
                    )}
                    {isTimelineLoading ? (
                        <BentoChartSkeleton bars={10} />
                    ) : timelineData.length === 0 ? (
                        <EmptyState message="No timeline data for this sensor." />
                    ) : (
                        <ChartFrame className="min-h-[200px] flex-1">
                            <AreaChart
                                data={timelineData}
                                margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                            >
                                <defs>
                                    <linearGradient id="snEvents" x1="0" y1="0" x2="0" y2="1">
                                        <stop
                                            offset="5%"
                                            stopColor="var(--chart-1)"
                                            stopOpacity={0.28}
                                        />
                                        <stop
                                            offset="95%"
                                            stopColor="var(--chart-1)"
                                            stopOpacity={0.02}
                                        />
                                    </linearGradient>
                                    <linearGradient id="snCritical" x1="0" y1="0" x2="0" y2="1">
                                        <stop
                                            offset="5%"
                                            stopColor="var(--chart-5)"
                                            stopOpacity={0.3}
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
                                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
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
                                <Area
                                    type="monotone"
                                    dataKey="events"
                                    stroke="var(--chart-1)"
                                    strokeWidth={2}
                                    fill="url(#snEvents)"
                                    name="Events"
                                />
                                <Area
                                    type="monotone"
                                    dataKey="critical"
                                    stroke="var(--chart-5)"
                                    strokeWidth={2}
                                    fill="url(#snCritical)"
                                    name="Critical"
                                />
                            </AreaChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "sensor-performance-table",
            colSpan: 4,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Sensor performance table"
                        description="Aggregated readings include only metrics emitted by each sensor type. Click any row to inspect its timeline."
                        bordered
                    />
                    {filteredSensors.length === 0 ? (
                        <EmptyState message="No sensors match this filter." />
                    ) : (
                        <ScrollArea className="min-h-[240px] flex-1">
                            <Table className="min-w-[920px]">
                                <TableHeader className="bg-muted/40">
                                    <TableRow>
                                        <TableHead>Sensor</TableHead>
                                        <TableHead>Room</TableHead>
                                        <TableHead>Events</TableHead>
                                        <TableHead>Warnings</TableHead>
                                        <TableHead>Critical</TableHead>
                                        <TableHead>Avg temp</TableHead>
                                        <TableHead>Avg humidity</TableHead>
                                        <TableHead>Avg power</TableHead>
                                        <TableHead>Last seen</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredSensors.map((sensor) => (
                                        <TableRow
                                            key={sensor.deviceId}
                                            onClick={() => setSelectedDevice(sensor.deviceId)}
                                            data-state={
                                                activeDeviceId === sensor.deviceId
                                                    ? "selected"
                                                    : undefined
                                            }
                                            className="cursor-pointer"
                                        >
                                            <TableCell>
                                                <p className="font-medium">{sensor.deviceType}</p>
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {sensor.deviceId}
                                                </p>
                                            </TableCell>
                                            <TableCell>{sensor.room}</TableCell>
                                            <TableCell className="font-mono tabular-nums">
                                                {sensor.totalEvents.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-mono text-amber-600 tabular-nums dark:text-amber-400">
                                                {sensor.warningEvents.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-mono text-red-600 tabular-nums dark:text-red-400">
                                                {sensor.criticalEvents.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-mono tabular-nums">
                                                {sensor.avgTemperature == null
                                                    ? "—"
                                                    : `${formatNumber(sensor.avgTemperature)}°C`}
                                            </TableCell>
                                            <TableCell className="font-mono tabular-nums">
                                                {sensor.avgHumidity == null
                                                    ? "—"
                                                    : `${formatNumber(sensor.avgHumidity)}%`}
                                            </TableCell>
                                            <TableCell className="font-mono tabular-nums">
                                                {sensor.avgPowerWatts == null
                                                    ? "—"
                                                    : `${formatNumber(sensor.avgPowerWatts)} W`}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-muted-foreground">
                                                {formatDateTime(sensor.lastSeen)}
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
    ];

    return (
        <div className="space-y-8">
            <PageIntro
                eyebrow="Sensor intelligence"
                title="Every sensor, one view"
                description="Compare device volume, reliability signals, environmental readings, and per-sensor timelines across the last seven days."
                action={
                    <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            className="pl-9"
                            placeholder="Filter by ID, type, or room"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            aria-label="Search sensors"
                        />
                    </div>
                }
            />

            {error && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertTitle>Sensor analytics unavailable</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            <DashboardBento
                items={isLoading ? buildBentoSkeletonItems(sensorsSkeletonSpecs) : bentoItems}
                columns={4}
                rowHeight={155}
            />
        </div>
    );
}
