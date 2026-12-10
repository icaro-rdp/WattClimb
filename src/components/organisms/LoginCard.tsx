"use client";

import Link from "next/link";
import { ArrowLeft, Globe, Moon, ShieldCheck, Sun } from "lucide-react";
import { BrandIcon, IconButton } from "@/components/atoms";
import { AuthSignInForm } from "@/components/molecules/AuthSignInForm";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import type { AccessMode } from "@/lib/supabase/config";
import { useTheme } from "@/lib/theme/ThemeProvider";

export interface LoginCardProps {
  accessMode: AccessMode;
  nextPath?: string;
  errorCode?: string | null;
}

export function LoginCard({
  accessMode,
  nextPath = "/",
  errorCode,
}: LoginCardProps) {
  const { locale, toggleLocale, messages } = useI18n();
  const { theme, toggleTheme } = useTheme();

  const resolvedError =
    errorCode === "auth_not_configured"
      ? messages.authPages.authErrorNotConfigured
      : errorCode === "auth_callback_failed"
        ? messages.authPages.authErrorCallback
        : errorCode
          ? messages.authPages.authErrorDefault
          : null;

  return (
    <div className="map-grid-surface relative flex min-h-screen w-full items-center justify-center p-6">
      <div className="glass-popover w-full max-w-md rounded-3xl p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandIcon size={28} className="size-8 rounded-xl p-1" />
            <span className="text-base font-semibold tracking-tight text-foreground">
              {messages.app.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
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
          </div>
        </div>

        <div className="mt-6">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            {messages.authPages.loginTitle}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {messages.authPages.loginSubtitle}
          </p>
        </div>

        {accessMode === "friends_only" ? (
          <div className="mt-4 rounded-lg border border-amber-500/35 bg-amber-500/12 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
            {messages.authPages.friendsOnlyNotice}
          </div>
        ) : null}

        {resolvedError ? (
          <div className="mt-4 rounded-lg border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
            {resolvedError}
          </div>
        ) : null}

        <div className="mt-5">
          <AuthSignInForm nextPath={nextPath} />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs">
          {accessMode === "public" ? (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
            >
              <ArrowLeft className="size-3.5" />
              <span>{messages.authPages.continueAsGuest}</span>
            </Link>
          ) : (
            <span className="text-muted-foreground">eu-central-1</span>
          )}

          <Link
            href="/privacy"
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground hover:underline"
          >
            <ShieldCheck className="size-3.5" />
            <span>{messages.settings.privacyLink}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
