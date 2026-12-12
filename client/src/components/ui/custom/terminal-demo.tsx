import { AnimatedSpan, Terminal, TypingAnimation } from "@/registry/magicui/terminal";

export interface TerminalExecutionSummary {
    ok: boolean;
    durationMs: number;
    resultCount: number;
    error?: string;
    runId: number;
}

export function TerminalDemo({
    collectionCount = 9,
    totalDocs = 0,
    lastExecution = null,
}: {
    collectionCount?: number;
    totalDocs?: number;
    lastExecution?: TerminalExecutionSummary | null;
}) {
    return (
        <Terminal
            title="mongosh — iothings_bham_01 (rs0)"
            className="surface-grain"
            headerRight={
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {collectionCount} collections · {totalDocs.toLocaleString()} docs
                </span>
            }
        >
            <TypingAnimation duration={20}>
                &gt; mongosh &quot;mongodb://home_bham_01:27017/iothings?replicaSet=rs0&quot;
            </TypingAnimation>

            <AnimatedSpan className="text-emerald-500">
                ✔ Connected to replica set rs0 (PRIMARY ready).
            </AnimatedSpan>

            <AnimatedSpan className="text-emerald-500">
                ✔ Synced {collectionCount} collections ({totalDocs.toLocaleString()} live
                documents).
            </AnimatedSpan>

            <AnimatedSpan className="text-sky-400">
                <span>
                    ℹ Supported: find(), aggregate([$match, $lookup, $unwind, $group, $facet,
                    $sort]), distinct(), countDocuments(), insert/update/delete, rs.status(),
                    db.stats()
                </span>
            </AnimatedSpan>

            {lastExecution ? (
                <AnimatedSpan
                    key={lastExecution.runId}
                    className={lastExecution.ok ? "text-emerald-500" : "text-red-400"}
                >
                    {lastExecution.ok
                        ? `✔ Executed script in ${lastExecution.durationMs}ms · returned ${lastExecution.resultCount} item(s).`
                        : `✖ Execution failed (${lastExecution.durationMs}ms): ${lastExecution.error ?? "Unknown error"}`}
                </AnimatedSpan>
            ) : (
                <TypingAnimation duration={18} className="text-muted-foreground">
                    Ready — pick a preset or run any custom script with Cmd/Ctrl + Enter.
                </TypingAnimation>
            )}
        </Terminal>
    );
}
