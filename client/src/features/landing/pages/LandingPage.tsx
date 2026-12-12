import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
    Activity,
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Database,
    KeyRound,
    Radio,
    Server,
    ShieldCheck,
    SunMoon,
} from "lucide-react";
import CardSwap, { Card as SwapCard, type CardSwapRef } from "@/components/CardSwap";
import GradientASCII from "@/components/GradientASCII";
import SpecularButton from "@/components/SpecularButton";
import DynamicSquareBackground from "@/components/ui/custom/dynamic-square-background";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const capabilities = [
    {
        id: "01",
        tag: "Storage Layer",
        title: "MongoDB Replica Set",
        summary:
            "Time-series and telemetry documents modeled with Mongoose schemas, compound indexes, and automatic primary failover.",
        Icon: Database,
        accent: "text-emerald-600 dark:text-emerald-400",
        previewLabel: "rs0 · PRIMARY",
        previewLines: [
            "db.telemetry.createIndex({ homeId: 1, timestamp: -1 })",
            "writeConcern: { w: 'majority', j: true }",
            "members: [mongo1:27017, mongo2:27017, mongo3:27017]",
        ],
        specs: [
            { label: "Topology", value: "3-node rs0" },
            { label: "Write concern", value: "Majority" },
            { label: "Failover", value: "Automatic" },
            { label: "Modeling", value: "Mongoose ODM" },
        ],
        href: "/dashboard/cluster",
        ctaLabel: "Inspect cluster topology",
    },
    {
        id: "02",
        tag: "Ingestion Bus",
        title: "Real-Time MQTT",
        summary:
            "Continuous sensor ingestion over Mosquitto with live WebSocket streaming straight to your operational console.",
        Icon: Radio,
        accent: "text-blue-600 dark:text-blue-400",
        previewLabel: "mqtt://1883 · LIVE",
        previewLines: [
            "TOPIC  iothings/home_bham_01/living_room/climate",
            "FRAME  { temp: 21.4, humidity: 48, status: 'NORMAL' }",
            "STREAM ws://3001/ws/telemetry → 60ms dispatch",
        ],
        specs: [
            { label: "Broker", value: "Mosquitto 1883" },
            { label: "Transport", value: "WebSocket" },
            { label: "Buffering", value: "100-event ring" },
            { label: "Latency", value: "Sub-second" },
        ],
        href: "/dashboard",
        ctaLabel: "Open live telemetry",
    },
    {
        id: "03",
        tag: "Access Control",
        title: "Complete Auth",
        summary:
            "Password accounts, Google, GitHub and Discord OAuth providers, plus token-based email password resets.",
        Icon: KeyRound,
        accent: "text-violet-600 dark:text-violet-400",
        previewLabel: "SESSION · VERIFIED",
        previewLines: [
            "PROVIDERS  Password · Google · GitHub · Discord",
            "GUARDS     RequireAuth · RequireGuest",
            "RECOVERY   Signed token reset flow + validation",
        ],
        specs: [
            { label: "OAuth", value: "3 providers" },
            { label: "Sessions", value: "Cookie + API" },
            { label: "Recovery", value: "Token reset" },
            { label: "Route guards", value: "Strict RBAC" },
        ],
        href: "/dashboard",
        ctaLabel: "Open operator console",
    },
    {
        id: "04",
        tag: "Compliance & UI",
        title: "UK GDPR & Adaptive UI",
        summary:
            "90-day TTL retention, one-click subject data export and erasure, plus smooth dark and light theme transitions.",
        Icon: SunMoon,
        accent: "text-amber-600 dark:text-amber-400",
        previewLabel: "TTL · 90 DAYS",
        previewLines: [
            "INDEX   idx_gdpr_90d_ttl (expireAfterSeconds: 7776000)",
            "ART 15  GET /api/v1/gdpr/export/home_bham_01",
            "ART 17  DELETE /api/v1/gdpr/erasure/home_bham_01",
        ],
        specs: [
            { label: "Retention", value: "90-day TTL" },
            { label: "Export", value: "JSON Archive" },
            { label: "Erasure", value: "Verified purge" },
            { label: "Theme", value: "View Transition" },
        ],
        href: "/dashboard/governance",
        ctaLabel: "Review UK GDPR controls",
    },
];

const stackNodes = [
    { label: "Database", value: "MongoDB rs0 · 3 nodes", status: "Replica Set" },
    { label: "Broker", value: "Mosquitto · MQTT 1883", status: "Ingestion" },
    { label: "Backend", value: "Bun + Elysia · API 3001", status: "REST + WS" },
    { label: "Client", value: "React + Tauri · 5173", status: "Console" },
];

