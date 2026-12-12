import { Link, useLocation, useNavigate } from "react-router";
import { LogOut } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function AppHeader() {
    const { isAuthenticated, user, logout } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const handleLogout = async () => {
        await logout();
        await navigate("/login");
    };

    return (
        <header className="flex h-14 w-full items-center justify-between border-b px-4 sm:px-6">
            <Link to="/" className="text-sm font-semibold tracking-widest uppercase">
                Modern Databases
            </Link>
            <div className="flex items-center gap-2">
                {isAuthenticated ? (
                    <>
                        <span className="hidden text-sm text-muted-foreground sm:block">
                            {user?.email}
                        </span>
                        <Button variant="ghost" size="sm" onClick={handleLogout}>
                            <LogOut className="size-3.5" />
                            Sign out
                        </Button>
                    </>
                ) : (
                    <div className="mr-4 p-1 gap-2">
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
                            variant={pathname === "/signup" ? "default" : "ghost"}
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
                    </div>
                )}
                <ThemeToggle />
            </div>
        </header>
    );
}
