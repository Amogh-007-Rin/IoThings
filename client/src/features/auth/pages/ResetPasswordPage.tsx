import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { getApiErrorMessage, getPasswordError } from "@/utils/validation";

export function ResetPasswordPage() {
    const { resetPassword } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [token, setToken] = useState(searchParams.get("token") ?? "");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);

        if (!token.trim()) {
            setError("Reset token is missing. Use the link from your email.");
            return;
        }
        const passwordError = getPasswordError(password);
        if (passwordError) {
            setError(passwordError);
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setIsSubmitting(true);
        try {
            await resetPassword(token.trim(), password);
            await navigate("/dashboard");
        } catch (unknown) {
            setError(getApiErrorMessage(unknown, "Unable to reset password."));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout title="Set new password" description="Choose a new password for your account.">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <Label htmlFor="token">Reset token</Label>
                    <Input
                        id="token"
                        type="text"
                        autoComplete="off"
                        placeholder="Paste the token from your email"
                        value={token}
                        onChange={(event) => setToken(event.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="password">New password</Label>
                    <PasswordInput
                        id="password"
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="confirm-password">Confirm password</Label>
                    <PasswordInput
                        id="confirm-password"
                        autoComplete="new-password"
                        placeholder="Repeat your new password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                    />
                </div>
                {error ? (
                    <Alert variant="destructive">
                        <AlertCircle />
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                ) : null}
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? (
                        <>
                            <Loader2 className="size-3.5 animate-spin" />
                            Resetting...
                        </>
                    ) : (
                        "Reset password"
                    )}
                </Button>
                <p className="text-center text-sm text-muted-foreground">
                    <Link
                        to="/login"
                        className="font-medium text-foreground underline underline-offset-4"
                    >
                        Back to sign in
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}
