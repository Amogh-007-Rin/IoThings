import { useMemo, useState } from "react";
import { AlertTriangle, BellRing, CheckCircle2, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    EmptyState,
    formatTime,
    Metric,
    PageIntro,
} from "@/features/dashboard/components/dashboard-ui";

export default function AlertsPage() {
    const { alerts, error } = useIoThings();
    const [filter, setFilter] = useState("");
    const filtered = useMemo(
        () =>
            alerts.filter((alert) =>
                `${alert.severity} ${alert.deviceId} ${alert.message}`
                    .toLowerCase()
                    .includes(filter.toLowerCase()),
            ),
        [alerts, filter],
    );
    const urgent = alerts.filter((alert) => alert.severity === "URGENT").length;
    const high = alerts.filter((alert) => alert.severity === "HIGH").length;

    return (
        <div className="space-y-6">
            <PageIntro
                eyebrow="Risk centre"
                title="Alerts and events"
                description="Review critical conditions raised by the ingestion pipeline and trace them back to the responsible device."
                action={
                    <div className="flex items-center gap-2 border bg-card px-3">
                        <Search className="size-4 text-muted-foreground" />
                        <input
                            className="h-9 w-48 bg-transparent text-sm outline-none"
                            placeholder="Search alerts"
                            value={filter}
                            onChange={(event) => setFilter(event.target.value)}
                        />
                    </div>
                }
            />
            {error && (
                <div className="border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                    Alert API unavailable: {error}
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
                <Metric
                    label="Total alerts"
                    value={alerts.length.toLocaleString()}
                    detail="Latest 50 alerts"
                    icon={BellRing}
                />
                <Metric
                    label="Urgent"
                    value={urgent.toLocaleString()}
                    detail="Critical sensor conditions"
                    icon={AlertTriangle}
                />
                <Metric
                    label="High"
                    value={high.toLocaleString()}
                    detail="Requires review"
                    icon={CheckCircle2}
                />
            </div>
            <Card>
                <CardHeader className="border-b">
                    <CardTitle>Alert history</CardTitle>
                    <CardDescription>
                        Newest alerts first. Use the search field to filter by device or message.
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    {filtered.length === 0 ? (
                        <EmptyState message="No alerts match this filter." />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[720px] text-left text-sm">
                                <thead className="bg-muted/50 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Severity</th>
                                        <th className="px-5 py-3">Device</th>
                                        <th className="px-5 py-3">Message</th>
                                        <th className="px-5 py-3">Created</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {filtered.map((alert) => (
                                        <tr
                                            className="hover:bg-muted/30"
                                            key={
                                                alert._id ?? `${alert.deviceId}-${alert.createdAt}`
                                            }
                                        >
                                            <td className="px-5 py-4">
                                                <Badge
                                                    variant={
                                                        alert.severity === "URGENT"
                                                            ? "critical"
                                                            : "warning"
                                                    }
                                                >
                                                    {alert.severity}
                                                </Badge>
                                            </td>
                                            <td className="px-5 py-4 font-mono text-xs">
                                                {alert.deviceId}
                                            </td>
                                            <td className="px-5 py-4 text-sm">{alert.message}</td>
                                            <td className="px-5 py-4 text-xs text-muted-foreground">
                                                {formatTime(alert.createdAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
