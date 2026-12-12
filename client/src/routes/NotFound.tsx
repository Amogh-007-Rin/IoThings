import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthLayout } from "@/features/auth/components/AuthLayout";

export function NotFoundPage() {
    return (
        <AuthLayout
            title="404 · Page not found"
            description="The route you requested does not exist or has been moved."
        >
            <Button variant="outline" className="w-full" render={<Link to="/" />}>
                <ArrowLeft className="size-3.5" />
                Return home
            </Button>
        </AuthLayout>
    );
}
