"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { isRiderProfileComplete, useRiderProfile } from "@/lib/profile";
import { formatWeightKg, useUnits } from "@/lib/units";

export interface EffortPreviewToastProps {
  visible: boolean;
  targetPowerW: number | null;
  onDismiss: () => void;
}

export function EffortPreviewToast({
  visible,
  targetPowerW,
  onDismiss,
}: EffortPreviewToastProps) {
  const { messages, format } = useI18n();
  const { unitSystem } = useUnits();
  const { profile } = useRiderProfile();

  const completeProfile = isRiderProfileComplete(profile) ? profile : null;
  const shouldShow = Boolean(visible && completeProfile && targetPowerW);

  React.useEffect(() => {
    if (!shouldShow) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 10_000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [shouldShow, targetPowerW, onDismiss]);
  const riderStrip = completeProfile
    ? format(messages.sidebar.riderSummaryStrip, {
        weight: formatWeightKg(completeProfile.weightKg, unitSystem),
        ftp: completeProfile.ftpW,
        wkg: (completeProfile.ftpW / completeProfile.weightKg).toFixed(2),
        gear: `${completeProfile.gearing.lowestChainringT}/${completeProfile.gearing.largestCogT}`,
        cadence: completeProfile.minCadenceRpm,
      })
    : null;

  return (
    <AnimatePresence>
      {shouldShow && completeProfile && targetPowerW ? (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.97 }}
          transition={{ duration: 0.16 }}
          className="glass-popover pointer-events-auto fixed top-4 right-4 z-40 flex max-w-[360px] items-start gap-2.5 rounded-xl border-primary/35 px-3.5 py-2.5 text-xs shadow-lg"
        >
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="font-medium text-foreground">
              {format(messages.modes.effortPreviewBanner, {
                power: targetPowerW,
                duration: 20,
                cadence: completeProfile.minCadenceRpm,
              })}
            </div>
            {riderStrip ? (
              <div className="tabular-nums text-[11px] text-muted-foreground">
                {riderStrip}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={messages.a11y.closeWindowLabel}
            className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
