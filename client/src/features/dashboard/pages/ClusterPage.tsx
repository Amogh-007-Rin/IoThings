import { useState } from "react";
import { AlertCircle, CheckCircle2, Database, RefreshCw, Server, ShieldCheck } from "lucide-react";
import type { MagicBentoItem } from "@/components/MagicBento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    BentoHeader,
    BentoMetric,
    buildBentoSkeletonItems,
    DashboardBento,
    EmptyState,
    formatDuration,
    PageIntro,
    type BentoSkeletonSpec,
} from "@/features/dashboard/components/dashboard-ui";

const clusterSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-replica-set", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-healthy-nodes", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-failover", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-cluster-quorum", colSpan: 3, rowSpan: 1, variant: "summary" },
    { id: "sk-cluster-node-0", colSpan: 1, rowSpan: 2, variant: "node" },
    { id: "sk-cluster-node-1", colSpan: 1, rowSpan: 2, variant: "node" },
    { id: "sk-cluster-node-2", colSpan: 1, rowSpan: 2, variant: "node" },
];

export default function ClusterPage() {
    const { cluster, isClusterLoading, error, refresh } = useIoThings();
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

    const nodeItems: MagicBentoItem[] = cluster.map((member) => {
        const isPrimary = member.stateStr === "PRIMARY";
        const isHealthy = member.health === 1;
        return {
            id: `cluster-node-${member.id}`,
            colSpan: 1,
            rowSpan: 2,
            content: (
                <div className="flex h-full flex-col justify-between gap-4">
                    <div>
                        <div className="flex items-start justify-between gap-3">
                            <div
                                className={`flex size-10 items-center justify-center rounded-lg ${
                                    isPrimary
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                        : "bg-muted/70 text-muted-foreground"
                                }`}
                            >
                                <Server className="size-4.5" />
                            </div>
                            <Badge
                                variant={isPrimary ? "success" : isHealthy ? "outline" : "critical"}
                            >
                                {member.stateStr}
                            </Badge>
                        </div>
                        <p className="mt-5 text-base font-semibold tracking-tight">
                            mongo{member.id + 1}
                        </p>
                        <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                            {member.name}
                        </p>
                    </div>

                    <div className="space-y-3">
                        <Separator />
                        <div className="flex items-center justify-between text-xs">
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
                                    {formatDuration(member.uptime)} uptime
                                </TooltipTrigger>
                                <TooltipContent>
                                    {member.uptime.toLocaleString()} seconds
                                </TooltipContent>
                            </Tooltip>
                        </div>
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
                    icon={Server}
                    tone={
                        healthyNodes === cluster.length && cluster.length > 0
                            ? "success"
                            : "warning"
                    }
                />
            ),
        },
        {
            id: "metric-failover",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Failover"
                    value="Automatic"
                    detail="Election-ready topology"
                    icon={ShieldCheck}
                    tone="success"
                />
            ),
        },
        {
            id: "cluster-quorum",
            colSpan: 3,
            rowSpan: 1,
            content: (
                <div className="flex h-full flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <BentoHeader
                        title="Replica set topology"
                        description="Live rs.status() telemetry refreshed every five seconds."
                    />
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
    ];

    return (
        <div className="space-y-8">
            <PageIntro
                eyebrow="Distributed data plane"
                title="Cluster monitor"
                description="Observe MongoDB replica-set health, primary elections, and node uptime while telemetry continues to stream."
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
