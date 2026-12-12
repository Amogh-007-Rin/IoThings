import type { ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AuthLayoutProps {
    title: string;
    description: string;
    children: ReactNode;
}

export function AuthLayout({ title, description, children }: AuthLayoutProps) {
    return (
        <div className="surface-grain relative flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
            <div className="relative z-10 w-full max-w-md space-y-5">
                <div className="flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground">
                    <BrandLogo size="sm" />
                    <span>IoThings · Control Plane Access</span>
                </div>
                <Card className="surface-grain w-full shadow-sm">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-xl">{title}</CardTitle>
                        <CardDescription>{description}</CardDescription>
                    </CardHeader>
                    <CardContent>{children}</CardContent>
                </Card>
            </div>
        </div>
    );
}
