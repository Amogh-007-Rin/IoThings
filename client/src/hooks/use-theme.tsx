/* eslint-disable react-refresh/only-export-components */
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import { flushSync } from "react-dom";

type Theme = "light" | "dark";

export interface ThemeToggleOrigin {
    x: number;
    y: number;
}

interface ThemeContextValue {
    theme: Theme;
    toggleTheme: (origin?: ThemeToggleOrigin) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "theme";
const WAVE_DURATION_MS = 320;
const WAVE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function getInitialTheme(): Theme {
    if (typeof window === "undefined") return "dark";
    try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === "light" || stored === "dark") return stored;
    } catch {
        // Ignore storage errors in restricted contexts.
    }
    return "dark";
}

function prefersReducedMotion(): boolean {
    return (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

function supportsViewTransitions(): boolean {
    return (
        typeof document !== "undefined" &&
        "startViewTransition" in document &&
        typeof document.startViewTransition === "function"
    );
}

function applyThemeToDom(theme: Theme) {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
        window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
        // Ignore storage errors in restricted contexts.
    }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setTheme] = useState<Theme>(getInitialTheme);

    useEffect(() => {
        applyThemeToDom(theme);
    }, [theme]);

    const toggleTheme = useCallback(
        (origin?: ThemeToggleOrigin) => {
            const next: Theme = theme === "dark" ? "light" : "dark";

            if (prefersReducedMotion() || !supportsViewTransitions()) {
                applyThemeToDom(next);
                setTheme(next);
                return;
            }

            const x = origin?.x ?? window.innerWidth / 2;
            const y = origin?.y ?? window.innerHeight / 2;
            const endRadius = Math.hypot(
                Math.max(x, window.innerWidth - x),
                Math.max(y, window.innerHeight - y),
            );

            const root = document.documentElement;
            root.classList.add("theme-switching");

            const transition = document.startViewTransition(() => {
                // Toggle `.dark` synchronously so ::view-transition-new captures the final palette
                // in one pass rather than repainting again in a post-commit effect.
                applyThemeToDom(next);
                flushSync(() => {
                    setTheme(next);
                });
            });

            transition.ready
                .then(() => {
                    root.animate(
                        {
                            clipPath: [
                                `circle(0px at ${x}px ${y}px)`,
                                `circle(${endRadius}px at ${x}px ${y}px)`,
                            ],
                        },
                        {
                            duration: WAVE_DURATION_MS,
                            easing: WAVE_EASING,
                            pseudoElement: "::view-transition-new(root)",
                        },
                    );
                })
                .catch(() => {
                    // Fallback quietly if an overlapping transition aborts.
                });

            transition.finished.finally(() => {
                root.classList.remove("theme-switching");
            });
        },
        [theme],
    );

    const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
    const context = useContext(ThemeContext);
    if (!context) throw new Error("useTheme must be used within ThemeProvider");
    return context;
}
