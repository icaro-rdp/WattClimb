"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { SAMPLE_LOCATIONS, type SampleLocation } from "./sample-locations";

export interface CoverageBannerProps {
  visible: boolean;
  onQuickJump: (location: SampleLocation) => void;
}

export function CoverageBanner({ visible, onQuickJump }: CoverageBannerProps) {
  const { messages } = useI18n();
  const quickJumpLocations = SAMPLE_LOCATIONS.filter(
    (loc) => loc.inEuropeQuickJump
  );

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="coverage-banner"
          role="status"
          initial={{ opacity: 0, y: -14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className="glass-popover pointer-events-auto flex max-w-3xl flex-wrap items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Globe2 className="size-4 shrink-0 text-amber-400" />
            <span>{messages.coverage.outsideEurope}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground">
              {messages.coverage.quickJumpLabel}
            </span>
            {quickJumpLocations.map((loc) => (
              <Button
                key={loc.id}
                type="button"
                variant="glass"
                size="sm"
                onClick={() => onQuickJump(loc)}
                className="h-6 rounded-full px-2.5 text-[11px]"
              >
                {messages.sidebar.sampleLocations[loc.id]}
              </Button>
            ))}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
