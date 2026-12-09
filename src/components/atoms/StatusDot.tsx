import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusDotTone = "active" | "warning" | "success" | "neutral";

const TONE_CLASSES: Record<StatusDotTone, string> = {
  active: "bg-primary shadow-[0_0_8px_var(--primary)]",
  warning: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]",
  success: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]",
  neutral: "bg-muted-foreground/50",
};

export interface StatusDotProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusDotTone;
  pulse?: boolean;
}

export function StatusDot({
  tone = "neutral",
  pulse = false,
  className,
  ...props
}: StatusDotProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-2 rounded-full",
        TONE_CLASSES[tone],
        pulse && "animate-pulse",
        className
      )}
      {...props}
    />
  );
}
