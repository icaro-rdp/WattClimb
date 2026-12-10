"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudDownload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useRiderProfile } from "@/lib/profile";

export function SyncConflictToast() {
  const { messages } = useI18n();
  const { conflictLocalSnapshot, keepLocalEdits, dismissConflict } =
    useRiderProfile();
  const [applying, setApplying] = React.useState(false);

  const handleKeepLocal = async () => {
    setApplying(true);
    try {
      await keepLocalEdits();
    } finally {
      setApplying(false);
    }
  };

  return (
    <AnimatePresence>
      {conflictLocalSnapshot ? (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.96 }}
          transition={{ duration: 0.16 }}
          className="glass-popover pointer-events-auto flex max-w-[380px] items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs"
        >
          <CloudDownload className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="font-semibold text-foreground">
              {messages.account.conflictToastTitle}
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {messages.account.conflictToastBody}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                disabled={applying}
                onClick={() => void handleKeepLocal()}
                className="h-6 rounded-full px-2.5 text-[11px]"
              >
                {messages.account.keepLocalEdits}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={applying}
                onClick={dismissConflict}
                className="h-6 rounded-full px-2.5 text-[11px]"
              >
                {messages.account.dismissConflict}
              </Button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissConflict}
            aria-label={messages.a11y.closeWindowLabel}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
