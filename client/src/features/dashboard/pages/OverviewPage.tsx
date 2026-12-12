import { useState } from "react";
import {
    Activity,
    AlertCircle,
    AlertTriangle,
    ArrowUpRight,
    CheckCircle2,
    Radio,
    RefreshCw,
    Thermometer,
    Wifi,
} from "lucide-react";
import { Link } from "react-router";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { MagicBentoItem } from "@/components/MagicBento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    BentoHeader,
    BentoMetric,
    buildBentoSkeletonItems,
    ChartFrame,
    ChartTooltip,
    DashboardBento,
    EmptyState,
    formatTime,
    PageIntro,
    statusVariant,
    type BentoSkeletonSpec,
} from "@/features/dashboard/components/dashboard-ui";

const overviewSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-metric-events", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-metric-sensors", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-metric-critical", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-metric-temp", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-activity-pulse", colSpan: 3, rowSpan: 2, variant: "chart", bars: 12 },
    { id: "sk-system-posture", colSpan: 1, rowSpan: 2, variant: "list", rows: 4 },
    { id: "sk-live-event-feed", colSpan: 2, rowSpan: 3, variant: "list", rows: 6 },
    { id: "sk-recent-alerts", colSpan: 2, rowSpan: 3, variant: "list", rows: 5, showAction: true },
];

function formatTelemetryPreview(
    telemetry: Record<string, number | string | boolean | null> | undefined,
) {
    if (!telemetry) return [];
    return Object.entries(telemetry)
        .filter(([, value]) => value !== null && value !== undefined && value !== "")
        .slice(0, 3)
        .map(([key, value]) => ({
            key: key.replace(/([A-Z])/g, " $1").toLowerCase(),
            value: String(value),
        }));
}

