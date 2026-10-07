import { Link } from "react-router";
import { ArrowRight, Database, KeyRound, SunMoon } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const features = [
  {
    title: "MongoDB Atlas",
    description:
      "Document data modeled with Mongoose schemas, indexes, and validation.",
    Icon: Database,
  },
  {
    title: "Complete auth",
    description:
      "Password accounts, Google, GitHub and Discord OAuth, plus email resets.",
    Icon: KeyRound,
  },
  {
    title: "Adaptive theme",
    description:
      "Dark and light modes with a diagonal sweep wave on every toggle.",
    Icon: SunMoon,
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-12 py-8">
      <section className="flex flex-col items-center gap-5 text-center">
        <span className="rounded-full border px-4 py-1 text-xs font-semibold tracking-widest uppercase text-muted-foreground">
          Bun &middot; Elysia &middot; MongoDB &middot; React
        </span>
        <h1 className="max-w-3xl">
          <p className="text-foreground tracking-normal">Modern Databases, hands on.</p>
        </h1>
        <p className="max-w-xl text-muted-foreground">
          A full-stack learning project with real authentication, password
          resets, OAuth providers, and a themeable React client.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {isAuthenticated ? (
            <Button render={<Link to="/dashboard" />}>
              Open dashboard
              <ArrowRight className="size-3.5" />
            </Button>
          ) : (
            <>
              <Button render={<Link to="/signup" />}>
                Get started
                <ArrowRight className="size-3.5" />
              </Button>
              <Button variant="outline" render={<Link to="/login" />}>
                Sign in
              </Button>
            </>
          )}
        </div>
      </section>

      <section className="grid w-full gap-4 sm:grid-cols-3">
        {features.map(({ title, description, Icon }) => (
          <Card key={title} size="sm">
            <CardHeader>
              <Icon className="size-5 text-foreground" aria-hidden="true" />
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>
    </div>
  );
}
