import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

export default function DynamicSquareBackground({
    title,
    tag,
    description,
    buttonText,
    buttonHref,
    icon,
    children,
    className,
}: Readonly<{
    title: string;
    tag: string;
    description: string;
    buttonText: string;
    buttonHref: string;
    icon?: ReactNode;
    children?: ReactNode;
    className?: string;
}>) {
    return (
        <>
            <style>
                {`
        @keyframes tiles {
          0%, 40%, 80% {
            opacity: 0;
          }
          20%, 60% {
            opacity: 1;
          }
        }
      `}
            </style>
            <div
                className={cn(
                    "surface-grain relative flex w-full flex-col gap-6 overflow-hidden rounded-xl border border-border/70 bg-card/35 px-6 py-6 shadow-sm backdrop-blur-md",
                    className,
                )}
            >
                <DecorativeTilesBackground />
                <div className="relative z-20 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            {icon ? (
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-border/80 bg-background/40">
                                    {icon}
                                </div>
                            ) : null}
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-semibold tracking-tight text-foreground">
                                    {title}
                                </h3>
                                <span className="inline-flex items-center rounded-md border border-dashed border-border/80 bg-background/40 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-foreground/80 uppercase">
                                    {tag}
                                </span>
                            </div>
                        </div>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground/75">{description}</p>
                </div>

                {children ? <div className="relative z-20">{children}</div> : null}

                <Link
                    className="relative z-20 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border/80 bg-background/35 px-4 text-xs font-medium text-foreground backdrop-blur-md transition-colors outline-none hover:border-foreground/25 hover:bg-background/55"
                    to={buttonHref}
                >
                    <span>{buttonText}</span>
                    <ArrowUpRight className="size-3.5 text-muted-foreground" />
                </Link>
            </div>
        </>
    );
}

const ROWS = 22;
const COLUMNS = 46;
const ANIMATION_DURATION = 14;

function tileDelay(row: number, col: number): string {
    const hash = ((row * 37 + col * 73 + row * col * 11) % 97) / 97;
    return `${(hash * ANIMATION_DURATION).toFixed(2)}s`;
}

const DecorativeTilesBackground = () => {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 flex flex-col overflow-hidden select-none"
        >
            {Array.from({ length: ROWS }).map((_, rowIndex) => (
                <div
                    className="flex h-4 w-full shrink-0 border-b border-dashed border-foreground/10"
                    key={`line-${rowIndex}`}
                >
                    {Array.from({ length: COLUMNS }).map((__, colIndex) => (
                        <div
                            className="relative h-4 w-4 shrink-0 border-r border-dashed border-foreground/10"
                            key={`tile-${colIndex}`}
                        >
                            <div
                                className="h-4 w-4 bg-foreground/4.5 dark:bg-foreground/4.5"
                                style={{
                                    opacity: 0,
                                    animationName: "tiles",
                                    animationIterationCount: "infinite",
                                    animationTimingFunction: "ease",
                                    animationDelay: tileDelay(rowIndex, colIndex),
                                    animationDuration: `${ANIMATION_DURATION}s`,
                                }}
                            />
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
};
