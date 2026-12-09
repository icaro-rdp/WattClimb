"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface InfoTooltipProps {
  content: React.ReactNode;
  label: string;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
}

export function InfoTooltip({
  content,
  label,
  side = "top",
  className,
}: InfoTooltipProps) {
  return (
    <Tooltip delayDuration={120}>
      <TooltipTrigger asChild>
        <motion.button
          type="button"
          whileHover={{ scale: 1.12 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          aria-label={label}
          className={cn(
            "inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground/80 transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
            className
          )}
        >
          <Info className="size-3.5" />
        </motion.button>
      </TooltipTrigger>
      <TooltipContent
        side={side}
        className="max-w-[260px] font-normal leading-relaxed"
      >
        {content}
      </TooltipContent>
    </Tooltip>
  );
}
