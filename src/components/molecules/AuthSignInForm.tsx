"use client";

import * as React from "react";
import { Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { getCanonicalSiteUrl } from "@/lib/supabase/config";

export interface AuthSignInFormProps {
  nextPath?: string;
  compact?: boolean;
}

export function AuthSignInForm({
  nextPath = "/",
  compact = false,
}: AuthSignInFormProps) {
  const { messages, format } = useI18n();
  const [email, setEmail] = React.useState("");
  const [pendingAction, setPendingAction] = React.useState<
    "google" | "magic_link" | null
  >(null);
  const [sentEmail, setSentEmail] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const supabase = getBrowserSupabaseClient();

  const buildCallbackUrl = (): string => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : getCanonicalSiteUrl();
    const callback = new URL("/auth/callback", origin);
    if (nextPath && /^\/(?!\/)/.test(nextPath)) {
      callback.searchParams.set("next", nextPath);
    }
    return callback.toString();
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) return;
    setPendingAction("google");
    setErrorMessage(null);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: buildCallbackUrl(),
      },
    });

    if (error) {
      setErrorMessage(error.message);
      setPendingAction(null);
    }
  };

  const handleMagicLinkSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!supabase) return;

    const trimmed = email.trim();
    if (!trimmed) return;

    setPendingAction("magic_link");
    setErrorMessage(null);
    setSentEmail(null);

    const { error } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: {
        emailRedirectTo: buildCallbackUrl(),
      },
    });

    if (error) {
      setErrorMessage(error.message);
      setPendingAction(null);
      return;
    }

    setSentEmail(trimmed);
    setPendingAction(null);
  };

  if (!supabase) {
    return (
      <div className="rounded-lg border border-border/80 bg-secondary/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
        {messages.account.supabaseUnconfiguredNotice}
      </div>
    );
  }

  return (
    <div className={compact ? "space-y-2.5" : "space-y-3.5"}>
      <Button
        type="button"
        variant="glass"
        size={compact ? "sm" : "default"}
        disabled={pendingAction !== null}
        onClick={handleGoogleSignIn}
        className="w-full justify-center gap-2 rounded-lg font-medium"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.93-1.78 3.04-4.4 3.04-7.5 0-.72-.06-1.42-.18-2.09H12z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.7 0 4.96-.9 6.62-2.44l-3.3-2.56c-.91.61-2.08.98-3.32.98-2.55 0-4.72-1.72-5.49-4.04H3.1v2.63A9.99 9.99 0 0 0 12 22z"
          />
          <path
            fill="#4A90E2"
            d="M6.51 13.94A6 6 0 0 1 6.2 12c0-.67.11-1.32.31-1.94V7.43H3.1A10 10 0 0 0 2 12c0 1.61.39 3.14 1.1 4.57l3.41-2.63z"
          />
          <path
            fill="#FBBC05"
            d="M12 6.02c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 3.02 14.7 2 12 2a9.99 9.99 0 0 0-8.9 5.43l3.41 2.63C7.28 7.74 9.45 6.02 12 6.02z"
          />
        </svg>
        <span>{messages.account.signInWithGoogle}</span>
      </Button>

      <form onSubmit={handleMagicLinkSubmit} className="space-y-2">
        <label className="block text-[11px] font-medium text-muted-foreground">
          {messages.account.magicLinkEmailLabel}
        </label>
        <div className="flex gap-2">
          <Input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={messages.account.magicLinkEmailPlaceholder}
            className="h-8 text-xs"
            disabled={pendingAction !== null}
          />
          <Button
            type="submit"
            size="sm"
            disabled={pendingAction !== null || !email.trim()}
            className="h-8 shrink-0 gap-1.5 rounded-lg px-3 text-xs"
          >
            <Mail className="size-3.5" />
            <span>{messages.account.sendMagicLink}</span>
          </Button>
        </div>
      </form>

      {sentEmail ? (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/12 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          <Sparkles className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {format(messages.account.magicLinkSent, { email: sentEmail })}
          </span>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {errorMessage}
        </div>
      ) : null}
    </div>
  );
}
