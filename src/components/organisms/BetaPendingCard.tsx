"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Globe,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import { BrandIcon, IconButton } from "@/components/atoms";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useRiderProfile } from "@/lib/profile";
import { useTheme } from "@/lib/theme/ThemeProvider";

export interface BetaPendingCardProps {
  email?: string | null;
}

export function BetaPendingCard({ email }: BetaPendingCardProps) {
  const router = useRouter();
  const { locale, toggleLocale, messages, format } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { user, signOut, deleteAccount } = useRiderProfile();
  const [checking, setChecking] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const displayEmail = email ?? user?.email ?? "—";

  const handleRefresh = () => {
    setChecking(true);
    router.push("/");
    router.refresh();
    window.setTimeout(() => setChecking(false), 800);
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount();
      router.push("/login");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      setDeleting(false);
    }
  };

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

        <div className="mt-6 flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Clock className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              {messages.authPages.pendingTitle}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {messages.authPages.pendingSubtitle}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-border/80 bg-secondary/45 px-3.5 py-2.5 text-xs text-foreground">
          {format(messages.authPages.pendingSignedInAs, {
            email: displayEmail,
          })}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {messages.authPages.pendingBody}
        </p>

        {error ? (
          <div className="mt-3 rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleRefresh}
            disabled={checking}
            className="flex-1 gap-1.5 rounded-lg"
          >
            <RefreshCw className={checking ? "size-3.5 animate-spin" : "size-3.5"} />
            <span>{messages.authPages.checkAccessAgain}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            className="gap-1.5 rounded-lg"
          >
            <LogOut className="size-3.5" />
            <span>{messages.account.signOut}</span>
          </Button>
        </div>

        <div className="mt-4 border-t border-border/70 pt-4">
          {!confirmDelete ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <Link
                href="/privacy"
                className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground hover:underline"
              >
                <ShieldCheck className="size-3.5" />
                <span>{messages.settings.privacyLink}</span>
              </Link>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 text-destructive hover:underline"
              >
                <Trash2 className="size-3.5" />
                <span>{messages.account.deleteAccount}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-lg border border-destructive/35 bg-destructive/10 p-3 text-xs">
              <p className="text-foreground">
                {messages.account.deleteConfirmPrompt}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="h-7 rounded-lg text-xs"
                >
                  {deleting
                    ? messages.account.deleting
                    : messages.account.deleteConfirmAction}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="h-7 rounded-lg text-xs"
                >
                  {messages.account.deleteCancel}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
