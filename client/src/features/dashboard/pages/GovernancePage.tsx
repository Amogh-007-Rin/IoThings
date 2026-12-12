import { useState } from "react";
import { ArrowDownToLine, FileCheck2, LockKeyhole, ShieldCheck, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import { Metric, PageIntro } from "@/features/dashboard/components/dashboard-ui";

export default function GovernancePage() {
    const { telemetry, alerts, exportData, purgeData } = useIoThings();
    const [purgePending, setPurgePending] = useState(false);
    const handlePurge = async () => {
        if (!window.confirm("Erase all telemetry and alerts for this home? This cannot be undone."))
            return;
        setPurgePending(true);
        try {
            await purgeData();
        } finally {
            setPurgePending(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageIntro
                eyebrow="Privacy and governance"
                title="Data protection"
                description="Understand retention, access, and erasure controls for the telemetry stored by this home."
            />
            <div className="grid gap-4 sm:grid-cols-3">
                <Metric
                    label="Telemetry in view"
                    value={telemetry.length.toLocaleString()}
                    detail="Most recent records"
                    icon={FileCheck2}
                />
                <Metric
                    label="Alerts in view"
                    value={alerts.length.toLocaleString()}
                    detail="System alert records"
                    icon={ShieldCheck}
                />
                <Metric
                    label="Retention"
                    value="90 days"
                    detail="MongoDB TTL policy"
                    icon={LockKeyhole}
                />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>UK GDPR controls</CardTitle>
                        <CardDescription>
                            Storage limitation and data-subject rights for home_bham_01.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6 p-5">
                        <div className="flex items-start gap-3">
                            <ShieldCheck className="mt-1 size-5 text-emerald-600" />
                            <div>
                                <p className="text-sm font-semibold">90-day telemetry retention</p>
                                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                    MongoDB TTL index `idx_gdpr_90d_ttl` expires telemetry after
                                    7,776,000 seconds.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <LockKeyhole className="mt-1 size-5 text-muted-foreground" />
                            <div>
                                <p className="text-sm font-semibold">
                                    Article 15 — Right of access
                                </p>
                                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                    Download the telemetry and alert records currently held for this
                                    home.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Button variant="outline" onClick={() => void exportData}>
                                <ArrowDownToLine />
                                Export my data
                            </Button>
                            <Button
                                variant="destructive"
                                disabled={purgePending}
                                onClick={() => void handlePurge}
                            >
                                <Trash2 />
                                {purgePending ? "Purging…" : "Purge home telemetry"}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="border-b">
                        <CardTitle>Data inventory</CardTitle>
                        <CardDescription>Records visible to this tenant.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 p-5">
                        <div className="flex justify-between border-b pb-3 text-sm">
                            <span>Telemetry records in view</span>
                            <strong>{telemetry.length}</strong>
                        </div>
                        <div className="flex justify-between border-b pb-3 text-sm">
                            <span>System alerts in view</span>
                            <strong>{alerts.length}</strong>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span>Retention policy</span>
                            <Badge variant="success">90 days</Badge>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
