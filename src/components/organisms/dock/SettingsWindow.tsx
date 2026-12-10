"use client";

import Link from "next/link";
import { Moon, ShieldCheck, Sun } from "lucide-react";
import { TogglePill } from "@/components/atoms";
import { useI18n, type Locale } from "@/lib/i18n";
import { useRiderProfile } from "@/lib/profile";
import { useTheme, type Theme } from "@/lib/theme/ThemeProvider";
import { type UnitSystem } from "@/lib/units";

export function SettingsWindow() {
  const { locale, setLocale, messages } = useI18n();
  const { theme, setTheme } = useTheme();
  const { profile, setUnitSystem } = useRiderProfile();

  return (
    <div className="space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-3">
        <div className="font-medium text-foreground">
          {messages.settings.languageLabel}
        </div>
        <TogglePill<Locale>
          size="sm"
          ariaLabel={messages.settings.languageLabel}
          value={locale}
          onValueChange={setLocale}
          options={[
            { value: "en", label: "EN" },
            { value: "it", label: "IT" },
          ]}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="font-medium text-foreground">
          {messages.settings.themeLabel}
        </div>
        <TogglePill<Theme>
          size="sm"
          ariaLabel={messages.settings.themeLabel}
          value={theme}
          onValueChange={setTheme}
          options={[
            {
              value: "dark",
              label: (
                <span className="inline-flex items-center gap-1">
                  <Moon className="size-3" />
                  {messages.settings.dark}
                </span>
              ),
            },
            {
              value: "light",
              label: (
                <span className="inline-flex items-center gap-1">
                  <Sun className="size-3" />
                  {messages.settings.light}
                </span>
              ),
            },
          ]}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="font-medium text-foreground">
          {messages.settings.unitsLabel}
        </div>
        <TogglePill<UnitSystem>
          size="sm"
          ariaLabel={messages.settings.unitsLabel}
          value={profile.unitSystem}
          onValueChange={setUnitSystem}
          options={[
            { value: "metric", label: messages.settings.metric },
            { value: "imperial", label: messages.settings.imperial },
          ]}
        />
      </div>

      <div className="border-t border-border/60 pt-2.5">
        <Link
          href="/privacy"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          <ShieldCheck className="size-3.5" />
          <span>{messages.settings.privacyLink}</span>
        </Link>
      </div>
    </div>
  );
}
