/* eslint-disable react-refresh/only-export-components */

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { TelemetryRecord } from "@/features/dashboard/hooks/useIoThings";

export function formatTime(value?: string) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).format(new Date(value));
}

export function formatNumber(value?: number, digits = 1) {
    return value == null || Number.isNaN(value) ? "—" : value.toFixed(digits);
}

export function statusVariant(status: TelemetryRecord["status"]) {
    return status === "CRITICAL" ? "critical" : status === "WARNING" ? "warning" : "success";
}

export function Metric({
    label,
    value,
    detail,
    icon: Icon,
}: {
    label: string;
    value: string;
    detail: string;
    icon: LucideIcon;
}) {
    return (
        <Card className="min-w-0">
            <CardContent className="flex items-start justify-between gap-4 p-5">
                <div>
                    <p className="text-[10px] font-bold tracking-[0.18em] text-muted-foreground uppercase">
                        {label}
                    </p>
                    <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
                </div>
                <Icon className="size-5 text-muted-foreground" />
            </CardContent>
        </Card>
    );
}

export function EmptyState({ message }: { message: string }) {
    return (
        <div className="flex min-h-40 items-center justify-center px-4 text-sm text-muted-foreground">
            {message}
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
        <header className="flex flex-col justify-between gap-4 border-b pb-6 md:flex-row md:items-end">
            <div>
                <p className="mb-2 text-xs font-bold tracking-[0.18em] text-muted-foreground uppercase">
                    {eyebrow}
                </p>
                <h1 className="m-0 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                    {description}
                </p>
            </div>
            {action}
        </header>
    );
}
