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
                "inline-flex items-center border px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase",
                variant === "default" && "border-primary/20 bg-primary/10 text-primary",
                variant === "success" &&
                    "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                variant === "warning" &&
                    "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
                variant === "critical" &&
                    "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
                variant === "outline" && "border-border bg-transparent text-muted-foreground",
                className,
            )}
            {...props}
        />
    );
}
