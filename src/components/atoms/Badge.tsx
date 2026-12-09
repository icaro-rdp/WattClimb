import * as React from "react";
import { Badge as UiBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type AtomBadgeTone =
  | "glass"
  | "excellent"
  | "good"
  | "fair"
  | "marginal"
  | "surface"
  | "unverified"
  | "altitude"
  | "dip";

const TONE_CLASSES: Record<AtomBadgeTone, string> = {
  glass: "border-border bg-secondary/75 text-foreground/90",
  excellent:
    "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  good: "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300",
  fair: "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  marginal:
    "border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300",
  surface: "border-border bg-secondary/60 text-secondary-foreground",
  unverified:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  altitude: "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300",
  dip: "border-orange-500/35 bg-orange-500/12 text-orange-700 dark:text-orange-300",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: AtomBadgeTone;
}

export function Badge({ tone = "glass", className, ...props }: BadgeProps) {
  return (
    <UiBadge
      variant="outline"
      className={cn(TONE_CLASSES[tone], className)}
      {...props}
    />
  );
}
