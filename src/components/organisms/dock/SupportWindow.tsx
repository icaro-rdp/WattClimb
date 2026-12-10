"use client";

import Link from "next/link";
import { Coffee, ExternalLink, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function SupportWindow() {
  const { messages } = useI18n();

  return (
    <div className="space-y-3 text-xs">
      <Button
        asChild
        size="sm"
        className="w-full justify-center gap-2 rounded-full"
      >
        <a
          href="https://buymeacoffee.com/igher"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Coffee className="size-3.5" />
          <span>{messages.dock.windows.supportCta}</span>
          <ExternalLink className="size-3 opacity-75" />
        </a>
      </Button>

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
