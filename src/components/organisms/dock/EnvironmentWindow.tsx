"use client";

import { Slider, TogglePill } from "@/components/atoms";
import { UnitNumberField } from "@/components/molecules";
import { useI18n } from "@/lib/i18n";
import { computeAirDensity } from "@/lib/physics";
import { RIDER_PROFILE_BOUNDS, useRiderProfile } from "@/lib/profile";
import { cToF, fToC, useUnits } from "@/lib/units";

type TempMode = "isa" | "manual";

export function EnvironmentWindow() {
  const { messages, format } = useI18n();
  const { unitSystem } = useUnits();
  const { profile, updateProfile } = useRiderProfile();

  const isImperial = unitSystem === "imperial";
  const tempMode: TempMode = profile.ambientTempC === null ? "isa" : "manual";

  const minDisplay = isImperial
    ? Math.round(cToF(RIDER_PROFILE_BOUNDS.ambientTempC.min))
    : RIDER_PROFILE_BOUNDS.ambientTempC.min;
  const maxDisplay = isImperial
    ? Math.round(cToF(RIDER_PROFILE_BOUNDS.ambientTempC.max))
    : RIDER_PROFILE_BOUNDS.ambientTempC.max;

  const currentDisplay =
    profile.ambientTempC === null
      ? null
      : isImperial
        ? Math.round(cToF(profile.ambientTempC))
        : profile.ambientTempC;

  const handleTempCommit = (val: number | null) => {
    if (val === null) {
      updateProfile({ ambientTempC: null });
      return;
    }
    const c = isImperial ? fToC(val) : val;
    const clamped = Math.min(
      RIDER_PROFILE_BOUNDS.ambientTempC.max,
      Math.max(RIDER_PROFILE_BOUNDS.ambientTempC.min, Math.round(c * 10) / 10)
    );
    updateProfile({ ambientTempC: clamped });
  };

  const rhoSea = computeAirDensity(0, profile.ambientTempC);
  const rho1500 = computeAirDensity(1500, profile.ambientTempC);

  return (
    <div className="space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-3">
        <div className="font-medium text-foreground">
          {messages.profile.tempModeLabel}
        </div>
        <TogglePill<TempMode>
          size="sm"
          ariaLabel={messages.profile.tempModeLabel}
          value={tempMode}
          onValueChange={(nextMode) => {
            if (nextMode === "isa") {
              updateProfile({ ambientTempC: null });
            } else if (profile.ambientTempC === null) {
              updateProfile({ ambientTempC: 20 });
            }
          }}
          options={[
            { value: "isa", label: messages.profile.tempModeIsa },
            { value: "manual", label: messages.profile.tempModeManual },
          ]}
        />
      </div>

      {tempMode === "manual" ? (
        <div className="space-y-2.5 rounded-lg border border-border/70 bg-secondary/35 p-3">
          <UnitNumberField
            id="env-ambient-temp-input"
            label={messages.profile.ambientTempLabel}
            value={currentDisplay}
            onCommit={handleTempCommit}
            min={minDisplay}
            max={maxDisplay}
            step={1}
            decimals={0}
            unit={isImperial ? "°F" : "°C"}
            allowClear={false}
          />
          <Slider
            aria-label={messages.profile.ambientTempLabel}
            min={minDisplay}
            max={maxDisplay}
            step={1}
            value={[currentDisplay ?? (isImperial ? 68 : 20)]}
            onValueChange={(values) => {
              const next = values[0];
              if (typeof next === "number") {
                handleTempCommit(next);
              }
            }}
          />
        </div>
      ) : (
        <p className="rounded-lg border border-border/70 bg-secondary/30 px-3 py-2 text-[11px] text-muted-foreground">
          {messages.profile.isaFormulaHint}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/70 bg-background/40 px-3 py-2 text-[11px] tabular-nums text-muted-foreground">
        <span>
          {format(messages.profile.airDensitySeaLevel, {
            rho: rhoSea.toFixed(3),
          })}
        </span>
        <span>
          {format(messages.profile.airDensityAltitude, {
            rho: rho1500.toFixed(3),
          })}
        </span>
      </div>
    </div>
  );
}