const pipelineStages = [
    { step: "01", title: "Edge Sensors", detail: "Climate, smoke & power telemetry" },
    { step: "02", title: "MQTT Broker", detail: "Low-latency topic pub/sub" },
    { step: "03", title: "Elysia Engine", detail: "Validation & alert evaluation" },
    { step: "04", title: "MongoDB rs0", detail: "Replicated storage & TTL index" },
];

const LIGHT_ASCII_CONFIG = {
    colors: ["#1e3a8a", "#2563eb", "#7dd3fc", "#f8fafc"],
    shape: "horizon" as const,
    characters: " .:+x08#@",
    cellSize: 16,
    density: 0.65,
    glyphOpacity: 0.42,
    gradientOpacity: 0.34,
    glow: 0.1,
    flicker: 0.12,
    softness: 0.55,
    flow: 0.4,
    speed: 0.7,
    grain: 0.03,
    lightMode: true,
};

const DARK_ASCII_CONFIG = {
    colors: ["#090d16", "#1d4ed8", "#38bdf8", "#a5f3fc"],
    shape: "horizon" as const,
    characters: " .:+x08#@",
    cellSize: 16,
    density: 0.78,
    glyphOpacity: 0.72,
    gradientOpacity: 0.55,
    glow: 0.35,
    flicker: 0.18,
    softness: 0.5,
    flow: 0.45,
    speed: 0.8,
    grain: 0.05,
    lightMode: false,
};

