import { useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, BellRing, CheckCircle2, Search } from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    BentoHeader,
    BentoMetric,
    buildBentoSkeletonItems,
    DashboardBento,
    EmptyState,
    formatDateTime,
    PageIntro,
    type BentoSkeletonSpec,
} from "@/features/dashboard/components/dashboard-ui";

const alertsSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-total-alerts", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-urgent-alerts", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-high-alerts", colSpan: 1, rowSpan: 1, variant: "metric" },
    {
        id: "sk-alert-history",
        colSpan: 3,
        rowSpan: 3,
        variant: "table",
        rows: 6,
        columns: 4,
        showAction: true,
    },
];

export default function AlertsPage() {
    const { alerts, isLoading, error } = useIoThings();
    const [filter, setFilter] = useState("");
    const [severityTab, setSeverityTab] = useState<"ALL" | "URGENT" | "HIGH">("ALL");

    const urgent = alerts.filter((alert) => alert.severity === "URGENT").length;
    const high = alerts.filter((alert) => alert.severity === "HIGH").length;

    const filtered = useMemo(
        () =>
            alerts.filter((alert) => {
                const matchesSeverity = severityTab === "ALL" || alert.severity === severityTab;
                const matchesQuery = `${alert.severity} ${alert.deviceId} ${alert.message}`
                    .toLowerCase()
                    .includes(filter.toLowerCase());
                return matchesSeverity && matchesQuery;
            }),
        [alerts, filter, severityTab],
    );

    const bentoItems: MagicBentoItem[] = [
        {
            id: "metric-total-alerts",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Total alerts"
                    value={alerts.length.toLocaleString()}
                    detail="Latest 50 alerts"
                    icon={BellRing}
                />
            ),
        },
        {
            id: "metric-urgent-alerts",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Urgent"
                    value={urgent.toLocaleString()}
                    detail="Critical sensor conditions"
                    icon={AlertTriangle}
                    tone={urgent > 0 ? "critical" : "default"}
                />
            ),
        },
        {
            id: "metric-high-alerts",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="High"
                    value={high.toLocaleString()}
                    detail="Requires review"
                    icon={CheckCircle2}
                    tone={high > 0 ? "warning" : "default"}
                />
            ),
        },
        {
            id: "alert-history",
            colSpan: 3,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Alert history"
                        description="Newest alerts first. Filter by severity or search by device."
                        bordered
                        action={
                            <Tabs
                                value={severityTab}
                                onValueChange={(value) =>
                                    setSeverityTab(value as "ALL" | "URGENT" | "HIGH")
                                }
                            >
                                <TabsList>
                                    <TabsTrigger value="ALL">All ({alerts.length})</TabsTrigger>
                                    <TabsTrigger value="URGENT">Urgent ({urgent})</TabsTrigger>
                                    <TabsTrigger value="HIGH">High ({high})</TabsTrigger>
                                </TabsList>
                            </Tabs>
                        }
                    />
                    {filtered.length === 0 ? (
                        <EmptyState message="No alerts match this filter." />
                    ) : (
                        <ScrollArea className="min-h-[260px] flex-1">
                            <Table className="min-w-[720px]">
                                <TableHeader className="bg-muted/40">
                                    <TableRow>
                                        <TableHead>Severity</TableHead>
                                        <TableHead>Device</TableHead>
                                        <TableHead>Message</TableHead>
                                        <TableHead>Created</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filtered.map((alert) => (
                                        <TableRow
                                            key={
                                                alert._id ?? `${alert.deviceId}-${alert.createdAt}`
                                            }
                                        >
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        alert.severity === "URGENT"
                                                            ? "critical"
                                                            : "warning"
                                                    }
                                                >
                                                    {alert.severity}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-mono text-xs">
                                                {alert.deviceId}
                                            </TableCell>
                                            <TableCell className="text-sm whitespace-normal">
                                                {alert.message}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-muted-foreground">
                                                {formatDateTime(alert.createdAt)}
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
                eyebrow="Risk centre"
                title="Alerts and events"
                description="Review critical conditions raised by the ingestion pipeline and trace them back to the responsible device."
                action={
                    <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            className="pl-9"
                            placeholder="Search alerts or device ID"
                            value={filter}
                            onChange={(event) => setFilter(event.target.value)}
                            aria-label="Search alerts"
                        />
                    </div>
                }
            />

            {error && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertTitle>Alert API unavailable</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            <DashboardBento
                items={isLoading ? buildBentoSkeletonItems(alertsSkeletonSpecs) : bentoItems}
                columns={3}
                rowHeight={155}
            />
        </div>
    );
}
