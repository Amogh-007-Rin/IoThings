/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { IconMenu2, IconX } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

export interface SidebarLinkItem {
    label: string;
    href: string;
    icon: React.JSX.Element | React.ReactNode;
    badge?: string;
}

interface SidebarContextProps {
    open: boolean;
    setOpen: React.Dispatch<React.SetStateAction<boolean>>;
    animate: boolean;
}

const SidebarContext = createContext<SidebarContextProps | undefined>(undefined);

export const useSidebar = () => {
    const context = useContext(SidebarContext);
    if (!context) {
        throw new Error("useSidebar must be used within a SidebarProvider");
    }
    return context;
};

export const SidebarProvider = ({
    children,
    open: openProp,
    setOpen: setOpenProp,
    animate = true,
}: {
    children: React.ReactNode;
    open?: boolean;
    setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
    animate?: boolean;
}) => {
    const [openState, setOpenState] = useState(false);

    const open = openProp !== undefined ? openProp : openState;
    const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;

    return (
        <SidebarContext.Provider value={{ open, setOpen, animate }}>
            {children}
        </SidebarContext.Provider>
    );
};

export const Sidebar = ({
    children,
    open,
    setOpen,
    animate,
}: {
    children: React.ReactNode;
    open?: boolean;
    setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
    animate?: boolean;
}) => {
    const existingContext = useContext(SidebarContext);
    if (existingContext && open === undefined && setOpen === undefined) {
        return <>{children}</>;
    }

    return (
        <SidebarProvider open={open} setOpen={setOpen} animate={animate}>
            {children}
        </SidebarProvider>
    );
};

export const SidebarBody = ({
    hideMobileBar = false,
    ...props
}: React.HTMLAttributes<HTMLElement> & { hideMobileBar?: boolean }) => {
    return (
        <>
            <DesktopSidebar {...props} />
            <MobileSidebar
                hideMobileBar={hideMobileBar}
                {...(props as React.HTMLAttributes<HTMLDivElement>)}
            />
        </>
    );
};

export const SidebarTrigger = ({
    className,
    ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) => {
    const { open, setOpen } = useSidebar();

    return (
        <button
            type="button"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setOpen((prev) => !prev)}
            className={cn(
                "inline-flex size-8 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground transition-colors hover:bg-accent",
                className,
            )}
            {...props}
        >
            <IconMenu2 className="size-4" />
        </button>
    );
};

export const DesktopSidebar = ({
    className,
    children,
    ...props
}: React.HTMLAttributes<HTMLElement>) => {
    const { open, setOpen, animate } = useSidebar();

    if (!animate) {
        return (
            <aside
                className={cn(
                    "hidden w-[248px] shrink-0 flex-col bg-sidebar px-3 py-4 text-sidebar-foreground md:sticky md:top-0 md:flex md:h-screen",
                    className,
                )}
                {...props}
            >
                {children}
            </aside>
        );
    }

    // Expand smoothly in-flow so dashboard content shifts right as a unit.
    return (
        <aside
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            className={cn(
                "hidden shrink-0 flex-col overflow-hidden bg-sidebar px-3 py-4 text-sidebar-foreground transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] md:sticky md:top-0 md:flex md:h-screen",
                open ? "w-[248px]" : "w-[68px]",
                className,
            )}
            {...props}
        >
            {children}
        </aside>
    );
};

export const MobileSidebar = ({
    className,
    children,
    hideMobileBar = false,
    ...props
}: React.HTMLAttributes<HTMLDivElement> & { hideMobileBar?: boolean }) => {
    const { open, setOpen } = useSidebar();

    return (
        <>
            {!hideMobileBar ? (
                <div
                    className={cn(
                        "flex h-14 w-full shrink-0 items-center justify-between border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground md:hidden",
                    )}
                    {...props}
                >
                    <div className="flex w-full items-center justify-end">
                        <SidebarTrigger />
                    </div>
                </div>
            ) : null}
            <AnimatePresence>
                {open && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            onClick={() => setOpen(false)}
                            className="fixed inset-0 z-40 bg-black/50 md:hidden"
                        />
                        <motion.div
                            initial={{ x: "-100%" }}
                            animate={{ x: 0 }}
                            exit={{ x: "-100%" }}
                            transition={{
                                duration: 0.22,
                                ease: [0.22, 1, 0.36, 1],
                            }}
                            className={cn(
                                "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col justify-between border-r border-sidebar-border bg-sidebar p-5 text-sidebar-foreground shadow-2xl will-change-transform md:hidden",
                                className,
                            )}
                        >
                            <button
                                type="button"
                                aria-label="Close navigation menu"
                                onClick={() => setOpen(false)}
                                className="absolute top-4 right-4 z-50 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
                            >
                                <IconX className="size-4" />
                            </button>
                            {children}
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    );
};

export const SidebarLink = ({
    link,
    className,
    isActive = false,
    onClick,
    ...props
}: {
    link: SidebarLinkItem;
    className?: string;
    isActive?: boolean;
    onClick?: () => void;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick">) => {
    const { open, animate, setOpen } = useSidebar();

    const content = (
        <>
            <span
                className={cn(
                    "flex size-5 shrink-0 items-center justify-center transition-colors",
                    isActive
                        ? "text-sidebar-primary-foreground"
                        : "text-muted-foreground group-hover/sidebar:text-sidebar-foreground",
                )}
            >
                {link.icon}
            </span>
            <span
                className={cn(
                    "flex min-w-0 flex-1 items-center justify-between gap-2 whitespace-nowrap transition-opacity duration-150",
                    animate && !open ? "pointer-events-none opacity-0" : "opacity-100",
                )}
            >
                <span className="truncate transition-transform duration-150 group-hover/sidebar:translate-x-0.5">
                    {link.label}
                </span>
                {link.badge ? (
                    <span
                        className={cn(
                            "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-medium",
                            isActive
                                ? "bg-sidebar-primary-foreground/15 text-sidebar-primary-foreground"
                                : "bg-muted text-muted-foreground",
                        )}
                    >
                        {link.badge}
                    </span>
                ) : null}
            </span>
        </>
    );

    const sharedClassName = cn(
        "group/sidebar flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/80",
        isActive
            ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs"
            : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
        className,
    );

    const handleClick = () => {
        onClick?.();
        if (typeof window !== "undefined" && window.innerWidth < 768) {
            setOpen(false);
        }
    };

    if (link.href.startsWith("/")) {
        return (
            <Link to={link.href} onClick={handleClick} className={sharedClassName} {...props}>
                {content}
            </Link>
        );
    }

    return (
        <a href={link.href} onClick={handleClick} className={sharedClassName} {...props}>
            {content}
        </a>
    );
};
