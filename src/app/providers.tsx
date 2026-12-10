"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import { ProfileProvider } from "@/lib/profile";
import type { AccessMode } from "@/lib/supabase/config";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { UnitsProvider } from "@/lib/units";

export function AppProviders({
  accessMode = "public",
  children,
}: {
  accessMode?: AccessMode;
  children: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <I18nProvider>
          <UnitsProvider>
            <ProfileProvider accessMode={accessMode}>
              <TooltipProvider>{children}</TooltipProvider>
            </ProfileProvider>
          </UnitsProvider>
        </I18nProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
