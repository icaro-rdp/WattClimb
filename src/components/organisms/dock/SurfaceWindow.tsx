"use client";

import { TogglePill } from "@/components/atoms";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n";
import {
  SURFACE_PREFERENCE_VALUES,
  useRiderProfile,
  type SurfaceFilter,
} from "@/lib/profile";

export function SurfaceWindow() {
  const { messages } = useI18n();
  const { profile, updateProfile } = useRiderProfile();

  return (
    <div className="space-y-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-medium text-foreground/90">
          {messages.profile.defaultSurfaceLabel}
        </div>
        <TogglePill<SurfaceFilter>
          size="sm"
          ariaLabel={messages.profile.defaultSurfaceLabel}
          value={profile.defaultSurface}
          onValueChange={(defaultSurface) => updateProfile({ defaultSurface })}
          options={SURFACE_PREFERENCE_VALUES.map((surface) => ({
            value: surface,
            label: messages.surfaces[surface],
          }))}
        />
      </div>

      <div className="flex items-start justify-between gap-3 rounded-lg border border-border/70 bg-secondary/35 p-3">
        <div className="space-y-1">
          <div className="font-medium text-foreground">
            {messages.profile.includeUnverifiedLabel}
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {messages.profile.includeUnverifiedHint}
          </p>
        </div>
        <Switch
          aria-label={messages.profile.includeUnverifiedLabel}
          checked={profile.includeUnverifiedSurface}
          onCheckedChange={(checked) =>
            updateProfile({ includeUnverifiedSurface: checked })
          }
        />
      </div>
    </div>
  );
}
