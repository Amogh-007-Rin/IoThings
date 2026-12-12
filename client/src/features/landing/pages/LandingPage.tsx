import { Link } from "react-router";
import { ArrowRight, Database, KeyRound, SunMoon } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const features = [
    {
        title: "MongoDB Atlas",
        description: "Document data modeled with Mongoose schemas, indexes, and validation.",
        Icon: Database,
    },
    {
        title: "Complete auth",
        description: "Password accounts, Google, GitHub and Discord OAuth, plus email resets.",
        Icon: KeyRound,
    },
    {
        title: "Adaptive theme",
        description: "Dark and light modes with a diagonal sweep wave on every toggle.",
        Icon: SunMoon,
    },
];

export function LandingPage() {
    const { isAuthenticated } = useAuth();

    return (
        <div className="w-full max-w-5xl space-y-10 text-left">
            <section className="grid gap-8 border-b pb-10 md:grid-cols-[1.2fr_0.8fr] md:items-end">
                <div>
                    <p className="mb-4 text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                        CMP6233 · distributed home automation
                    </p>
                    <h1 className="m-0 text-5xl font-semibold tracking-tight">
                        A clear view of every signal at home.
                    </h1>
                    <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
                        IoThings combines MQTT ingestion, MongoDB replica-set resilience, real-time
                        monitoring, and practical UK GDPR controls in one small operational console.
                    </p>
                    <div className="mt-7 flex flex-wrap gap-3">
                        <Button
                            render={
                                <Link to={isAuthenticated ? "/dashboard" : "/login"}>
                                    {isAuthenticated ? "Open monitor" : "Sign in to monitor"}
                                    <ArrowRight />
                                </Link>
                            }
                        />
                        {!isAuthenticated && (
                            <Button
                                variant="outline"
                                render={<Link to="/signup">Create account</Link>}
                            />
                        )}
                    </div>
                </div>
                <div className="border bg-muted/40 p-6">
                    <p className="text-xs font-bold tracking-[0.18em] text-muted-foreground uppercase">
                        Local development stack
                    </p>
                    <p className="mt-5 font-mono text-sm leading-7">
                        MongoDB rs0 · 3 nodes
                        <br />
                        Mosquitto · MQTT 1883
                        <br />
                        Bun + Elysia · API 3001
                        <br />
                        React + Tauri · client 5173
                    </p>
                </div>
            </section>
            <section className="grid gap-4 md:grid-cols-3">
                {features.map(({ title, description, Icon }) => (
                    <Card key={title}>
                        <CardHeader>
                            <Icon className="mb-5 size-5 text-muted-foreground" />
                            <CardTitle>{title}</CardTitle>
                            <CardDescription>{description}</CardDescription>
                        </CardHeader>
                    </Card>
                ))}
            </section>
        </div>
    );
}
