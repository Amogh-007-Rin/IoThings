import { Database, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import { EmptyState, Metric, PageIntro } from "@/features/dashboard/components/dashboard-ui";

export default function ClusterPage() {
    const { cluster, refresh } = useIoThings();
    return (
        <div className="space-y-6">
            <PageIntro
                eyebrow="Distributed data plane"
                title="Cluster monitor"
                description="Observe MongoDB replica-set health, primary elections, and node uptime while telemetry continues to stream."
                action={
                    <Button size="sm" variant="outline" onClick={() => void refresh}>
                        <RefreshCw className="size-3.5" />
                        Refresh
                    </Button>
                }
            />
            <Card>
                <CardHeader className="border-b">
                    <CardTitle>Replica set topology</CardTitle>
                    <CardDescription>
                        Live `rs.status()` data refreshed every five seconds.
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 p-5 md:grid-cols-3">
                    {cluster.length === 0 ? (
                        <EmptyState message="Cluster status is unavailable." />
                    ) : (
                        cluster.map((member) => (
                            <div className="border p-5" key={member.id}>
                                <div className="flex items-start justify-between">
                                    <Server className="size-5 text-muted-foreground" />
                                    <Badge
                                        variant={
                                            member.stateStr === "PRIMARY" ? "success" : "outline"
                                        }
                                    >
                                        {member.stateStr}
                                    </Badge>
                                </div>
                                <p className="mt-5 text-sm font-semibold">mongo{member.id + 1}</p>
                                <p className="mt-1 font-mono text-xs text-muted-foreground">
                                    {member.name}
                                </p>
                                <div className="mt-5 flex justify-between text-xs text-muted-foreground">
                                    <span>{member.health === 1 ? "Healthy" : "Unhealthy"}</span>
                                    <span>{member.uptime}s uptime</span>
                                </div>
                            </div>
                        ))
                    )}
                </CardContent>
            </Card>
            <div className="grid gap-4 md:grid-cols-3">
                <Metric
                    label="Replica set"
                    value="rs0"
                    detail="Majority write concern"
                    icon={Database}
                />
                <Metric
                    label="Nodes"
                    value={String(cluster.length)}
                    detail="Expected three members"
                    icon={Server}
                />
                <Metric
                    label="Failover"
                    value="Automatic"
                    detail="Election-ready topology"
                    icon={ShieldCheck}
                />
            </div>
        </div>
    );
}
