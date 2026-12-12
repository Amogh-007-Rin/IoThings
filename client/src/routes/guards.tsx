import { Navigate, Outlet } from "react-router";
import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";

export function RequireAuth() {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div className="flex min-h-screen w-full bg-background">
                <div className="hidden w-[68px] shrink-0 flex-col gap-4 border-r border-border/60 bg-sidebar px-3 py-4 md:flex">
                    <Skeleton className="mx-auto size-9 rounded-lg" />
                    <div className="mt-4 flex flex-col gap-2">
                        {Array.from({ length: 6 }, (_, index) => (
                            <Skeleton key={index} className="h-9 w-full rounded-lg" />
                        ))}
                    </div>
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex h-14 items-center justify-between border-b border-border/60 px-4">
                        <Skeleton className="h-4 w-44 rounded-sm" />
                        <div className="flex items-center gap-2.5">
                            <Skeleton className="h-7 w-24 rounded-full" />
                            <Skeleton className="size-8 rounded-full" />
                            <Skeleton className="size-8 rounded-full" />
                        </div>
                    </div>
                    <div className="space-y-6 p-4">
                        <div className="space-y-2">
                            <Skeleton className="h-3.5 w-32 rounded-sm" />
                            <Skeleton className="h-8 w-56 rounded-md" />
                            <Skeleton className="h-4 w-96 max-w-full rounded-sm" />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {Array.from({ length: 4 }, (_, index) => (
                                <Skeleton key={index} className="h-[155px] rounded-[14px]" />
                            ))}
                        </div>
                        <div className="grid gap-4 lg:grid-cols-4">
                            <Skeleton className="h-[326px] rounded-[14px] lg:col-span-3" />
                            <Skeleton className="h-[326px] rounded-[14px]" />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return <Outlet />;
}

export function RequireGuest() {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div className="flex w-full items-center justify-center py-20">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (isAuthenticated) {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
}
