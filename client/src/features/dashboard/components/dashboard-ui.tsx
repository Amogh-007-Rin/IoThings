/* eslint-disable react-refresh/only-export-components */

import { Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ResponsiveContainer } from "recharts";
import MagicBento, { type MagicBentoItem } from "@/components/MagicBento";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "@/hooks/use-theme";
import type { TelemetryRecord } from "@/features/dashboard/hooks/useIoThings";

export function formatTime(value?: string) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).format(new Date(value));
}

export function formatDateTime(value?: string) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).format(new Date(value));
}

export function formatNumber(value?: number, digits = 1) {
    return value == null || Number.isNaN(value) ? "—" : value.toFixed(digits);
}

export function formatDuration(totalSeconds?: number) {
    if (totalSeconds == null || Number.isNaN(totalSeconds)) return "—";
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${secs}s`;
    return `${secs}s`;
}

export function statusVariant(status: TelemetryRecord["status"]) {
    return status === "CRITICAL" ? "critical" : status === "WARNING" ? "warning" : "success";
}

type MetricTone = "default" | "success" | "warning" | "critical";

const toneIconStyles: Record<MetricTone, string> = {
    default: "bg-muted/70 text-muted-foreground",
    success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    critical: "bg-red-500/10 text-red-600 dark:text-red-400",
};

export function DashboardBento({
    items,
    columns = 4,
    rowHeight = 155,
    gap = 16,
    className = "",
}: {
    items: MagicBentoItem[];
    columns?: number;
    rowHeight?: number;
    gap?: number;
    className?: string;
}) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    return (
        <MagicBento
            items={items}
            columns={columns}
            rowHeight={rowHeight}
            gap={gap}
            radius={14}
            theme={isDark ? "dark" : "light"}
            glowColor={isDark ? "#94a3b8" : "#475569"}
            spotlightRadius={280}
            textAutoHide={false}
            enableBorderGlow
            enableSpotlight
            clickEffect
            intro={false}
            className={`dashboard-bento ${className}`.trim()}
        />
    );
}

export function BentoMetric({
    label,
    value,
    detail,
    icon: Icon,
    tone = "default",
}: {
    label: string;
    value: string;
    detail: string;
    icon: LucideIcon;
    tone?: MetricTone;
}) {
    return (
        <div className="flex h-full items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                <p className="text-xs font-medium text-muted-foreground">{label}</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-[1.75rem]">
                    {value}
                </p>
                <p className="truncate text-xs text-muted-foreground/80">{detail}</p>
            </div>
            <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${toneIconStyles[tone]}`}
            >
                <Icon className="size-4.5" />
            </div>
        </div>
    );
}

export function BentoHeader({
    title,
    description,
    action,
    bordered = false,
}: {
    title: string;
    description?: string;
    action?: ReactNode;
    bordered?: boolean;
}) {
    return (
        <div
            className={`flex flex-wrap items-start justify-between gap-3 ${
                bordered ? "border-b pb-3.5" : ""
            }`}
        >
            <div className="min-w-0 space-y-0.5">
                <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
                {description ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
                ) : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
        </div>
    );
}

export function EmptyState({ message }: { message: string }) {
    return (
        <div className="flex min-h-48 flex-1 flex-col items-center justify-center gap-2.5 px-6 py-8 text-center">
            <div className="flex size-10 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground">
                <Inbox className="size-4.5" />
            </div>
            <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
        </div>
    );
}

export function PageIntro({
    eyebrow,
    title,
    description,
    action,
}: {
    eyebrow: string;
    title: string;
    description: string;
    action?: ReactNode;
}) {
    return (
        <header className="flex flex-col justify-between gap-4 pb-1 md:flex-row md:items-end">
            <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">{eyebrow}</p>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    {description}
                </p>
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
        </header>
    );
}

/**
 * Debounces ResizeObserver updates so sidebar collapse/expand animations stay smooth
 * without triggering per-frame Recharts SVG re-layouts.
 */
export function ChartFrame({
    children,
    className = "min-h-[200px] flex-1",
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={`w-full min-w-0 ${className}`}>
            <ResponsiveContainer width="100%" height="100%" debounce={220} minWidth={0}>
                {children}
            </ResponsiveContainer>
        </div>
    );
}

