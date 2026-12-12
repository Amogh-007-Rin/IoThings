import { useState } from "react";
import {
    AlertCircle,
    ArrowDownToLine,
    CheckCircle2,
    FileCheck2,
    LockKeyhole,
    ShieldCheck,
    Trash2,
} from "lucide-react";
import type { MagicBentoItem } from "@/components/MagicBento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    BentoHeader,
    BentoMetric,
    buildBentoSkeletonItems,
    DashboardBento,
    PageIntro,
    type BentoSkeletonSpec,
} from "@/features/dashboard/components/dashboard-ui";

const governanceSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-telemetry-view", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-alerts-view", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-retention", colSpan: 1, rowSpan: 1, variant: "metric" },
    { id: "sk-gdpr-controls", colSpan: 2, rowSpan: 2, variant: "actions" },
    { id: "sk-data-inventory", colSpan: 1, rowSpan: 2, variant: "list", rows: 3 },
];

export default function GovernancePage() {
    const { telemetry, alerts, isLoading, exportData, purgeData } = useIoThings();
    const [purgePending, setPurgePending] = useState(false);
    const [exportPending, setExportPending] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [feedback, setFeedback] = useState<{
        type: "success" | "error";
        title: string;
        message: string;
    } | null>(null);

    const handleExport = async () => {
        setExportPending(true);
        setFeedback(null);
        try {
            await exportData();
            setFeedback({
                type: "success",
                title: "Data export downloaded",
                message: "Your UK GDPR Article 15 JSON archive has been generated and saved.",
            });
        } catch (err) {
            setFeedback({
                type: "error",
                title: "Export failed",
                message: err instanceof Error ? err.message : "Unable to export telemetry data.",
            });
        } finally {
            setExportPending(false);
        }
    };

    const handlePurge = async () => {
        setPurgePending(true);
        setFeedback(null);
        try {
            await purgeData();
            setDialogOpen(false);
            setFeedback({
                type: "success",
                title: "Telemetry erased",
                message: "All telemetry and alert records for home_bham_01 have been purged.",
            });
        } catch (err) {
            setFeedback({
                type: "error",
                title: "Erasure failed",
                message: err instanceof Error ? err.message : "Unable to erase telemetry data.",
            });
        } finally {
            setPurgePending(false);
        }
    };

    const bentoItems: MagicBentoItem[] = [
        {
            id: "metric-telemetry-view",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Telemetry in view"
                    value={telemetry.length.toLocaleString()}
                    detail="Most recent records"
                    icon={FileCheck2}
                />
            ),
        },
        {
            id: "metric-alerts-view",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Alerts in view"
                    value={alerts.length.toLocaleString()}
                    detail="System alert records"
                    icon={ShieldCheck}
                />
            ),
        },
        {
            id: "metric-retention",
            colSpan: 1,
            rowSpan: 1,
            content: (
                <BentoMetric
                    label="Retention"
                    value="90 days"
                    detail="MongoDB TTL policy"
                    icon={LockKeyhole}
                    tone="success"
                />
            ),
        },
        {
            id: "gdpr-controls",
            colSpan: 2,
            rowSpan: 2,
            content: (
                <div className="flex h-full flex-col justify-between gap-4">
                    <BentoHeader
                        title="UK GDPR controls"
                        description="Storage limitation and data-subject rights for home_bham_01."
                    />

                    <div className="space-y-4">
                        <div className="flex items-start gap-3.5">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                <ShieldCheck className="size-4.5" />
                            </div>
                            <div>
                                <p className="text-sm font-medium">90-day telemetry retention</p>
                                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                    MongoDB TTL index{" "}
                                    <code className="font-mono text-[11px]">idx_gdpr_90d_ttl</code>{" "}
                                    expires telemetry automatically after 7,776,000 seconds.
                                </p>
                            </div>
                        </div>

                        <Separator />

                        <div className="flex items-start gap-3.5">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground">
                                <LockKeyhole className="size-4.5" />
                            </div>
                            <div>
                                <p className="text-sm font-medium">
                                    Article 15 &amp; 17 — Access &amp; Erasure
                                </p>
                                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                    Download a portable JSON archive of all held records or invoke
                                    permanent erasure for this home.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-1">
                        <Button
                            variant="outline"
                            disabled={exportPending}
                            onClick={() => void handleExport()}
                        >
                            <ArrowDownToLine />
                            {exportPending ? "Exporting…" : "Export my data"}
                        </Button>

                        <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
                            <AlertDialogTrigger
                                render={
                                    <Button variant="destructive" disabled={purgePending}>
                                        <Trash2 />
                                        {purgePending ? "Purging…" : "Purge home telemetry"}
                                    </Button>
                                }
                            />
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogMedia className="bg-destructive/10 text-destructive">
                                        <Trash2 />
                                    </AlertDialogMedia>
                                    <AlertDialogTitle>Erase all home telemetry?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        This permanently deletes all stored telemetry readings and
                                        alert history for{" "}
                                        <span className="font-mono font-medium text-foreground">
                                            home_bham_01
                                        </span>
                                        . This action cannot be undone.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel disabled={purgePending}>
                                        Cancel
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                        variant="destructive"
                                        disabled={purgePending}
                                        onClick={() => void handlePurge()}
                                    >
                                        {purgePending ? "Purging…" : "Confirm erasure"}
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                </div>
            ),
        },
        {
            id: "data-inventory",
            colSpan: 1,
            rowSpan: 2,
            content: (
                <div className="flex h-full flex-col justify-between gap-4">
                    <BentoHeader
                        title="Data inventory"
                        description="Records visible to this tenant."
                    />

                    <div className="space-y-3.5">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Telemetry records</span>
                            <strong className="font-mono tabular-nums">
                                {telemetry.length.toLocaleString()}
                            </strong>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">System alerts</span>
                            <strong className="font-mono tabular-nums">
                                {alerts.length.toLocaleString()}
                            </strong>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Retention policy</span>
                            <Badge variant="success">90 days TTL</Badge>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Stream buffer</span>
                            <span className="font-mono tabular-nums">{telemetry.length} / 100</span>
                        </div>
                        <Progress value={Math.min(100, telemetry.length)} />
                    </div>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-8">
            <PageIntro
                eyebrow="Privacy and governance"
                title="Data protection"
                description="Understand retention, access, and erasure controls for the telemetry stored by this home."
            />

            {feedback && (
                <Alert variant={feedback.type === "error" ? "destructive" : "default"}>
                    {feedback.type === "error" ? (
                        <AlertCircle />
                    ) : (
                        <CheckCircle2 className="text-emerald-600 dark:text-emerald-400" />
                    )}
                    <AlertTitle>{feedback.title}</AlertTitle>
                    <AlertDescription>{feedback.message}</AlertDescription>
                </Alert>
            )}

            <DashboardBento
                items={isLoading ? buildBentoSkeletonItems(governanceSkeletonSpecs) : bentoItems}
                columns={3}
                rowHeight={155}
            />
        </div>
    );
}
