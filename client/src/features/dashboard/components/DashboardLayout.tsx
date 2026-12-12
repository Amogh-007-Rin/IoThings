import { useState, type ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router";
import {
    Activity,
    ArrowUpLeft,
    BellRing,
    Cpu,
    LayoutDashboard,
    ServerCog,
    ShieldCheck,
    TerminalSquare,
} from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { UserMenu } from "@/components/layout/AppHeader";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import {
    SidebarBody,
    SidebarLink,
    SidebarProvider,
    SidebarTrigger,
    useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

interface NavItem {
    label: string;
    subtitle: string;
    to: string;
    end?: boolean;
    icon: ReactNode;
    badge?: string;
}

interface NavGroup {
    label: string;
    items: NavItem[];
}

const navigationGroups: NavGroup[] = [
    {
        label: "Telemetry",
        items: [
            {
                label: "Overview",
                subtitle: "Real-time ingestion and storage telemetry",
                to: "/dashboard",
                end: true,
                icon: <LayoutDashboard className="size-4" />,
            },
            {
                label: "Analytics",
                subtitle: "Downsampled rollups and query latency",
                to: "/dashboard/analytics",
                icon: <Activity className="size-4" />,
            },
            {
                label: "Sensors",
                subtitle: "Connected edge devices and topic health",
                to: "/dashboard/sensors",
                icon: <Cpu className="size-4" />,
            },
        ],
    },
    {
        label: "Operations",
        items: [
            {
                label: "Alerts",
                subtitle: "Threshold incidents and anomaly rules",
                to: "/dashboard/alerts",
                icon: <BellRing className="size-4" />,
            },
            {
                label: "Cluster",
                subtitle: "Partition topology and WAL throughput",
                to: "/dashboard/cluster",
                icon: <ServerCog className="size-4" />,
            },
            {
                label: "Mongo Scripts",
                subtitle: "Custom MQL queries, $lookup joins, and aggregations",
                to: "/dashboard/scripts",
                icon: <TerminalSquare className="size-4" />,
            },
        ],
    },
    {
        label: "Compliance",
        items: [
            {
                label: "Governance",
                subtitle: "Retention windows and audit policies",
                to: "/dashboard/governance",
                icon: <ShieldCheck className="size-4" />,
            },
        ],
    },
];

const allItems = navigationGroups.flatMap((group) => group.items);

function SidebarBrand() {
    const { open, animate } = useSidebar();
    const expanded = open || !animate;

    return (
        <Link
            to="/"
            className="flex h-12 items-center gap-3.5 rounded-lg px-1 text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/80"
        >
            <span className="flex size-9 shrink-0 items-center justify-center">
                <BrandLogo size="md" />
            </span>
            <span
                className={cn(
                    "flex min-w-0 flex-col gap-1 whitespace-nowrap transition-opacity duration-150",
                    expanded ? "opacity-100" : "pointer-events-none opacity-0",
                )}
            >
                <span className="text-[15px] leading-none font-semibold tracking-tight text-sidebar-foreground">
                    IoThings
                </span>
                <span className="font-mono text-[10px] leading-none tracking-widest text-muted-foreground/85 uppercase">
                    Time-Series
                </span>
            </span>
        </Link>
    );
}

function SidebarNavSection({ group, pathname }: { group: NavGroup; pathname: string }) {
    const { open, animate } = useSidebar();
    const expanded = open || !animate;

    return (
        <div className="space-y-1">
            <div className="relative flex h-5 items-center px-2">
                <span
                    className={cn(
                        "font-mono text-[10px] font-medium tracking-widest text-muted-foreground/80 uppercase whitespace-nowrap transition-opacity duration-150",
                        expanded ? "opacity-100" : "opacity-0",
                    )}
                >
                    {group.label}
                </span>
                <span
                    aria-hidden="true"
                    className={cn(
                        "absolute inset-x-2 h-px bg-border/60 transition-opacity duration-150",
                        expanded ? "opacity-0" : "opacity-100",
                    )}
                />
            </div>
            <div className="flex flex-col gap-1">
                {group.items.map((item) => {
                    const isActive = item.end ? pathname === item.to : pathname.startsWith(item.to);

                    return (
                        <SidebarLink
                            key={item.to}
                            isActive={isActive}
                            link={{
                                label: item.label,
                                href: item.to,
                                icon: item.icon,
                                badge: item.badge,
                            }}
                        />
                    );
                })}
            </div>
        </div>
    );
}

function SidebarFooterStatus() {
    const { open, animate } = useSidebar();
    const expanded = open || !animate;

    return (
        <div className="space-y-2 border-t border-border/60 pt-3">
            <div
                title="home_bham_01 • Ingestion Online"
                className="flex h-10 items-center gap-3 overflow-hidden rounded-lg border border-border/60 bg-background/60 px-3"
            >
                <span className="relative flex size-5 shrink-0 items-center justify-center">
                    <span className="inline-flex size-2 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
                </span>
                <span
                    className={cn(
                        "flex min-w-0 flex-1 flex-col leading-tight whitespace-nowrap transition-opacity duration-150",
                        expanded ? "opacity-100" : "pointer-events-none opacity-0",
                    )}
                >
                    <span className="truncate text-[11px] font-medium text-sidebar-foreground">
                        Ingestion Online
                    </span>
                    <span className="truncate font-mono text-[10px] text-muted-foreground">
                        home_bham_01 • 480ms
                    </span>
                </span>
            </div>
            <SidebarLink
                link={{
                    label: "Back to Site",
                    href: "/",
                    icon: <ArrowUpLeft className="size-4" />,
                }}
            />
        </div>
    );
}

export function DashboardLayout() {
    const { pathname } = useLocation();
    const [open, setOpen] = useState(false);

    const activeItem =
        allItems.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to))) ??
        allItems[0];

    return (
        <SidebarProvider open={open} setOpen={setOpen}>
            <div className="flex min-h-screen w-full flex-col bg-sidebar text-foreground md:flex-row">
                <SidebarBody
                    hideMobileBar
                    className="surface-grain justify-between gap-6 border-r border-border/60 bg-sidebar"
                >
                    <div className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
                        <SidebarBrand />
                        <nav aria-label="Dashboard navigation" className="mt-6 flex flex-col gap-4">
                            {navigationGroups.map((group) => (
                                <SidebarNavSection
                                    key={group.label}
                                    group={group}
                                    pathname={pathname}
                                />
                            ))}
                        </nav>
                    </div>
                    <SidebarFooterStatus />
                </SidebarBody>

                <div className="surface-grain relative flex min-h-full min-w-0 flex-1 flex-col overflow-x-clip bg-background">
                    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border/60 bg-background/95 px-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <SidebarTrigger className="md:hidden" />
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
                                    Console
                                </span>
                                <span className="hidden text-xs text-border sm:inline">/</span>
                                <h1 className="truncate text-sm font-semibold tracking-tight text-foreground">
                                    {activeItem.label}
                                </h1>
                                <span className="hidden truncate border-l border-border/70 pl-2.5 text-xs text-muted-foreground lg:inline">
                                    {activeItem.subtitle}
                                </span>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                            <div className="hidden items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-2.5 py-1 font-mono text-[11px] text-muted-foreground sm:inline-flex">
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                <span>CLUSTER LIVE</span>
                            </div>
                            <UserMenu />
                            <ThemeToggle />
                        </div>
                    </header>

                    <main className="relative z-10 w-full flex-1 p-4">
                        <Outlet />
                    </main>
                </div>
            </div>
        </SidebarProvider>
    );
}
