"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { UnitsProvider } from "@/lib/units";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <I18nProvider>
          <UnitsProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </UnitsProvider>
        </I18nProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
