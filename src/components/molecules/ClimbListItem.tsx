"use client";

import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useI18n } from "@/lib/i18n";
import type { Climb } from "@/lib/schemas";
import { formatDistanceKm, formatElevationM, useUnits } from "@/lib/units";
import { cn } from "@/lib/utils";

export interface ClimbListItemProps {
  climb: Climb;
  distanceKm: number;
  index?: number;
}

function getGradeAccentClass(avgGrade: number): string {
  const pct = avgGrade * 100;
  if (pct >= 12) return "text-rose-500 dark:text-rose-400";
  if (pct >= 9) return "text-orange-500 dark:text-orange-400";
  if (pct >= 6) return "text-amber-600 dark:text-amber-400";
  return "text-emerald-600 dark:text-emerald-400";
}

export function ClimbListItem({
  climb,
  distanceKm,
  index = 0,
}: ClimbListItemProps) {
  const { messages, format } = useI18n();
  const { unitSystem } = useUnits();

  const surfaceLabel = messages.surfaces[climb.surface];

  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -1 }}
      transition={{
        duration: 0.18,
        delay: Math.min(index * 0.025, 0.2),
      }}
      className="group glass-subtle rounded-[22px] p-3 transition-colors hover:border-primary/35"
    >
      {/* Header: Name + distance away & surface left, chevron slot right */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
            {climb.name}
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
            <span className="tabular-nums">
              {format(messages.climbCard.distanceAway, {
                distance: formatDistanceKm(distanceKm, unitSystem),
              })}
            </span>
            <span aria-hidden="true">·</span>
            {climb.surfaceInferred ? (
              <Tooltip delayDuration={120}>
                <TooltipTrigger asChild>
                  <span className="cursor-help text-amber-600 underline decoration-amber-500/50 decoration-dotted underline-offset-2 dark:text-amber-300">
                    {surfaceLabel} ({messages.sidebar.unverifiedSurface})
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  className="max-w-[240px] font-normal leading-relaxed"
                >
                  {messages.tooltips.unverifiedSurface}
                </TooltipContent>
              </Tooltip>
            ) : (
              <span>{surfaceLabel}</span>
            )}
          </div>
        </div>

        <ChevronRight
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground/45 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground/75"
        />
      </div>

      {/* Unified 3-column telemetry strip */}
      <div className="mt-3 grid grid-cols-3 divide-x divide-border/70 rounded-[9px] border border-border/70 bg-background/45 py-2">
        <div className="px-3">
          <div className="text-xs font-semibold tabular-nums text-foreground">
            {formatDistanceKm(climb.lengthM / 1000, unitSystem)}
          </div>
          <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {messages.climbCard.lengthLabel}
          </div>
        </div>

        <div className="px-3">
          <div className="text-xs font-semibold tabular-nums text-foreground">
            +{formatElevationM(climb.gainM, unitSystem)}
          </div>
          <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {messages.climbCard.gainLabel}
          </div>
        </div>

        <div className="px-3">
          <div
            className={cn(
              "text-xs font-semibold tabular-nums",
              getGradeAccentClass(climb.avgGrade)
            )}
          >
            {(climb.avgGrade * 100).toFixed(1)}%
          </div>
          <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {messages.climbCard.avgGradeLabel}
          </div>
        </div>
      </div>
    </motion.li>
  );
}
