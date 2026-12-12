import { Outlet, useLocation } from "react-router";
import { AppHeader } from "./AppHeader";

export function AppLayout() {
    const { pathname } = useLocation();
    const isDashboard = pathname.startsWith("/dashboard");

    return (
        <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
            {!isDashboard && <AppHeader />}
            <main className="flex w-full flex-1 flex-col">
                <Outlet />
            </main>
        </div>
    );
}
