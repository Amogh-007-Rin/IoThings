import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PasswordInput({ className, ...props }: React.ComponentProps<"input">) {
    const [visible, setVisible] = useState(false);

    return (
        <div className={cn("relative", className)}>
            <Input type={visible ? "text" : "password"} className="pr-10" {...props} />
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-1/2 right-1 -translate-y-1/2 w-6 h-6 rounded-full"
                onClick={() => setVisible((previous) => !previous)}
                aria-label={visible ? "Hide password" : "Show password"}
                aria-pressed={visible}
                title={visible ? "Hide password" : "Show password"}
            >
                {visible ? (
                    <Eye className="size-4" aria-hidden="true" />
                ) : (
                    <EyeOff className="size-4" aria-hidden="true" />
                )}
            </Button>
        </div>
    );
}
