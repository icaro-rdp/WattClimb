"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { IconButton } from "@/components/atoms";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface DockPopoverWindowProps {
  id: string;
  open: boolean;
  activeKey?: string | null;
  title: string;
  subtitle?: string;
  pending?: boolean;
  onClose: () => void;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
  className?: string;
}

export function DockPopoverWindow({
  id,
  open,
  activeKey,
  title,
  subtitle,
  pending = false,
  onClose,
  containerRef,
  children,
  className,
}: DockPopoverWindowProps) {
  const { messages } = useI18n();

  React.useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (containerRef?.current && containerRef.current.contains(target)) {
        return;
      }
      onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open, onClose, containerRef]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.section
          key="dock-popover-window"
          id={id}
          role="dialog"
          aria-label={title}
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 440, damping: 30 }}
          className={cn(
            "glass-popover pointer-events-auto max-h-[75vh] w-[384px] overflow-y-auto rounded-[28px] p-4 text-sm text-popover-foreground",
            pending &&
              "border-amber-500/45 ring-1 ring-amber-500/40 dark:border-amber-400/40 dark:ring-amber-400/40",
            className
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeKey ?? title}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
            >
              <div className="flex items-center justify-between gap-3 border-b border-border/80 pb-3">
                <div>
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    {title}
                  </h2>
                  {subtitle ? (
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {subtitle}
                    </p>
                  ) : null}
                </div>
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={messages.a11y.closeWindowLabel}
                  onClick={onClose}
                  className="shrink-0"
                >
                  <X className="size-3.5" />
                </IconButton>
              </div>

              <div className="pt-3">{children}</div>
            </motion.div>
          </AnimatePresence>

          <p className="mt-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
            {messages.dock.closeHint}
          </p>
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}
