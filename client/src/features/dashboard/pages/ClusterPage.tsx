import { useMemo, useState } from "react";
import {
    Activity,
    AlertCircle,
    CheckCircle2,
    Database,
    HardDrive,
    RefreshCw,
    Server,
    ShieldCheck,
} from "lucide-react";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Tooltip as RechartsTooltip,
    XAxis,
    YAxis,
} from "recharts";
import type { MagicBentoItem } from "@/components/MagicBento";
import ShapeBlur from "@/components/ShapeBlur";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/use-theme";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    BentoHeader,
    BentoMetric,
    buildBentoSkeletonItems,
    ChartFrame,
    ChartTooltip,
    DashboardBento,
    EmptyState,
    formatDuration,
    PageIntro,
    type BentoSkeletonSpec,
} from "@/features/dashboard/components/dashboard-ui";

const DATABASE_ICON_SVG = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <ellipse cx="64" cy="25" rx="40" ry="13" fill="#000" />
        <path d="M24 36 A40 13 0 0 0 104 36 L104 60 A40 13 0 0 1 24 60 Z" fill="#000" />
        <path d="M24 70 A40 13 0 0 0 104 70 L104 94 A40 13 0 0 1 24 94 Z" fill="#000" />
    </svg>`,
);

const DATABASE_ICON_SRC = `data:image/svg+xml;utf8,${DATABASE_ICON_SVG}`;

const clusterSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-replica-set", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-healthy-nodes", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-indexed-docs", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-cluster-quorum", colSpan: 3, rowSpan: 1, variant: "summary" },
    { id: "sk-cluster-node-0", colSpan: 1, rowSpan: 2, variant: "node" },
    { id: "sk-cluster-node-1", colSpan: 1, rowSpan: 2, variant: "node" },
    { id: "sk-cluster-node-2", colSpan: 1, rowSpan: 2, variant: "node" },
    { id: "sk-write-throughput", colSpan: 2, rowSpan: 2, variant: "chart", bars: 12 },
    { id: "sk-node-uptime", colSpan: 1, rowSpan: 2, variant: "list", rows: 4 },
    { id: "sk-room-partitions", colSpan: 2, rowSpan: 2, variant: "chart", bars: 7 },
    { id: "sk-storage-posture", colSpan: 1, rowSpan: 2, variant: "list", rows: 4 },
];

export default function ClusterPage() {
    const {
        cluster,
        hourly,
        roomAnalytics,
        statusAnalytics,
        eventAnalytics,
        telemetry,
        alerts,
        totalEvents,
        criticalAlerts,
        activeDevices,
        isClusterLoading,
        error,
        refresh,
    } = useIoThings();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        try {
            await refresh();
        } finally {
            setIsRefreshing(false);
        }
    };

    const healthyNodes = cluster.filter((member) => member.health === 1).length;
    const quorumRatio = cluster.length ? Math.round((healthyNodes / cluster.length) * 100) : 0;
    const primaryNode = cluster.find((member) => member.stateStr === "PRIMARY");
    const maxUptime = Math.max(1, ...cluster.map((member) => member.uptime));
    const totalStatusEvents = statusAnalytics.reduce((sum, item) => sum + item.totalEvents, 0);

    const throughputData = useMemo(
        () =>
            hourly.map((point) => ({
                hour: new Intl.DateTimeFormat("en-GB", { hour: "2-digit" }).format(
                    new Date(point._id),
                ),
                writes: point.eventCount,
                critical: point.criticalCount,
            })),
        [hourly],
    );

    const roomPartitionData = useMemo(
        () =>
            [...roomAnalytics]
                .sort((a, b) => b.totalEvents - a.totalEvents)
                .slice(0, 7)
                .map((room) => ({
                    room: room.room,
                    events: room.totalEvents,
                    devices: room.deviceCount,
                })),
        [roomAnalytics],
    );

    const topEvents = useMemo(
        () => [...eventAnalytics].sort((a, b) => b.totalEvents - a.totalEvents).slice(0, 4),
        [eventAnalytics],
    );

    const nodeItems: MagicBentoItem[] = cluster.map((member) => {
        const isPrimary = member.stateStr === "PRIMARY";
        const isHealthy = member.health === 1;
        const iconColor = !isHealthy
            ? "#ef4444"
            : isPrimary
              ? isDark
                  ? "#34d399"
                  : "#059669"
              : isDark
                ? "#cbd5e1"
                : "#334155";

        return {
            id: `cluster-node-${member.id}`,
            colSpan: 1,
            rowSpan: 2,
            content: (
                <div className="flex h-full items-stretch justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                        <div className="space-y-3">
                            <div className="flex items-center gap-2">
                                <div
                                    className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                                        isPrimary
                                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                            : "bg-muted/70 text-muted-foreground"
                                    }`}
                                >
                                    <Server className="size-4" />
                                </div>
                                <Badge
                                    variant={
                                        isPrimary ? "success" : isHealthy ? "outline" : "critical"
                                    }
                                >
                                    {member.stateStr}
                                </Badge>
                            </div>

                            <div>
                                <p className="text-base font-semibold tracking-tight">
                                    mongo{member.id + 1}
                                </p>
                                <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                                    {member.name}
                                </p>
                            </div>

                            <div className="space-y-1.5 rounded-lg border border-border/50 bg-muted/25 px-2.5 py-2 text-[11px]">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground">Role</span>
                                    <span className="font-mono font-medium text-foreground">
                                        {isPrimary ? "Read/Write" : "Replication"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground">Sync</span>
                                    <span className="font-mono text-muted-foreground">
                                        {isPrimary
                                            ? "Oplog source"
                                            : (primaryNode?.name ?? "rs0 primary")}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <Separator />
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span
                                    className={`flex items-center gap-1.5 font-medium ${
                                        isHealthy
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-destructive"
                                    }`}
                                >
                                    <CheckCircle2 className="size-3.5" />
                                    {isHealthy ? "Healthy" : "Unhealthy"}
                                </span>
                                <Tooltip>
                                    <TooltipTrigger className="font-mono text-muted-foreground tabular-nums">
                                        {formatDuration(member.uptime)}
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        {member.uptime.toLocaleString()} seconds uptime
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        </div>
                    </div>

                    <div
                        aria-hidden="true"
                        className="relative w-28 shrink-0 self-stretch sm:w-32 lg:w-36"
                    >
                        <ShapeBlur
                            src={DATABASE_ICON_SRC}
                            size={0.86}
                            thickness={2}
                            echoes={2}
                            spacing={9}
                            blur={3}
                            lensSize={0.62}
                            lensSoftness={0.5}
                            focus
                            chroma={0.1}
                            color={iconColor}
                            idle
                        />
                    </div>
                </div>
            ),
        };
    });

    if (nodeItems.length === 0) {
        nodeItems.push({
            id: "cluster-empty",
            colSpan: 3,
            rowSpan: 2,
            content: <EmptyState message="Cluster status is unavailable." />,
        });
    }

    const bentoItems: MagicBentoItem[] = [
        {
            id: "metric-replica-set",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Replica set"
                    value="rs0"
                    detail={primaryNode ? `Primary: ${primaryNode.name}` : "Majority write concern"}
                    icon={Database}
                />
            ),
        },
        {
            id: "metric-healthy-nodes",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Healthy nodes"
                    value={`${healthyNodes} / ${cluster.length || 3}`}
                    detail={`${quorumRatio}% replica availability`}
                    icon={ShieldCheck}
                    tone={
                        healthyNodes === cluster.length && cluster.length > 0
                            ? "success"
                            : "warning"
                    }
                />
            ),
        },
        {
            id: "metric-indexed-telemetry",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Persisted events"
                    value={totalEvents.toLocaleString()}
                    detail={`${activeDevices} devices · ${criticalAlerts} critical`}
                    icon={HardDrive}
                    tone={criticalAlerts > 0 ? "warning" : "success"}
                />
            ),
        },
        {
            id: "cluster-quorum",
            colSpan: 3,
            rowSpan: 1,
            content: (
                <div className="flex h-full flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-2">
                        <BentoHeader
                            title="Replica set topology"
                            description="Live rs.status() telemetry refreshed every five seconds."
                        />
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 font-mono">
                                w: majority
                            </span>
                            <span className="rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 font-mono">
                                j: true
                            </span>
                            <span className="rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 font-mono">
                                failover: automatic
                            </span>
                        </div>
                    </div>
                    <div className="w-full space-y-2 sm:w-64">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Cluster quorum</span>
                            <span className="font-mono font-semibold text-foreground tabular-nums">
                                {quorumRatio}%
                            </span>
                        </div>
                        <Progress value={quorumRatio} />
                    </div>
                </div>
            ),
        },
        ...nodeItems,
        {
            id: "cluster-write-throughput",
            colSpan: 2,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Hourly write throughput"
                        description="Document writes and critical alert triggers replicated across rs0."
                        action={
                            <Badge variant="outline" className="font-mono text-[11px]">
                                <Activity className="size-3" />
                                {telemetry.length} live buffered
                            </Badge>
                        }
                    />
                    {throughputData.length === 0 ? (
                        <EmptyState message="Waiting for hourly replication telemetry." />
                    ) : (
                        <ChartFrame className="min-h-[200px] flex-1">
                            <AreaChart
                                data={throughputData}
                                margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                            >
                                <defs>
                                    <linearGradient
                                        id="clusterWriteFill"
                                        x1="0"
                                        y1="0"
                                        x2="0"
                                        y2="1"
                                    >
                                        <stop
                                            offset="5%"
                                            stopColor="var(--chart-2)"
                                            stopOpacity={0.35}
                                        />
                                        <stop
                                            offset="95%"
                                            stopColor="var(--chart-2)"
                                            stopOpacity={0}
                                        />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                                <XAxis
                                    dataKey="hour"
                                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                                    tickLine={false}
                                    axisLine={false}
                                />
                                <YAxis
                                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                                    tickLine={false}
                                    axisLine={false}
                                />
                                <RechartsTooltip content={<ChartTooltip />} />
                                <Area
                                    type="monotone"
                                    dataKey="writes"
                                    name="Writes"
                                    stroke="var(--chart-2)"
                                    strokeWidth={2}
                                    fill="url(#clusterWriteFill)"
                                />
                                <Area
                                    type="monotone"
                                    dataKey="critical"
                                    name="Critical"
                                    stroke="var(--chart-5)"
                                    strokeWidth={1.75}
                                    fill="none"
                                />
                            </AreaChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "cluster-node-uptime",
            colSpan: 1,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Node uptime & collections"
                        description="Relative member uptime and live dataset sizes."
                    />
                    <div className="flex flex-1 flex-col justify-between gap-4">
                        <div className="space-y-3">
                            {cluster.map((member) => {
                                const ratio = Math.round((member.uptime / maxUptime) * 100);
                                return (
                                    <div key={member.id} className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-mono font-medium text-foreground">
                                                mongo{member.id + 1} · {member.stateStr}
                                            </span>
                                            <span className="font-mono text-muted-foreground tabular-nums">
                                                {formatDuration(member.uptime)}
                                            </span>
                                        </div>
                                        <Progress value={ratio} />
                                    </div>
                                );
                            })}
                        </div>
                        <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-3 text-xs">
                            <div className="rounded-lg border border-border/50 bg-muted/25 px-2.5 py-2">
                                <p className="text-[11px] text-muted-foreground">Telemetry cache</p>
                                <p className="mt-0.5 font-mono font-semibold tabular-nums">
                                    {telemetry.length} docs
                                </p>
                            </div>
                            <div className="rounded-lg border border-border/50 bg-muted/25 px-2.5 py-2">
                                <p className="text-[11px] text-muted-foreground">Alert log</p>
                                <p className="mt-0.5 font-mono font-semibold tabular-nums">
                                    {alerts.length} docs
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            ),
        },
        {
            id: "cluster-room-partitions",
            colSpan: 2,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Room shard distribution"
                        description="Time-series bucket volume and device spread across home zones."
                    />
                    {roomPartitionData.length === 0 ? (
                        <EmptyState message="No room partition data available." />
                    ) : (
                        <ChartFrame className="min-h-[200px] flex-1">
                            <BarChart
                                data={roomPartitionData}
                                margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                            >
                                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                                <XAxis
                                    dataKey="room"
                                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                                    tickLine={false}
                                    axisLine={false}
                                />
                                <YAxis
                                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                                    tickLine={false}
                                    axisLine={false}
                                />
                                <RechartsTooltip content={<ChartTooltip />} />
                                <Bar
                                    dataKey="events"
                                    name="Documents"
                                    fill="var(--chart-1)"
                                    radius={[6, 6, 0, 0]}
                                />
                            </BarChart>
                        </ChartFrame>
                    )}
                </div>
            ),
        },
        {
            id: "cluster-storage-posture",
            colSpan: 1,
            rowSpan: 2,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Write health & signatures"
                        description="Ingestion status ratios and hottest event schemas."
                    />
                    <div className="flex flex-1 flex-col justify-between gap-4">
                        <div className="space-y-2.5">
                            {statusAnalytics.map((entry) => {
                                const pct = totalStatusEvents
                                    ? Math.round((entry.totalEvents / totalStatusEvents) * 100)
                                    : 0;
                                return (
                                    <div key={entry.status} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-mono text-foreground">
                                                {entry.status}
                                            </span>
                                            <span className="font-mono text-muted-foreground tabular-nums">
                                                {pct}% ({entry.totalEvents.toLocaleString()})
                                            </span>
                                        </div>
                                        <Progress value={pct} />
                                    </div>
                                );
                            })}
                        </div>
                        <div className="space-y-1.5 border-t border-border/60 pt-3">
                            <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                                Top event schemas
                            </p>
                            {topEvents.map((ev) => (
                                <div
                                    key={ev.event}
                                    className="flex items-center justify-between gap-2 text-xs"
                                >
                                    <span className="truncate font-mono text-foreground">
                                        {ev.event}
                                    </span>
                                    <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                                        {ev.totalEvents.toLocaleString()}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-8">
            <PageIntro
                eyebrow="Distributed data plane"
                title="Cluster monitor"
                description="Observe MongoDB replica-set health, primary elections, replication throughput, and partition load while telemetry continues to stream."
                action={
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={isRefreshing}
                        onClick={() => void handleRefresh()}
                    >
                        <RefreshCw className={isRefreshing ? "animate-spin" : undefined} />
                        Refresh
                    </Button>
                }
            />

            {error && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertTitle>Cluster status check warning</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            <DashboardBento
                items={
                    isClusterLoading ? buildBentoSkeletonItems(clusterSkeletonSpecs) : bentoItems
                }
                columns={3}
                rowHeight={155}
            />
        </div>
    );
}
