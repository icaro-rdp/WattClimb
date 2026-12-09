"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { IconButton, StatusDot, type StatusDotTone } from "@/components/atoms";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface DockIconTriggerProps {
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  dotTone?: StatusDotTone;
  onClick: () => void;
  ariaControls?: string;
}

export function DockIconTrigger({
  label,
  icon,
  active = false,
  dotTone,
  onClick,
  ariaControls,
}: DockIconTriggerProps) {
  return (
    <Tooltip delayDuration={120}>
      <TooltipTrigger asChild>
        <motion.div
          className="relative flex items-center justify-center"
          whileHover={{ scale: 1.12, y: -2 }}
          whileTap={{ scale: 0.93 }}
          transition={{ type: "spring", stiffness: 450, damping: 24 }}
        >
          <IconButton
            active={active}
            size="md"
            aria-label={label}
            aria-expanded={active}
            aria-controls={ariaControls}
            onClick={onClick}
            className={cn(
              "border-border/80 bg-secondary/50 hover:bg-secondary/90"
            )}
          >
            {icon}
          </IconButton>
          {dotTone ? (
            <StatusDot
              tone={dotTone}
              className="pointer-events-none absolute -top-0.5 right-0.5 ring-2 ring-background"
            />
          ) : null}
          <AnimatePresence>
            {active ? (
              <motion.span
                key="dock-active-indicator"
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.4 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-foreground"
              />
            ) : null}
          </AnimatePresence>
        </motion.div>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