export default function OverviewPage() {
    const {
        telemetry,
        alerts,
        hourly,
        socketState,
        isLoading,
        error,
        totalEvents,
        criticalAlerts,
        activeDevices,
        averageTemperature,
        refresh,
    } = useIoThings();
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        try {
            await refresh();
        } finally {
            setIsRefreshing(false);
        }
    };

    const chartData = hourly.map((point) => ({
        hour: new Intl.DateTimeFormat("en-GB", { hour: "2-digit" }).format(new Date(point._id)),
        events: point.eventCount,
        critical: point.criticalCount,
    }));

    const bentoItems: MagicBentoItem[] = [
        {
            id: "metric-events",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Total events"
                    value={totalEvents.toLocaleString()}
                    detail="All device types"
                    icon={Activity}
                />
            ),
        },
        {
            id: "metric-sensors",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Active sensors"
                    value={String(activeDevices)}
                    detail="Reporting in selected window"
                    icon={Radio}
                    tone="success"
                />
            ),
        },
        {
            id: "metric-critical",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Critical alarms"
                    value={criticalAlerts.toLocaleString()}
                    detail="Across the telemetry history"
                    icon={AlertTriangle}
                    tone={criticalAlerts > 0 ? "critical" : "default"}
                />
            ),
        },
        {
            id: "metric-temp",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Average temperature"
                    value={`${averageTemperature.toFixed(1)}°C`}
                    detail="Climate-capable sensors"
                    icon={Thermometer}
                    tone="warning"
                />
            ),
        },
        {
            id: "activity-pulse",
            colSpan: 3,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-4">
                    <BentoHeader
                        title="Activity pulse"
                        description="Events and critical readings bucketed by hour."
                        action={
                            <Button
                                variant="ghost"
                                size="xs"
                                render={<Link to="/dashboard/analytics" />}
                            >
                                Analytics <ArrowUpRight />
                            </Button>
                        }
                    />
                    {chartData.length === 0 ? (
                        <EmptyState message="Seed history or start the simulator to populate charts." />
                    ) : (
                        <ChartFrame className="min-h-[200px] flex-1">
                            <AreaChart
                                data={chartData}
                                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                            >
                                <defs>
                                    <linearGradient id="ovEvents" x1="0" y1="0" x2="0" y2="1">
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
                                    <linearGradient id="ovCritical" x1="0" y1="0" x2="0" y2="1">
                                        <stop
                                            offset="5%"
                                            stopColor="var(--chart-5)"
                                            stopOpacity={0.32}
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
                                    fill="url(#ovEvents)"
                                    name="Events"
                                />
                                <Area
                                    type="monotone"
                                    dataKey="critical"
                                    stroke="var(--chart-5)"
                                    strokeWidth={2}
                                    fill="url(#ovCritical)"
                                    name="Critical"
                                />
                            </AreaChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "system-posture",
            colSpan: 1,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-4">
                    <BentoHeader title="System posture" description="Live data plane signals." />
                    <div className="flex flex-1 flex-col justify-center gap-3.5">
                        <div className="flex items-start gap-3">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="size-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-medium">Telemetry ingestion</p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {socketState === "live"
                                        ? "WebSocket connected"
                                        : "Waiting for stream"}
                                </p>
                            </div>
                        </div>
                        <Separator />
                        <div className="flex items-start gap-3">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                <Activity className="size-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-medium">Data freshness</p>
                                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                                    {telemetry[0]
                                        ? formatTime(telemetry[0].timestamp)
                                        : "No recent event"}
                                </p>
                            </div>
                        </div>
                        <Separator />
                        <div className="flex items-start gap-3">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="size-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-medium">Open alerts</p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {alerts.length
                                        ? `${alerts.length} in current feed`
                                        : "Feed clear"}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            ),
        },
        {
            id: "live-event-feed",
            colSpan: 2,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Live event feed"
                        description="Newest MQTT events are prepended as they arrive."
                        bordered
                        action={<Badge variant="outline">{telemetry.length} buffered</Badge>}
                    />
                    {telemetry.length === 0 ? (
                        <EmptyState message="Waiting for telemetry…" />
                    ) : (
                        <ScrollArea className="min-h-[240px] flex-1">
                            <div className="space-y-2.5 pr-3">
                                {telemetry.slice(0, 16).map((event, index) => {
                                    const metrics = formatTelemetryPreview(event.telemetry);
                                    return (
                                        <div
                                            className="space-y-2 rounded-lg border border-border/60 bg-background/40 px-3.5 py-3 transition-colors hover:bg-muted/35"
                                            key={
                                                event._id ??
                                                `${event.deviceId}-${event.timestamp}-${index}`
                                            }
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <Badge
                                                        variant={statusVariant(event.status)}
                                                        className="shrink-0"
                                                    >
                                                        {event.status}
                                                    </Badge>
                                                    <span className="truncate text-sm font-medium text-foreground">
                                                        {event.event}
                                                    </span>
                                                </div>
                                                <time className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                                                    {formatTime(event.timestamp)}
                                                </time>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                <span className="truncate font-mono">
                                                    {event.deviceId}
                                                </span>
                                                <span aria-hidden="true">·</span>
                                                <span className="truncate">{event.room}</span>
                                            </div>
                                            {metrics.length > 0 ? (
                                                <div className="grid grid-cols-2 gap-2 pt-0.5 sm:grid-cols-3">
                                                    {metrics.map((item) => (
                                                        <div
                                                            key={item.key}
                                                            className="flex items-center justify-between gap-2 rounded-md border border-border/50 bg-muted/40 px-2.5 py-1 text-[11px]"
                                                        >
                                                            <span className="truncate text-muted-foreground">
                                                                {item.key}
                                                            </span>
                                                            <span className="shrink-0 font-mono font-semibold text-foreground tabular-nums">
                                                                {item.value}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        </ScrollArea>
                    )}
                </div>
            ),
        },
        {
            id: "recent-alerts",
            colSpan: 2,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Recent alerts"
                        description="Critical events raised by ingestion."
                        bordered
                        action={
                            <Button
                                variant="ghost"
                                size="xs"
                                render={<Link to="/dashboard/alerts" />}
                            >
                                All alerts <ArrowUpRight />
                            </Button>
                        }
                    />
                    {alerts.length === 0 ? (
                        <EmptyState message="No alerts recorded." />
                    ) : (
                        <ScrollArea className="min-h-[240px] flex-1">
                            <div className="divide-y pr-3">
                                {alerts.slice(0, 10).map((alert) => (
                                    <div
                                        className="space-y-1.5 py-3 transition-colors hover:bg-muted/30"
                                        key={alert._id ?? alert.createdAt}
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <Badge
                                                variant={
                                                    alert.severity === "URGENT"
                                                        ? "critical"
                                                        : "warning"
                                                }
                                            >
                                                {alert.severity}
                                            </Badge>
                                            <time className="font-mono text-xs text-muted-foreground tabular-nums">
                                                {formatTime(alert.createdAt)}
                                            </time>
                                        </div>
                                        <p className="text-xs leading-relaxed text-foreground">
                                            {alert.message}
                                        </p>
                                        <p className="font-mono text-[11px] text-muted-foreground">
                                            {alert.deviceId}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-8">
            <PageIntro
                eyebrow="Home Bham 01 · Operations"
                title="IoThings monitor"
                description="A live command centre for telemetry, device behaviour, distributed storage, and privacy controls."
                action={
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Badge
                            variant={
                                socketState === "live"
                                    ? "success"
                                    : socketState === "connecting"
                                      ? "warning"
                                      : "critical"
                            }
                            className="h-8.5 px-3"
                        >
                            <Wifi className="size-3.5" />
                            {socketState === "live"
                                ? "Live stream"
                                : socketState === "connecting"
                                  ? "Connecting"
                                  : "Offline"}
                        </Badge>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isRefreshing}
                            onClick={() => void handleRefresh()}
                        >
                            <RefreshCw className={isRefreshing ? "animate-spin" : undefined} />
                            Refresh
                        </Button>
                    </div>
                }
            />

            {error && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertTitle>Telemetry API unavailable</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            <DashboardBento
                items={isLoading ? buildBentoSkeletonItems(overviewSkeletonSpecs) : bentoItems}
                columns={4}
                rowHeight={155}
            />
        </div>
    );
}
