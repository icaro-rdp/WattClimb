"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface TogglePillOption<T extends string> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface TogglePillProps<T extends string> {
  options: readonly TogglePillOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  ariaLabel?: string;
  size?: "sm" | "md";
  className?: string;
}

export function TogglePill<T extends string>({
  options,
  value,
  onValueChange,
  ariaLabel,
  size = "md",
  className,
}: TogglePillProps<T>) {
  const pillId = React.useId();

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex w-fit items-center rounded-full border border-border bg-secondary/75 p-1",
        className
      )}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <motion.button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={option.disabled}
            whileTap={option.disabled ? undefined : { scale: 0.97 }}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-45",
              size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1 text-xs",
              selected
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {selected ? (
              <motion.span
                layoutId={`toggle-pill-${pillId}`}
                transition={{ type: "spring", stiffness: 500, damping: 36 }}
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-background/90 shadow-sm ring-1 ring-border/70"
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
