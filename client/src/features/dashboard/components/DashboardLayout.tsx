import { NavLink, Outlet } from "react-router";
import {
    Activity,
    BarChart3,
    BellRing,
    Database,
    Gauge,
    LayoutDashboard,
    ShieldCheck,
    Radio,
    type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

type NavigationItem = {
    to: string;
    label: string;
    description: string;
    icon: LucideIcon;
    end?: boolean;
};

const navigation: NavigationItem[] = [
    {
        to: "/dashboard",
        label: "Overview",
        description: "Live command centre",
        icon: LayoutDashboard,
        end: true,
    },
    {
        to: "/dashboard/analytics",
        label: "Analytics",
        description: "Trends and aggregates",
        icon: BarChart3,
    },
    {
        to: "/dashboard/sensors",
        label: "Sensors",
        description: "Device-level intelligence",
        icon: Radio,
    },
    {
        to: "/dashboard/alerts",
        label: "Alerts",
        description: "Risk and event history",
        icon: BellRing,
    },
    {
        to: "/dashboard/cluster",
        label: "Cluster",
        description: "Replica set health",
        icon: Database,
    },
    {
        to: "/dashboard/governance",
        label: "Governance",
        description: "Retention and privacy",
        icon: ShieldCheck,
    },
];

export function DashboardLayout() {
    return (
        <div className="grid w-full max-w-[1600px] gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
            <aside className="h-fit border bg-card shadow-sm lg:sticky lg:top-6">
                <div className="flex items-center justify-between border-b px-5 py-5">
                    <div>
                        <p className="text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                            IoThings
                        </p>
                        <p className="mt-1 text-sm font-semibold">Home control plane</p>
                    </div>
                    <Gauge className="size-5 text-muted-foreground" />
                </div>
                <nav className="grid gap-1 p-3" aria-label="Dashboard navigation">
                    {navigation.map(({ to, label, description, icon: Icon, end }) => (
                        <NavLink
                            end={end}
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `group flex items-start gap-3 border px-3 py-3 transition-colors ${isActive ? "border-foreground bg-foreground text-background" : "border-transparent hover:border-border hover:bg-muted"}`
                            }
                        >
                            <Icon className="mt-0.5 size-4 shrink-0" />
                            <span className="min-w-0">
                                <span className="block text-xs font-bold tracking-wider uppercase">
                                    {label}
                                </span>
                                <span className="mt-1 block truncate text-[11px] opacity-65">
                                    {description}
                                </span>
                            </span>
                        </NavLink>
                    ))}
                </nav>
                <div className="border-t p-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Activity className="size-3.5 text-emerald-500" /> Live telemetry enabled
                    </div>
                    <Badge className="mt-3" variant="outline">
                        HOME_BHAM_01
                    </Badge>
                </div>
            </aside>
            <section className="min-w-0">
                <Outlet />
            </section>
        </div>
    );
}
