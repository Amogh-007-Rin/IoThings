import type { ComponentProps } from "react";
import { cn } from "cn";

type BadgeVariant = "default" | "success" | "warning" | "critical" | "outline";

export function Badge({
    className,
    variant = "default",
    ...props
}: ComponentProps<"span"> & { variant?: BadgeVariant }) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
                variant === "default" && "border-primary/15 bg-primary/10 text-primary",
                variant === "success" &&
                    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                variant === "warning" &&
                    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
                variant === "critical" &&
                    "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-400",
                variant === "outline" && "border-border bg-muted/40 text-muted-foreground",
                className,
            )}
            {...props}
        />
    );
}
