import {
    Children,
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ComponentPropsWithoutRef,
    type ElementType,
    type ReactNode,
} from "react";
import { motion, useInView } from "motion/react";

import { cn } from "@/lib/utils";

interface SequenceContextValue {
    completeItem: (index: number) => void;
    activeIndex: number;
    sequenceStarted: boolean;
}

const SequenceContext = createContext<SequenceContextValue | null>(null);

const ItemIndexContext = createContext<number | null>(null);

const useSequence = () => useContext(SequenceContext);
const useItemIndex = () => useContext(ItemIndexContext);

interface AnimatedSpanProps extends ComponentPropsWithoutRef<typeof motion.div> {
    children: ReactNode;
    delay?: number;
    className?: string;
    startOnView?: boolean;
}

export function AnimatedSpan({
    children,
    delay = 0,
    className,
    startOnView = false,
    ...props
}: AnimatedSpanProps) {
    const elementRef = useRef<HTMLDivElement | null>(null);
    const isInView = useInView(elementRef, { amount: 0.25, once: true });
    const sequence = useSequence();
    const itemIndex = useItemIndex();

    const shouldStart = sequence
        ? sequence.sequenceStarted && (itemIndex === null || sequence.activeIndex >= itemIndex)
        : startOnView
          ? isInView
          : true;

    return (
        <motion.div
            ref={elementRef}
            initial={{ opacity: 0, y: -4 }}
            animate={shouldStart ? { opacity: 1, y: 0 } : { opacity: 0, y: -4 }}
            transition={{
                duration: 0.28,
                delay: sequence ? 0 : delay / 1000,
                ease: [0.22, 1, 0.36, 1],
            }}
            onAnimationComplete={() => {
                if (sequence && itemIndex !== null && shouldStart) {
                    sequence.completeItem(itemIndex);
                }
            }}
            className={cn("grid text-sm font-normal tracking-tight", className)}
            {...props}
        >
            {children}
        </motion.div>
    );
}

interface TypingAnimationProps extends ComponentPropsWithoutRef<"span"> {
    children: string;
    className?: string;
    duration?: number;
    delay?: number;
    as?: ElementType;
    startOnView?: boolean;
}

export function TypingAnimation({
    children,
    className,
    duration = 32,
    delay = 0,
    as: Component = "span",
    startOnView = true,
    ...props
}: TypingAnimationProps) {
    const [displayedText, setDisplayedText] = useState("");
    const [started, setStarted] = useState(false);
    const elementRef = useRef<HTMLElement | null>(null);
    const isInView = useInView(elementRef, { amount: 0.25, once: true });

    const sequence = useSequence();
    const itemIndex = useItemIndex();

    useEffect(() => {
        if (sequence && itemIndex !== null) {
            if (!sequence.sequenceStarted || started) return;
            if (sequence.activeIndex >= itemIndex) {
                const startTimer = window.setTimeout(() => setStarted(true), delay);
                return () => window.clearTimeout(startTimer);
            }
            return;
        }

        if (!startOnView || isInView) {
            const startTimer = window.setTimeout(() => setStarted(true), delay);
            return () => window.clearTimeout(startTimer);
        }
        return undefined;
    }, [delay, isInView, itemIndex, sequence, startOnView, started]);

    useEffect(() => {
        if (!started) return;

        let index = 0;
        const interval = window.setInterval(() => {
            index += 1;
            setDisplayedText(children.slice(0, index));
            if (index >= children.length) {
                window.clearInterval(interval);
                if (sequence && itemIndex !== null) {
                    sequence.completeItem(itemIndex);
                }
            }
        }, duration);

        return () => window.clearInterval(interval);
    }, [children, duration, itemIndex, sequence, started]);

    return (
        <Component
            ref={elementRef}
            className={cn("block min-h-[1.35em] text-sm font-normal tracking-tight", className)}
            {...props}
        >
            {displayedText}
        </Component>
    );
}

interface TerminalProps extends ComponentPropsWithoutRef<"div"> {
    children: ReactNode;
    className?: string;
    sequence?: boolean;
    startOnView?: boolean;
    title?: string;
    headerRight?: ReactNode;
}

export function Terminal({
    children,
    className,
    sequence = true,
    startOnView = true,
    title = "mongosh — iothings_bham_01 (rs0)",
    headerRight,
    ...props
}: TerminalProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const isInView = useInView(containerRef, { amount: 0.2, once: true });
    const [activeIndex, setActiveIndex] = useState(0);

    const sequenceHasStarted = sequence ? !startOnView || isInView : false;

    const completeItem = useCallback((index: number) => {
        setActiveIndex((current) => (index === current ? current + 1 : current));
    }, []);

    const contextValue = useMemo<SequenceContextValue | null>(() => {
        if (!sequence) return null;
        return {
            completeItem,
            activeIndex,
            sequenceStarted: sequenceHasStarted,
        };
    }, [activeIndex, completeItem, sequence, sequenceHasStarted]);

    const wrappedChildren = useMemo(() => {
        if (!sequence) return children;
        return Children.map(children, (child, index) => (
            <ItemIndexContext.Provider key={index} value={index}>
                {child}
            </ItemIndexContext.Provider>
        ));
    }, [children, sequence]);

    return (
        <div
            ref={containerRef}
            className={cn(
                "z-0 w-full rounded-xl border border-border bg-card/85 text-card-foreground shadow-xs",
                className,
            )}
            {...props}
        >
            <div className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-2.5">
                <div className="flex items-center gap-2">
                    <div className="flex flex-row gap-x-1.5">
                        <span className="size-2.5 rounded-full bg-red-500/85" />
                        <span className="size-2.5 rounded-full bg-amber-500/85" />
                        <span className="size-2.5 rounded-full bg-emerald-500/85" />
                    </div>
                    <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">
                        {title}
                    </span>
                </div>
                {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed sm:text-[13px]">
                <code className="grid gap-y-1.5 font-mono">
                    {sequence ? (
                        <SequenceContext.Provider value={contextValue}>
                            {wrappedChildren}
                        </SequenceContext.Provider>
                    ) : (
                        children
                    )}
                </code>
            </pre>
        </div>
    );
}
