import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
import App from "./App.tsx";
import { AuthProvider } from "./hooks/use-auth.tsx";
import { ThemeProvider } from "./hooks/use-theme.tsx";
import { TooltipProvider } from "@/components/ui/tooltip";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <ThemeProvider>
            <AuthProvider>
                <TooltipProvider delay={200}>
                    <App />
                </TooltipProvider>
            </AuthProvider>
        </ThemeProvider>
    </StrictMode>,
);
