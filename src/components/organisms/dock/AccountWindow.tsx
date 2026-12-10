"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Cloud,
  Download,
  HardDrive,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/atoms";
import { AuthSignInForm } from "@/components/molecules";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { downloadProfileJson, useRiderProfile } from "@/lib/profile";

export function AccountWindow() {
  const router = useRouter();
  const { messages, format } = useI18n();
  const {
    profile,
    storageMode,
    authStatus,
    user,
    accessMode,
    supabaseConfigured,
    syncStatus,
    syncError,
    resetProfile,
    signOut,
    deleteAccount,
  } = useRiderProfile();

  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const isAuthenticated = authStatus === "authenticated" && user !== null;

  const syncTone =
    syncStatus === "synced"
      ? "excellent"
      : syncStatus === "error"
        ? "marginal"
        : syncStatus === "syncing"
          ? "good"
          : "glass";

  const handleExport = () => {
    downloadProfileJson(profile);
  };

  const handleSignOut = async () => {
    setActionError(null);
    await signOut();
    if (accessMode === "friends_only") {
      router.push("/login");
    }
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setActionError(null);
    try {
      await deleteAccount();
      setConfirmDelete(false);
      if (accessMode === "friends_only") {
        router.push("/login");
      }
      router.refresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : String(err));
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* Status banner */}
      <div className="rounded-lg border border-border/70 bg-secondary/35 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            {isAuthenticated ? (
              <Cloud className="size-3.5 text-primary" />
            ) : (
              <HardDrive className="size-3.5 text-muted-foreground" />
            )}
            <span className="truncate">
              {isAuthenticated
                ? format(messages.account.signedInAs, {
                    email: user.email ?? user.id,
                  })
                : messages.account.guestStatus}
            </span>
          </div>
          <Badge tone={syncTone} className="shrink-0">
            {messages.account.syncStatuses[syncStatus]}
          </Badge>
        </div>

        {!isAuthenticated ? (
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            {messages.account.guestDescription}
          </p>
        ) : null}

        {storageMode === "memory" ? (
          <p className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-300">
            {messages.account.memoryFallbackNotice}
          </p>
        ) : null}

        {syncError ? (
          <p className="mt-1.5 text-[11px] text-destructive">{syncError}</p>
        ) : null}
      </div>

      {/* Sign in form when guest */}
      {!isAuthenticated ? (
        <div className="space-y-2">
          <AuthSignInForm compact />
          {supabaseConfigured ? (
            <Link
              href="/login"
              className="inline-block text-[11px] text-muted-foreground hover:text-foreground hover:underline"
            >
              {messages.account.openFullLogin}
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Actions: JSON Export + Reset / Sign out */}
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          variant="glass"
          size="sm"
          onClick={handleExport}
          className="w-full justify-start gap-2 rounded-lg text-xs"
        >
          <Download className="size-3.5" />
          <span>{messages.account.exportJson}</span>
        </Button>

        {isAuthenticated ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            className="w-full justify-start gap-2 rounded-lg text-xs"
          >
            <LogOut className="size-3.5" />
            <span>{messages.account.signOut}</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void resetProfile()}
            className="w-full justify-start gap-2 rounded-lg text-xs"
          >
            <RotateCcw className="size-3.5" />
            <span>{messages.account.resetLocalProfile}</span>
          </Button>
        )}
      </div>

      {/* GDPR Account Deletion (for authenticated users) */}
      {isAuthenticated ? (
        <div className="border-t border-border/60 pt-2.5">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-destructive hover:underline"
            >
              <Trash2 className="size-3.5" />
              <span>{messages.account.deleteAccount}</span>
            </button>
          ) : (
            <div className="space-y-2 rounded-lg border border-destructive/35 bg-destructive/10 p-2.5">
              <p className="text-[11px] leading-relaxed text-foreground">
                {messages.account.deleteConfirmPrompt}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={deleting}
                  onClick={handleDeleteAccount}
                  className="h-7 rounded-lg text-[11px]"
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
                  className="h-7 rounded-lg text-[11px]"
                >
                  {messages.account.deleteCancel}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
          {actionError}
        </div>
      ) : null}

      <div className="border-t border-border/60 pt-2">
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