export function LandingPage() {
    const { isAuthenticated } = useAuth();
    const { theme } = useTheme();
    const navigate = useNavigate();
    const isDark = theme === "dark";
    const asciiConfig = isDark ? DARK_ASCII_CONFIG : LIGHT_ASCII_CONFIG;

    const cardSwapRef = useRef<CardSwapRef>(null);
    const [activeCapability, setActiveCapability] = useState(0);
    const current = capabilities[activeCapability] ?? capabilities[0];

    const handleSelectCapability = (targetIndex: number) => {
        if (targetIndex === activeCapability) return;
        const total = capabilities.length;
        const forwardSteps = (targetIndex - activeCapability + total) % total;
        const backwardSteps = (activeCapability - targetIndex + total) % total;
        if (forwardSteps <= backwardSteps) {
            for (let step = 0; step < forwardSteps; step++) {
                cardSwapRef.current?.next();
            }
        } else {
            for (let step = 0; step < backwardSteps; step++) {
                cardSwapRef.current?.prev();
            }
        }
    };

    return (
        <div className="relative isolate flex w-full flex-1 flex-col overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20">
                <GradientASCII {...asciiConfig} clickEffect="wave" mouseInteraction />
            </div>
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-background/10 via-background/30 to-background/90"
            />

            <div className="mx-auto w-full max-w-[1600px] space-y-16 px-4 pt-24 pb-12 sm:px-6 lg:pt-28 lg:pb-16">
                <section className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center xl:gap-16">
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <Badge variant="outline" className="bg-background/70 backdrop-blur-xs">
                                CMP6233
                            </Badge>
                            <span className="text-xs font-medium text-foreground/80">
                                Distributed Home Automation
                            </span>
                        </div>

                        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                            A clear view of every signal at home.
                        </h1>

                        <p className="max-w-xl text-base leading-relaxed text-foreground/80">
                            IoThings combines MQTT ingestion, MongoDB replica-set resilience,
                            real-time telemetry analytics, and practical UK GDPR controls in one
                            calm operational console.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <SpecularButton
                                size="md"
                                radius={12}
                                tint={isDark ? "#ffffff" : "#0f172a"}
                                tintOpacity={isDark ? 0.04 : 0.85}
                                blur={isDark ? 0 : 8}
                                textColor={isDark ? "#f5f5f5" : "#f8fafc"}
                                lineColor={isDark ? "#ffffff" : "#93c5fd"}
                                baseColor={isDark ? "#525252" : "#475569"}
                                glow={isDark ? 1 : 0.85}
                                onClick={() =>
                                    void navigate(isAuthenticated ? "/dashboard" : "/login")
                                }
                            >
                                {isAuthenticated ? "Open console" : "Sign in to monitor"}
                                <ArrowRight className="size-4" />
                            </SpecularButton>
                            {!isAuthenticated && (
                                <Button
                                    size="lg"
                                    variant="outline"
                                    className="bg-background/75 backdrop-blur-xs"
                                    render={<Link to="/signup">Create account</Link>}
                                />
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-foreground/80">
                            <span className="flex items-center gap-1.5">
                                <Activity className="size-3.5 text-emerald-500" />
                                Live WebSocket stream
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Server className="size-3.5 text-blue-500" />
                                3-node replica topology
                            </span>
                            <span className="flex items-center gap-1.5">
                                <ShieldCheck className="size-3.5 text-amber-500" />
                                90-day TTL governance
                            </span>
                        </div>
                    </div>

                    <Card className="surface-grain bg-card/40 shadow-sm backdrop-blur-md">
                        <CardHeader className="relative z-10 border-b border-border/70">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <CardTitle>Development stack</CardTitle>
                                    <CardDescription className="text-foreground/70">
                                        Local infrastructure endpoints
                                    </CardDescription>
                                </div>
                                <Badge variant="success">Ready</Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="relative z-10 divide-y divide-border/60 pt-0">
                            {stackNodes.map((node) => (
                                <div
                                    key={node.label}
                                    className="flex items-center justify-between gap-4 py-3.5 text-xs first:pt-2 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-medium text-muted-foreground">
                                            {node.label}
                                        </p>
                                        <p className="mt-0.5 truncate font-mono text-xs font-medium text-foreground">
                                            {node.value}
                                        </p>
                                    </div>
                                    <Badge variant="outline" className="shrink-0">
                                        {node.status}
                                    </Badge>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </section>

                <section className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] xl:gap-14">
                    <div className="flex w-full items-center justify-center py-6">
                        <CardSwap
                            ref={cardSwapRef}
                            width={420}
                            height={268}
                            cardDistance={30}
                            verticalDistance={36}
                            depth={70}
                            skewAmount={0}
                            hoverSpread={0.08}
                            dim={0.28}
                            delay={4500}
                            theme={isDark ? "dark" : "light"}
                            onChange={setActiveCapability}
                            className="max-w-[580px]"
                        >
                            {capabilities.map(
                                ({ id, tag, title, Icon, accent, previewLabel, previewLines }) => (
                                    <SwapCard key={id}>
                                        <div className="card-swap-item p-3">
                                            <div className="card-swap-head justify-between">
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <span className="card-swap-icon">
                                                        <Icon className={`size-3.5 ${accent}`} />
                                                    </span>
                                                    <span className="card-swap-title text-sm! font-semibold!">
                                                        {title}
                                                    </span>
                                                </div>
                                                <span className="shrink-0 font-mono text-[11px] opacity-80">
                                                    {id} · {tag}
                                                </span>
                                            </div>
                                            <div className="card-swap-media flex flex-col justify-between p-3.5">
                                                <div className="flex items-center justify-between gap-2 border-b border-current/15 pb-2">
                                                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                                                        <span className="size-1.5 rounded-full bg-emerald-500" />
                                                        {previewLabel}
                                                    </span>
                                                    <span className="font-mono text-[11px] opacity-75">
                                                        home_bham_01
                                                    </span>
                                                </div>
                                                <div className="my-auto space-y-1.5 py-1.5 font-mono text-[11px] leading-snug font-medium">
                                                    {previewLines.map((line) => (
                                                        <p
                                                            key={line}
                                                            className="truncate rounded-md bg-black/5 px-2.5 py-1.5 dark:bg-white/10"
                                                        >
                                                            {line}
                                                        </p>
                                                    ))}
                                                </div>
                                                <div className="flex items-center justify-between text-[11px] opacity-75">
                                                    <span>Drag or click to cycle</span>
                                                    <span>IoThings Architecture</span>
                                                </div>
                                            </div>
                                        </div>
                                    </SwapCard>
                                ),
                            )}
                        </CardSwap>
                    </div>

                    <div className="space-y-5">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <span className="surface-grain inline-flex items-center gap-1.5 overflow-hidden rounded-md border border-dashed border-border/80 bg-card/40 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-foreground/80 uppercase backdrop-blur-xs">
                                        <span className="relative z-10 size-1.5 rounded-full bg-foreground/70" />
                                        <span className="relative z-10">Core Capabilities</span>
                                    </span>
                                    <span className="font-mono text-[11px] text-foreground/70 tabular-nums">
                                        {current.id} / 0{capabilities.length}
                                    </span>
                                </div>
                                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                    Built for telemetry reliability
                                </h2>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="outline"
                                    className="rounded-lg border-dashed border-border/80 bg-card/35 backdrop-blur-xs hover:border-foreground/25 hover:bg-card/60 focus-visible:border-foreground/30 focus-visible:ring-0"
                                    onClick={() => cardSwapRef.current?.prev()}
                                    aria-label="Previous capability card"
                                >
                                    <ChevronLeft className="size-4" />
                                </Button>
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="outline"
                                    className="rounded-lg border-dashed border-border/80 bg-card/35 backdrop-blur-xs hover:border-foreground/25 hover:bg-card/60 focus-visible:border-foreground/30 focus-visible:ring-0"
                                    onClick={() => cardSwapRef.current?.next()}
                                    aria-label="Next capability card"
                                >
                                    <ChevronRight className="size-4" />
                                </Button>
                            </div>
                        </div>

                        <DynamicSquareBackground
                            title={current.title}
                            tag={current.previewLabel}
                            description={current.summary}
                            icon={<current.Icon className={`size-4.5 ${current.accent}`} />}
                            buttonText={isAuthenticated ? current.ctaLabel : "Sign in to explore"}
                            buttonHref={isAuthenticated ? current.href : "/login"}
                        >
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                {current.specs.map((spec) => (
                                    <div
                                        key={spec.label}
                                        className="rounded-lg border border-dashed border-border/75 bg-background/35 px-3 py-2 backdrop-blur-xs"
                                    >
                                        <p className="text-[10px] text-foreground/65">
                                            {spec.label}
                                        </p>
                                        <p className="mt-0.5 truncate font-mono text-xs font-semibold text-foreground">
                                            {spec.value}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </DynamicSquareBackground>

                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {capabilities.map((item, index) => {
                                const isActive = index === activeCapability;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => handleSelectCapability(index)}
                                        className={`surface-grain flex flex-col items-start overflow-hidden rounded-xl border px-3.5 py-2.5 text-left backdrop-blur-md transition-colors outline-none focus-visible:border-foreground/30 ${
                                            isActive
                                                ? "border-foreground/25 bg-card/50 text-foreground shadow-2xs"
                                                : "border-dashed border-border/70 bg-card/25 text-foreground/70 hover:border-foreground/20 hover:bg-card/40 hover:text-foreground"
                                        }`}
                                    >
                                        <div className="relative z-10 flex w-full items-center justify-between gap-2">
                                            <span className="font-mono text-[10px] opacity-65">
                                                {item.id}
                                            </span>
                                            {isActive ? (
                                                <span className="size-1.5 rounded-full bg-foreground/75" />
                                            ) : null}
                                        </div>
                                        <span className="relative z-10 mt-1 w-full truncate text-xs font-medium">
                                            {item.title}
                                        </span>
                                        <span className="relative z-10 mt-0.5 w-full truncate text-[10px] opacity-65">
                                            {item.tag}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <section
                    aria-label="Telemetry pipeline"
                    className="group relative overflow-hidden py-3 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
                >
                    <div className="flex w-max animate-[marquee-scroll_36s_linear_infinite] will-change-transform group-hover:[animation-play-state:paused] motion-reduce:animate-none">
                        {[0, 1].map((trackIndex) => (
                            <div
                                key={trackIndex}
                                aria-hidden={trackIndex === 1 || undefined}
                                className="flex shrink-0 items-center gap-4 pr-4"
                            >
                                {[0, 1].map((repeatIndex) =>
                                    pipelineStages.map((stage) => (
                                        <div
                                            key={`${trackIndex}-${repeatIndex}-${stage.step}`}
                                            className="flex shrink-0 items-center gap-4"
                                        >
                                            <div className="surface-grain flex items-center gap-2.5 overflow-hidden rounded-xl border border-dotted border-foreground/25 bg-card/40 px-3.5 py-2.5 shadow-2xs backdrop-blur-md">
                                                <span className="relative z-10 rounded-md bg-muted/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                                                    {stage.step}
                                                </span>
                                                <div className="relative z-10 whitespace-nowrap">
                                                    <p className="text-xs font-medium leading-tight">
                                                        {stage.title}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-foreground/70">
                                                        {stage.detail}
                                                    </p>
                                                </div>
                                            </div>
                                            <ChevronRight
                                                aria-hidden="true"
                                                className="size-3.5 shrink-0 text-muted-foreground/45"
                                            />
                                        </div>
                                    )),
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </div>
    );
}