interface TooltipPayloadItem {
    name?: string;
    value?: number | string;
    color?: string;
}

export function ChartTooltip({
    active,
    payload,
    label,
}: {
    active?: boolean;
    payload?: TooltipPayloadItem[];
    label?: string | number;
}) {
    if (!active || !payload || payload.length === 0) return null;

    return (
        <div className="min-w-36 rounded-lg border bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-lg">
            {label != null && label !== "" ? (
                <p className="mb-1.5 border-b pb-1 font-mono text-[11px] font-medium text-muted-foreground">
                    {label}
                </p>
            ) : null}
            <div className="space-y-1.5">
                {payload.map((entry, index) => (
                    <div
                        key={`${entry.name ?? "series"}-${index}`}
                        className="flex items-center justify-between gap-4"
                    >
                        <span className="flex items-center gap-2 text-muted-foreground">
                            <span
                                className="inline-block size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: entry.color ?? "currentColor" }}
                            />
                            {entry.name}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                            {typeof entry.value === "number"
                                ? entry.value.toLocaleString()
                                : (entry.value ?? "—")}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

const CHART_BAR_HEIGHTS = ["38%", "62%", "48%", "78%", "54%", "88%", "68%", "44%", "74%", "58%"];

export function BentoMetricSkeleton() {
    return (
        <div className="flex h-full items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                <Skeleton className="h-3.5 w-24 rounded-sm" />
                <Skeleton className="h-7 w-20 rounded-md" />
                <Skeleton className="h-3 w-28 rounded-sm" />
            </div>
            <Skeleton className="size-10 shrink-0 rounded-lg" />
        </div>
    );
}

function BentoHeaderSkeleton({ showAction = false }: { showAction?: boolean }) {
    return (
        <div className="flex items-start justify-between gap-3 pb-2">
            <div className="space-y-1.5">
                <Skeleton className="h-4 w-32 rounded-sm" />
                <Skeleton className="h-3 w-48 max-w-full rounded-sm" />
            </div>
            {showAction ? <Skeleton className="h-7 w-24 shrink-0 rounded-md" /> : null}
        </div>
    );
}

export function BentoChartSkeleton({
    bars = 10,
    showAction = false,
}: {
    bars?: number;
    showAction?: boolean;
}) {
    return (
        <div className="flex h-full min-h-0 flex-1 flex-col gap-3">
            <BentoHeaderSkeleton showAction={showAction} />
            <div className="flex min-h-[160px] flex-1 items-end gap-2 rounded-lg border border-border/40 bg-muted/20 p-4">
                {Array.from({ length: bars }, (_, index) => (
                    <Skeleton
                        key={index}
                        className="flex-1 rounded-t-sm"
                        style={{ height: CHART_BAR_HEIGHTS[index % CHART_BAR_HEIGHTS.length] }}
                    />
                ))}
            </div>
        </div>
    );
}

export function BentoListSkeleton({
    rows = 5,
    showAction = false,
}: {
    rows?: number;
    showAction?: boolean;
}) {
    return (
        <div className="flex h-full min-h-0 flex-1 flex-col gap-3">
            <BentoHeaderSkeleton showAction={showAction} />
            <div className="flex flex-1 flex-col gap-2.5">
                {Array.from({ length: rows }, (_, index) => (
                    <div
                        key={index}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/15 px-3 py-2.5"
                    >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <Skeleton className="size-2.5 shrink-0 rounded-full" />
                            <div className="min-w-0 flex-1 space-y-1.5">
                                <Skeleton className="h-3.5 w-36 max-w-full rounded-sm" />
                                <Skeleton className="h-3 w-24 rounded-sm" />
                            </div>
                        </div>
                        <Skeleton className="h-5 w-14 shrink-0 rounded-full" />
                    </div>
                ))}
            </div>
        </div>
    );
}

export function BentoTableSkeleton({
    rows = 6,
    columns = 4,
    showAction = false,
}: {
    rows?: number;
    columns?: number;
    showAction?: boolean;
}) {
    return (
        <div className="flex h-full min-h-0 flex-1 flex-col gap-3">
            <BentoHeaderSkeleton showAction={showAction} />
            <div className="flex-1 overflow-hidden rounded-lg border border-border/40">
                <div
                    className="grid gap-3 border-b border-border/40 bg-muted/30 px-4 py-2.5"
                    style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                >
                    {Array.from({ length: columns }, (_, index) => (
                        <Skeleton key={index} className="h-3 w-20 rounded-sm" />
                    ))}
                </div>
                <div className="divide-y divide-border/40">
                    {Array.from({ length: rows }, (_, rowIndex) => (
                        <div
                            key={rowIndex}
                            className="grid items-center gap-3 px-4 py-3"
                            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                        >
                            {Array.from({ length: columns }, (_, colIndex) => (
                                <Skeleton
                                    key={colIndex}
                                    className={
                                        colIndex === 0
                                            ? "h-5 w-16 rounded-full"
                                            : "h-3.5 w-4/5 rounded-sm"
                                    }
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function BentoNodeSkeleton() {
    return (
        <div className="flex h-full flex-col justify-between gap-4">
            <div>
                <div className="flex items-start justify-between gap-3">
                    <Skeleton className="size-10 rounded-lg" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="mt-5 h-5 w-24 rounded-sm" />
                <Skeleton className="mt-2 h-3.5 w-36 rounded-sm" />
            </div>
            <div className="space-y-3 border-t border-border/50 pt-3">
                <div className="flex items-center justify-between">
                    <Skeleton className="h-3.5 w-16 rounded-sm" />
                    <Skeleton className="h-3.5 w-20 rounded-sm" />
                </div>
            </div>
        </div>
    );
}

export function BentoSummarySkeleton() {
    return (
        <div className="flex h-full flex-col justify-between gap-3">
            <div className="space-y-2">
                <Skeleton className="h-4 w-32 rounded-sm" />
                <Skeleton className="h-3.5 w-52 max-w-full rounded-sm" />
            </div>
            <Skeleton className="h-2.5 w-full rounded-full" />
        </div>
    );
}

export function BentoActionsSkeleton() {
    return (
        <div className="flex h-full flex-col justify-between gap-4">
            <BentoHeaderSkeleton />
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-3 rounded-lg border border-border/40 bg-muted/15 p-4">
                    <Skeleton className="h-4 w-32 rounded-sm" />
                    <Skeleton className="h-3 w-full rounded-sm" />
                    <Skeleton className="h-9 w-36 rounded-md" />
                </div>
                <div className="space-y-3 rounded-lg border border-border/40 bg-muted/15 p-4">
                    <Skeleton className="h-4 w-32 rounded-sm" />
                    <Skeleton className="h-3 w-full rounded-sm" />
                    <Skeleton className="h-9 w-36 rounded-md" />
                </div>
            </div>
        </div>
    );
}

export type BentoSkeletonVariant =
    "metric" | "chart" | "list" | "table" | "node" | "summary" | "actions";

export interface BentoSkeletonSpec {
    id: string;
    colSpan: number;
    rowSpan: number;
    variant: BentoSkeletonVariant;
    rows?: number;
    columns?: number;
    bars?: number;
    showAction?: boolean;
}

function renderSkeletonContent(spec: BentoSkeletonSpec): ReactNode {
    switch (spec.variant) {
        case "metric":
            return <BentoMetricSkeleton />;
        case "chart":
            return <BentoChartSkeleton bars={spec.bars} showAction={spec.showAction} />;
        case "list":
            return <BentoListSkeleton rows={spec.rows} showAction={spec.showAction} />;
        case "table":
            return (
                <BentoTableSkeleton
                    rows={spec.rows}
                    columns={spec.columns}
                    showAction={spec.showAction}
                />
            );
        case "node":
            return <BentoNodeSkeleton />;
        case "summary":
            return <BentoSummarySkeleton />;
        case "actions":
            return <BentoActionsSkeleton />;
    }
}

export function buildBentoSkeletonItems(specs: BentoSkeletonSpec[]): MagicBentoItem[] {
    return specs.map((spec) => ({
        id: spec.id,
        colSpan: spec.colSpan,
        rowSpan: spec.rowSpan,
        content: renderSkeletonContent(spec),
    }));
}
