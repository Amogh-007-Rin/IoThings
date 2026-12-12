import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import {
    AlertCircle,
    Check,
    Copy,
    Database,
    Play,
    RotateCcw,
    Sparkles,
    TerminalSquare,
    Trash2,
} from "lucide-react";
import type { MagicBentoItem } from "@/components/MagicBento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TerminalDemo, type TerminalExecutionSummary } from "@/components/ui/custom/terminal-demo";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    BentoHeader,
    buildBentoSkeletonItems,
    DashboardBento,
    EmptyState,
    PageIntro,
    type BentoSkeletonSpec,
} from "@/features/dashboard/components/dashboard-ui";
import { useIoThings } from "@/features/dashboard/hooks/useIoThings";
import {
    createMongoSession,
    type MongoDatasets,
    type MongoExecutionResult,
} from "@/features/dashboard/lib/mongoEngine";

interface ScriptPreset {
    id: string;
    label: string;
    tag: string;
    script: string;
}

const SCRIPT_PRESETS: ScriptPreset[] = [
    {
        id: "lookup-join",
        label: "$lookup Join (Telemetry × Sensors)",
        tag: "JOIN",
        script: `// Left-join live telemetry events with sensor metadata by deviceId
db.telemetry.aggregate([
  { $match: { status: { $in: ["WARNING", "CRITICAL"] } } },
  {
    $lookup: {
      from: "sensors",
      localField: "deviceId",
      foreignField: "deviceId",
      as: "sensorMeta"
    }
  },
  { $unwind: { path: "$sensorMeta", preserveNullAndEmptyArrays: true } },
  {
    $project: {
      _id: 0,
      deviceId: 1,
      room: 1,
      status: 1,
      event: 1,
      timestamp: 1,
      sensorAvgTemp: { $round: ["$sensorMeta.avgTemperature", 1] },
      sensorTotalEvents: "$sensorMeta.totalEvents"
    }
  },
  { $sort: { timestamp: -1 } },
  { $limit: 15 }
]);`,
    },
    {
        id: "pipeline-join",
        label: "Correlated $lookup (Sensors × Alerts)",
        tag: "JOIN + $expr",
        script: `// Join each sensor with its matching alerts via let + sub-pipeline
db.sensors.aggregate([
  {
    $lookup: {
      from: "alerts",
      let: { dev: "$deviceId" },
      pipeline: [
        { $match: { $expr: { $eq: ["$deviceId", "$$dev"] } } },
        { $project: { _id: 0, severity: 1, message: 1, createdAt: 1 } },
        { $limit: 5 }
      ],
      as: "recentAlerts"
    }
  },
  {
    $addFields: {
      alertCount: { $size: "$recentAlerts" }
    }
  },
  { $sort: { alertCount: -1, totalEvents: -1 } },
  {
    $project: {
      _id: 0,
      deviceId: 1,
      deviceType: 1,
      room: 1,
      totalEvents: 1,
      criticalEvents: 1,
      alertCount: 1,
      recentAlerts: 1
    }
  }
]);`,
    },
    {
        id: "room-group",
        label: "$group Room Aggregation",
        tag: "AGGREGATE",
        script: `// Aggregate telemetry events by room with conditional critical counts
db.telemetry.aggregate([
  {
    $group: {
      _id: "$room",
      events: { $sum: 1 },
      criticalEvents: {
        $sum: { $cond: [{ $eq: ["$status", "CRITICAL"] }, 1, 0] }
      },
      avgTemp: { $avg: "$telemetry.temperature" },
      devices: { $addToSet: "$deviceId" }
    }
  },
  {
    $project: {
      _id: 0,
      room: "$_id",
      events: 1,
      criticalEvents: 1,
      avgTemp: { $round: ["$avgTemp", 2] },
      deviceCount: { $size: "$devices" }
    }
  },
  { $sort: { events: -1 } }
]);`,
    },
    {
        id: "facet-pipeline",
        label: "$facet Multi-Pipeline",
        tag: "FACET",
        script: `// Compute multiple analytics facets in a single pass
db.telemetry.aggregate([
  {
    $facet: {
      byStatus: [
        { $sortByCount: "$status" }
      ],
      topRooms: [
        { $group: { _id: "$room", total: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 5 }
      ],
      latestAlerts: [
        { $match: { status: "CRITICAL" } },
        { $sort: { timestamp: -1 } },
        { $limit: 3 },
        { $project: { _id: 0, deviceId: 1, room: 1, event: 1, timestamp: 1 } }
      ]
    }
  }
]);`,
    },
    {
        id: "cluster-admin",
        label: "Cluster & DB Stats",
        tag: "ADMIN",
        script: `// Inspect replica set topology, database stats, and collections
print("Collections:", db.getCollectionNames().join(", "));

({
  database: db.stats(),
  replicaSet: rs.status(),
  collections: db.getCollectionInfos()
});`,
    },
    {
        id: "crud-session",
        label: "CRUD Insert / Update / Distinct",
        tag: "WRITE + READ",
        script: `// Test writes in the isolated workbench session without mutating backend DB
const inserted = db.sensors.insertOne({
  deviceId: "probe_lab_99",
  deviceType: "thermal_probe",
  room: "server_rack",
  totalEvents: 12,
  warningEvents: 1,
  criticalEvents: 0,
  avgTemperature: 31.4
});

print("Inserted test probe:", inserted.insertedId);

const updated = db.sensors.updateOne(
  { deviceId: "probe_lab_99" },
  { $inc: { totalEvents: 5 }, $set: { avgTemperature: 32.1 } }
);

print("Updated:", JSON.stringify(updated));

({
  rooms: db.sensors.distinct("room"),
  probe: db.sensors.findOne({ deviceId: "probe_lab_99" })
});`,
    },
];

