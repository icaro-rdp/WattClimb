"use client";

import Link from "next/link";
import { ArrowLeft, Globe, Moon, ShieldCheck, Sun } from "lucide-react";
import { BrandIcon, IconButton } from "@/components/atoms";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme/ThemeProvider";

export function PrivacyPolicyView() {
  const { locale, toggleLocale, messages } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const sections = messages.authPages.privacySections;

  return (
    <div className="map-grid-surface min-h-screen w-full px-6 py-10">
      <div className="glass-popover mx-auto w-full max-w-2xl rounded-3xl p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <BrandIcon size={28} className="size-8 rounded-xl p-1" />
            <span className="text-base font-semibold tracking-tight text-foreground">
              {messages.app.name}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={toggleLocale}
              aria-label={messages.settings.languageLabel}
              className="h-8 gap-1 rounded-full px-2.5 text-[11px] font-semibold"
            >
              <Globe className="size-3" />
              {locale.toUpperCase()}
            </Button>
            <IconButton
              size="sm"
              onClick={toggleTheme}
              aria-label={messages.settings.themeLabel}
            >
              {theme === "dark" ? (
                <Sun className="size-3.5" />
              ) : (
                <Moon className="size-3.5" />
              )}
            </IconButton>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 rounded-full text-xs"
            >
              <Link href="/">
                <ArrowLeft className="size-3.5" />
                <span>{messages.authPages.backToWorkspace}</span>
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-primary/35 bg-primary/15 text-primary">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {messages.authPages.privacyTitle}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {messages.authPages.privacySubtitle}
            </p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-foreground/90">
          {messages.authPages.privacyLead}
        </p>

        <div className="mt-6 space-y-5 text-xs leading-relaxed">
          <section className="glass-subtle rounded-lg p-4">
            <h2 className="text-sm font-semibold text-foreground">
              {sections.dataTitle}
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-muted-foreground">
              {sections.dataItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="glass-subtle rounded-lg p-4">
            <h2 className="text-sm font-semibold text-foreground">
              {sections.storageTitle}
            </h2>
            <p className="mt-1.5 text-muted-foreground">
              {sections.storageBody}
            </p>
          </section>

          <section className="glass-subtle rounded-lg p-4">
            <h2 className="text-sm font-semibold text-foreground">
              {sections.rightsTitle}
            </h2>
            <p className="mt-1.5 text-muted-foreground">
              {sections.rightsBody}
            </p>
          </section>

          <section className="glass-subtle rounded-lg p-4">
            <h2 className="text-sm font-semibold text-foreground">
              {sections.hostingTitle}
            </h2>
            <p className="mt-1.5 text-muted-foreground">
              {sections.hostingBody}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
