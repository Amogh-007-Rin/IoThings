import { createBrowserRouter } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { ForgotPasswordPage } from "@/features/auth/pages/ForgotPasswordPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { ResetPasswordPage } from "@/features/auth/pages/ResetPasswordPage";
import { SignupPage } from "@/features/auth/pages/SignupPage";
import { LandingPage } from "@/features/landing/pages/LandingPage";
import { NotFoundPage } from "@/routes/NotFound";
import { RequireAuth, RequireGuest } from "@/routes/guards";
import DashboardPage from "@/features/dashboard/pages/DashboardPage";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import AnalyticsPage from "@/features/dashboard/pages/AnalyticsPage";
import SensorsPage from "@/features/dashboard/pages/SensorsPage";
import AlertsPage from "@/features/dashboard/pages/AlertsPage";
import ClusterPage from "@/features/dashboard/pages/ClusterPage";
import GovernancePage from "@/features/dashboard/pages/GovernancePage";
import MongoShellPage from "@/features/dashboard/pages/MongoShellPage";

export const router = createBrowserRouter([
    {
        element: <AppLayout />,
        children: [
            { index: true, element: <LandingPage /> },
            {
                element: <RequireAuth />,
                children: [
                    {
                        path: "dashboard",
                        element: <DashboardLayout />,
                        children: [
                            { index: true, element: <DashboardPage /> },
                            { path: "analytics", element: <AnalyticsPage /> },
                            { path: "sensors", element: <SensorsPage /> },
                            { path: "alerts", element: <AlertsPage /> },
                            { path: "cluster", element: <ClusterPage /> },
                            { path: "scripts", element: <MongoShellPage /> },
                            { path: "governance", element: <GovernancePage /> },
                        ],
                    },
                ],
            },
            {
                element: <RequireGuest />,
                children: [
                    { path: "login", element: <LoginPage /> },
                    { path: "signup", element: <SignupPage /> },
                ],
            },
            { path: "forgot-password", element: <ForgotPasswordPage /> },
            { path: "reset-password", element: <ResetPasswordPage /> },
            { path: "*", element: <NotFoundPage /> },
        ],
    },
]);
