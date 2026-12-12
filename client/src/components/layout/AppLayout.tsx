import { Outlet } from "react-router";
import { AppHeader } from "./AppHeader";

export function AppLayout() {
    return (
        <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
            <AppHeader />
            <main className="flex w-full flex-1 items-start justify-center px-4 py-8 sm:px-6 lg:py-10">
                <Outlet />
            </main>
        </div>
    );
}
