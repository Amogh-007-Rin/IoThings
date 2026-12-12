import { Link, useLocation, useNavigate } from "react-router";
import { Database, LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

function getInitials(name?: string, email?: string): string {
    const source = name?.trim() || email?.trim() || "U";
    const parts = source.split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
}

export function UserMenu() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        await navigate("/login");
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Account menu"
                        className="rounded-full p-0"
                    />
                }
            >
                <Avatar className="size-full after:hidden">
                    <AvatarFallback className="bg-transparent text-xs font-semibold text-foreground">
                        {getInitials(user?.name, user?.email)}
                    </AvatarFallback>
                </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                    <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col gap-0.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold text-foreground">
                                    {user?.name || "Operator"}
                                </span>
                                <Badge variant="success">Active</Badge>
                            </div>
                            <span className="truncate text-xs text-muted-foreground">
                                {user?.email}
                            </span>
                        </div>
                    </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void navigate("/dashboard")}>
                    <LayoutDashboard />
                    Overview
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void navigate("/dashboard/cluster")}>
                    <Database />
                    Cluster Health
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void navigate("/dashboard/governance")}>
                    <ShieldCheck />
                    Governance
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => void handleLogout()}>
                    <LogOut />
                    Sign out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function AppHeader() {
    const { isAuthenticated } = useAuth();
    const { pathname } = useLocation();
    const isLanding = pathname === "/";

    return (
        <header
            className={
                isLanding
                    ? "absolute inset-x-0 top-0 z-40 w-full bg-transparent"
                    : "sticky top-0 z-40 w-full border-b bg-background/95"
            }
        >
            <div
                className={
                    isLanding
                        ? "mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6"
                        : "mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
                }
            >
                <div className="flex items-center gap-3">
                    <Link
                        to="/"
                        className="group flex items-center gap-2 text-foreground transition-opacity hover:opacity-85"
                    >
                        <BrandLogo size="md" />
                        <span className="text-sm font-semibold tracking-normal">IoThings</span>
                    </Link>
                    <Separator
                        orientation="vertical"
                        className={`hidden h-5 w-px sm:block ${
                            isLanding ? "bg-foreground/45" : "bg-foreground/25"
                        }`}
                    />
                    <span
                        className={`hidden text-xs sm:inline ${
                            isLanding ? "font-medium text-foreground/80" : "text-muted-foreground"
                        }`}
                    >
                        Modern Databases
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    {isAuthenticated ? (
                        <>
                            <ThemeToggle />
                            <UserMenu />
                        </>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Button
                                variant={pathname === "/login" ? "default" : "ghost"}
                                size="sm"
                                render={
                                    <Link
                                        to="/login"
                                        aria-current={pathname === "/login" ? "page" : undefined}
                                    />
                                }
                            >
                                Sign in
                            </Button>
                            <Button
                                variant={pathname === "/signup" ? "default" : "outline"}
                                size="sm"
                                render={
                                    <Link
                                        to="/signup"
                                        aria-current={pathname === "/signup" ? "page" : undefined}
                                    />
                                }
                            >
                                Sign up
                            </Button>
                            <ThemeToggle />
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
