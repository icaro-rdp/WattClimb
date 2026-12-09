"use client";

import { motion } from "framer-motion";
import { Compass, MapPin, Mountain } from "lucide-react";
import { Badge } from "@/components/atoms";
import { useI18n } from "@/lib/i18n";
import { formatRadiusKm, useUnits } from "@/lib/units";
import type { SearchRadiusKm } from "@/lib/data";

export interface MapCanvasShellProps {
  centerLat: number;
  centerLon: number;
  radiusKm: SearchRadiusKm;
  matchedCount: number;
  locationLabel: string;
}

export function MapCanvasShell({
  centerLat,
  centerLon,
  radiusKm,
  matchedCount,
  locationLabel,
}: MapCanvasShellProps) {
  const { messages, format } = useI18n();
  const { unitSystem } = useUnits();

  return (
    <div className="map-grid-surface relative flex h-full w-full items-center justify-center overflow-hidden">
      {/* Decorative topographic rings anchoring the visual center */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute size-[460px] rounded-full border border-primary/15 bg-primary/[0.03]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute size-[280px] rounded-full border border-primary/25 bg-primary/[0.04]"
      />

      <motion.div
        key={`${locationLabel}-${radiusKm}`}
        initial={{ opacity: 0.75, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className="glass-panel relative z-10 max-w-md rounded-3xl p-6 text-center"
      >
        <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl border border-primary/30 bg-primary/12 text-primary">
          <Mountain className="size-5" />
        </div>
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {messages.mapShell.title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {messages.mapShell.subtitle}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Badge tone="glass" className="gap-1.5 px-2.5 py-1">
            <MapPin className="size-3 text-primary" />
            <span>{locationLabel}</span>
            <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
              ({centerLat.toFixed(2)}, {centerLon.toFixed(2)})
            </span>
          </Badge>
          <Badge tone="glass" className="gap-1 px-2.5 py-1 tabular-nums">
            <Compass className="size-3 text-sky-400" />
            <span>
              {messages.mapShell.radiusLabel}:{" "}
              {formatRadiusKm(radiusKm, unitSystem)}
            </span>
          </Badge>
          <Badge tone="excellent" className="px-2.5 py-1 tabular-nums">
            {format(messages.mapShell.climbsPlotted, { count: matchedCount })}
          </Badge>
        </div>
      </motion.div>

      <div className="pointer-events-none absolute right-3 bottom-1.5 rounded-lg bg-background/45 px-2.5 py-0.5 text-[10px] leading-none text-muted-foreground backdrop-blur-sm">
        {messages.mapShell.attribution}
      </div>
    </div>
  );
}