const shellSkeletonSpecs: BentoSkeletonSpec[] = [
    { id: "sk-editor", colSpan: 2, rowSpan: 3, variant: "actions" },
    {
        id: "sk-results",
        colSpan: 2,
        rowSpan: 3,
        variant: "table",
        rows: 6,
        columns: 4,
        showAction: true,
    },
];

function isObjectArray(value: unknown): value is Array<Record<string, unknown>> {
    return (
        Array.isArray(value) &&
        value.length > 0 &&
        value.every((item) => typeof item === "object" && item !== null && !Array.isArray(item))
    );
}

function formatCellValue(value: unknown): string {
    if (value === null || value === undefined) return "—";
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        return String(value);
    }
    const serialized = JSON.stringify(value);
    return serialized.length > 72 ? `${serialized.slice(0, 69)}...` : serialized;
}

function countReturnedItems(value: unknown): number {
    if (Array.isArray(value)) return value.length;
    if (value == null) return 0;
    return 1;
}

export default function MongoShellPage() {
    const {
        telemetry,
        alerts,
        sensorAnalytics,
        roomAnalytics,
        eventAnalytics,
        hourly,
        cluster,
        summary,
        statusAnalytics,
        isLoading,
        error,
    } = useIoThings(168);

    const datasets = useMemo<MongoDatasets>(
        () => ({
            telemetry,
            alerts,
            sensors: sensorAnalytics,
            rooms: roomAnalytics,
            events: eventAnalytics,
            hourly,
            cluster,
            summary,
            status: statusAnalytics,
        }),
        [
            alerts,
            cluster,
            eventAnalytics,
            hourly,
            roomAnalytics,
            sensorAnalytics,
            statusAnalytics,
            summary,
            telemetry,
        ],
    );

    const [session] = useState(() => createMongoSession(datasets));
    const [script, setScript] = useState(SCRIPT_PRESETS[0].script);
    const [output, setOutput] = useState<MongoExecutionResult | null>(null);
    const [viewTab, setViewTab] = useState<"json" | "table" | "logs">("json");
    const [copied, setCopied] = useState(false);
    const [runCounter, setRunCounter] = useState(0);
    const [sessionRevision, setSessionRevision] = useState(0);

    useEffect(() => {
        session.syncLiveCollections(datasets);
    }, [datasets, session]);

    const collectionCounts = useMemo(() => {
        void datasets;
        void sessionRevision;
        return session.getCollectionCounts();
    }, [datasets, session, sessionRevision]);

    const defaultExecution = useMemo(() => {
        if (isLoading || output !== null) return null;
        void datasets;
        return session.execute(SCRIPT_PRESETS[0].script);
    }, [datasets, isLoading, output, session]);

    const activeOutput = output ?? defaultExecution;

    const handleRunScript = (sourceScript = script) => {
        const execution = session.execute(sourceScript);
        setOutput(execution);
        setSessionRevision((rev) => rev + 1);
        setRunCounter((count) => count + 1);
        if (!execution.ok && execution.logs.length > 0) {
            setViewTab("logs");
        }
    };

    const handleSelectPreset = (preset: ScriptPreset) => {
        setScript(preset.script);
        handleRunScript(preset.script);
    };

    const handleResetSession = () => {
        session.resetSession(datasets);
        const execution = session.execute(script);
        setOutput(execution);
        setSessionRevision((rev) => rev + 1);
        setRunCounter((count) => count + 1);
    };

    const handleInspectCollection = (name: string) => {
        const nextScript = `db.${name}.find({}).limit(20);`;
        setScript(nextScript);
        handleRunScript(nextScript);
    };

    const handleEditorKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            handleRunScript();
            return;
        }
        if (event.key === "Tab") {
            event.preventDefault();
            const target = event.currentTarget;
            const start = target.selectionStart;
            const end = target.selectionEnd;
            const nextValue = `${script.slice(0, start)}  ${script.slice(end)}`;
            setScript(nextValue);
            requestAnimationFrame(() => {
                target.selectionStart = start + 2;
                target.selectionEnd = start + 2;
            });
        }
    };

    const formattedJson = useMemo(() => {
        if (!activeOutput || activeOutput.result === undefined) return "undefined";
        try {
            return JSON.stringify(activeOutput.result, null, 2);
        } catch {
            return String(activeOutput.result);
        }
    }, [activeOutput]);

    const handleCopyJson = async () => {
        try {
            await navigator.clipboard.writeText(formattedJson);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
        } catch {
            // Clipboard access may be blocked in restricted browser contexts.
        }
    };

    const tableRows = useMemo(
        () => (activeOutput?.ok && isObjectArray(activeOutput.result) ? activeOutput.result : []),
        [activeOutput],
    );

    const tableColumns = useMemo(() => {
        if (tableRows.length === 0) return [];
        const keys = new Set<string>();
        for (const row of tableRows.slice(0, 30)) {
            for (const key of Object.keys(row)) {
                keys.add(key);
            }
        }
        return Array.from(keys).slice(0, 10);
    }, [tableRows]);

    const totalDocs = Object.values(collectionCounts).reduce((sum, count) => sum + count, 0);
    const collectionNames = Object.keys(collectionCounts);

    const terminalExecution = useMemo<TerminalExecutionSummary | null>(() => {
        if (!activeOutput) return null;
        return {
            ok: activeOutput.ok,
            durationMs: activeOutput.durationMs,
            resultCount: countReturnedItems(activeOutput.result),
            error: activeOutput.error,
            runId: runCounter,
        };
    }, [activeOutput, runCounter]);

    const bentoItems: MagicBentoItem[] = [
        {
            id: "mongo-script-editor",
            colSpan: 2,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Script editor"
                        description="Run MQL queries, $lookup joins, aggregations, CRUD commands, and db/rs helpers."
                        bordered
                        action={
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setScript("")}
                                    disabled={!script}
                                >
                                    <Trash2 className="size-3.5" />
                                    Clear
                                </Button>
                                <Button type="button" size="sm" onClick={() => handleRunScript()}>
                                    <Play className="size-3.5" />
                                    Run script
                                </Button>
                            </div>
                        }
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                            <Database className="size-3" />
                            Collections:
                        </span>
                        {collectionNames.map((name) => (
                            <button
                                key={name}
                                type="button"
                                onClick={() => handleInspectCollection(name)}
                                className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:border-foreground/30 hover:bg-accent"
                            >
                                <span>{name}</span>
                                <span className="text-muted-foreground">
                                    ({collectionCounts[name] ?? 0})
                                </span>
                            </button>
                        ))}
                    </div>

                    <textarea
                        value={script}
                        onChange={(event) => setScript(event.target.value)}
                        onKeyDown={handleEditorKeyDown}
                        spellCheck={false}
                        aria-label="MongoDB script editor"
                        placeholder='db.telemetry.aggregate([{ $lookup: { from: "sensors", localField: "deviceId", foreignField: "deviceId", as: "sensor" } }])'
                        className="min-h-[280px] w-full flex-1 resize-none rounded-lg border border-border/70 bg-muted/25 p-3.5 font-mono text-xs leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-foreground/40 sm:text-[13px]"
                    />

                    {activeOutput && !activeOutput.ok && activeOutput.error ? (
                        <Alert variant="destructive">
                            <AlertCircle />
                            <AlertTitle>Script error</AlertTitle>
                            <AlertDescription className="font-mono text-xs">
                                {activeOutput.error}
                            </AlertDescription>
                        </Alert>
                    ) : null}
                </div>
            ),
        },
        {
            id: "mongo-script-output",
            colSpan: 2,
            rowSpan: 3,
            content: (
                <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <BentoHeader
                        title="Execution output"
                        description={
                            activeOutput
                                ? `${countReturnedItems(activeOutput.result)} item(s) returned in ${activeOutput.durationMs}ms`
                                : "Run a script to inspect returned documents."
                        }
                        bordered
                        action={
                            <div className="flex flex-wrap items-center gap-2">
                                <Tabs
                                    value={viewTab}
                                    onValueChange={(value) =>
                                        setViewTab(value as "json" | "table" | "logs")
                                    }
                                >
                                    <TabsList>
                                        <TabsTrigger value="json">JSON</TabsTrigger>
                                        <TabsTrigger value="table">
                                            Table ({tableRows.length})
                                        </TabsTrigger>
                                        <TabsTrigger value="logs">
                                            Logs ({activeOutput?.logs.length ?? 0})
                                        </TabsTrigger>
                                    </TabsList>
                                </Tabs>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void handleCopyJson()}
                                    disabled={!activeOutput}
                                >
                                    {copied ? (
                                        <Check className="size-3.5 text-emerald-500" />
                                    ) : (
                                        <Copy className="size-3.5" />
                                    )}
                                    {copied ? "Copied" : "Copy"}
                                </Button>
                            </div>
                        }
                    />

                    {viewTab === "json" ? (
                        <ScrollArea className="min-h-[280px] flex-1 rounded-lg border border-border/60 bg-muted/20">
                            <pre className="p-3.5 font-mono text-xs leading-relaxed text-foreground">
                                {formattedJson}
                            </pre>
                        </ScrollArea>
                    ) : viewTab === "table" ? (
                        tableRows.length === 0 ? (
                            <EmptyState message="Table view is available when your script returns an array of documents." />
                        ) : (
                            <ScrollArea className="min-h-[280px] flex-1 rounded-lg border border-border/60">
                                <Table className="min-w-[640px]">
                                    <TableHeader className="bg-muted/40">
                                        <TableRow>
                                            {tableColumns.map((column) => (
                                                <TableHead
                                                    key={column}
                                                    className="font-mono text-[11px]"
                                                >
                                                    {column}
                                                </TableHead>
                                            ))}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {tableRows.slice(0, 100).map((row, rowIndex) => (
                                            <TableRow key={rowIndex}>
                                                {tableColumns.map((column) => (
                                                    <TableCell
                                                        key={column}
                                                        className="max-w-[240px] truncate font-mono text-xs"
                                                        title={formatCellValue(row[column])}
                                                    >
                                                        {formatCellValue(row[column])}
                                                    </TableCell>
                                                ))}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                        )
                    ) : !activeOutput || activeOutput.logs.length === 0 ? (
                        <EmptyState message="No print() or console.log() output captured for this script." />
                    ) : (
                        <ScrollArea className="min-h-[280px] flex-1 rounded-lg border border-border/60 bg-muted/20">
                            <div className="space-y-2 p-3.5 font-mono text-xs">
                                {activeOutput.logs.map((line, index) => (
                                    <div
                                        key={index}
                                        className="rounded-md border border-border/40 bg-background/60 px-2.5 py-1.5 whitespace-pre-wrap"
                                    >
                                        {line}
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
        <div className="space-y-6">
            <PageIntro
                eyebrow="Operations · Database workbench"
                title="MongoDB scripts"
                description="Run custom MongoDB queries, $lookup joins across collections, aggregation pipelines, and session CRUD scripts over live IoThings datasets."
                action={
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="h-8 gap-1.5 px-2.5 font-mono text-xs">
                            <TerminalSquare className="size-3.5" />
                            {collectionNames.length} collections · {totalDocs.toLocaleString()} docs
                        </Badge>
                        {activeOutput?.collectionsMutated ? (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={handleResetSession}
                            >
                                <RotateCcw className="size-3.5" />
                                Reset session
                            </Button>
                        ) : null}
                    </div>
                }
            />

            {error && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertTitle>Telemetry sync warning</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {isLoading ? (
                <div className="space-y-6">
                    <Skeleton className="h-[210px] w-full rounded-xl" />
                    <DashboardBento
                        items={buildBentoSkeletonItems(shellSkeletonSpecs)}
                        columns={4}
                        rowHeight={165}
                    />
                </div>
            ) : (
                <div className="space-y-5">
                    <TerminalDemo
                        collectionCount={collectionNames.length}
                        totalDocs={totalDocs}
                        lastExecution={terminalExecution}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <Sparkles className="size-3.5" />
                            Presets:
                        </span>
                        {SCRIPT_PRESETS.map((preset) => (
                            <Button
                                key={preset.id}
                                type="button"
                                size="sm"
                                variant={script === preset.script ? "default" : "outline"}
                                onClick={() => handleSelectPreset(preset)}
                                className="h-8 gap-2 text-xs"
                            >
                                <span>{preset.label}</span>
                                <span className="rounded-sm bg-background/20 px-1 py-0.2 font-mono text-[10px] opacity-80">
                                    {preset.tag}
                                </span>
                            </Button>
                        ))}
                    </div>

                    <DashboardBento items={bentoItems} columns={4} rowHeight={165} />
                </div>
            )}
        </div>
    );
}
