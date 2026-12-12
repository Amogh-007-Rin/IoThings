import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { OAuthButtons } from "@/features/auth/components/OAuthButtons";
import {
    getApiErrorMessage,
    getNameError,
    getPasswordError,
    isValidEmail,
} from "@/utils/validation";

export function SignupPage() {
    const { signup } = useAuth();
    const navigate = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);

        const nameError = getNameError(name);
        if (nameError) {
            setError(nameError);
            return;
        }
        if (!isValidEmail(email)) {
            setError("Enter a valid email address.");
            return;
        }
        const passwordError = getPasswordError(password);
        if (passwordError) {
            setError(passwordError);
            return;
        }

        setIsSubmitting(true);
        try {
            await signup(name.trim(), email.trim(), password);
            await navigate("/dashboard");
        } catch (unknown) {
            setError(getApiErrorMessage(unknown, "Unable to create account."));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout title="Sign up" description="Create an account to access the console.">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                        id="name"
                        type="text"
                        autoComplete="name"
                        placeholder="Alex Mercer"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="password">Password</Label>
                    <PasswordInput
                        id="password"
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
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
                            Creating account...
                        </>
                    ) : (
                        "Sign up"
                    )}
                </Button>
                <OAuthButtons />
                <p className="text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link
                        to="/login"
                        className="font-medium text-foreground underline underline-offset-4"
                    >
                        Sign in
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}
