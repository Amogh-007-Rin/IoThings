import MetallicPaint from "@/components/MetallicPaint";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

const IOTHINGS_LOGO_SVG = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
        <circle cx="64" cy="64" r="15" fill="#000" />
        <path d="M42 42 A31 31 0 0 0 42 86" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round" />
        <path d="M86 42 A31 31 0 0 1 86 86" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round" />
        <path d="M27 27 A52 52 0 0 0 27 101" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round" />
        <path d="M101 27 A52 52 0 0 1 101 101" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round" />
    </svg>`,
);

const IOTHINGS_LOGO_SRC = `data:image/svg+xml;utf8,${IOTHINGS_LOGO_SVG}`;

const sizeClasses = {
    sm: "size-7",
    md: "size-8",
    lg: "size-9",
} as const;

export function BrandLogo({
    size = "md",
    className,
}: {
    size?: keyof typeof sizeClasses;
    className?: string;
}) {
    const { theme } = useTheme();
    const isLight = theme === "light";

    return (
        <span
            aria-hidden="true"
            className={cn(
                "relative inline-flex shrink-0 items-center justify-center overflow-hidden",
                sizeClasses[size],
                className,
            )}
        >
            <MetallicPaint
                imageSrc={IOTHINGS_LOGO_SRC}
                lightMode={isLight}
                color={isLight ? "#94a3b8" : "#e0f2fe"}
                backgroundColor="transparent"
                density={1.8}
                softness={0.18}
                dispersion={0.28}
                distortion={0.05}
                edgeBend={0.55}
                speed={0.8}
                scale={0.92}
                mouseTilt={0.6}
                intro={false}
            />
        </span>
    );
}
