import { useRef, type MouseEvent as ReactMouseEvent } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme, type ThemeToggleOrigin } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function ThemeToggle() {
    const { theme, toggleTheme } = useTheme();
    const clickOrigin = useRef<ThemeToggleOrigin | null>(null);
    const isDark = theme === "dark";

    const handleClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
        // Keyboard toggles report (0, 0): fall back to the viewport center.
        clickOrigin.current =
            event.clientX === 0 && event.clientY === 0
                ? null
                : { x: event.clientX, y: event.clientY };
        toggleTheme(clickOrigin.current ?? undefined);
    };

    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={handleClick}
                        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
                        className="rounded-full"
                    />
                }
            >
                {isDark ? (
                    <Sun className="size-4" aria-hidden="true" />
                ) : (
                    <Moon className="size-4" aria-hidden="true" />
                )}
            </TooltipTrigger>
            <TooltipContent>{isDark ? "Light mode" : "Dark mode"}</TooltipContent>
        </Tooltip>
    );
}
