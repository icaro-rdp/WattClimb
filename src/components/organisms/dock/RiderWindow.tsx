"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { InfoTooltip, Slider, TogglePill } from "@/components/atoms";
import { UnitNumberField } from "@/components/molecules";
import { useI18n } from "@/lib/i18n";
import { computeCdA, type ClimbingPosture } from "@/lib/physics";
import {
  POSTURE_VALUES,
  RIDER_PROFILE_BOUNDS,
  useRiderProfile,
} from "@/lib/profile";
import {
  cmToFtIn,
  ftInToCm,
  kgToLb,
  lbToKg,
  useUnits,
} from "@/lib/units";
import { cn } from "@/lib/utils";

export function RiderWindow() {
  const { messages, format } = useI18n();
  const { unitSystem } = useUnits();
  const { profile, updateProfile } = useRiderProfile();
  const [advancedOpen, setAdvancedOpen] = React.useState(false);

  const isImperial = unitSystem === "imperial";

  const weightMin = isImperial
    ? Math.ceil(kgToLb(RIDER_PROFILE_BOUNDS.weightKg.min))
    : RIDER_PROFILE_BOUNDS.weightKg.min;
  const weightMax = isImperial
    ? Math.floor(kgToLb(RIDER_PROFILE_BOUNDS.weightKg.max))
    : RIDER_PROFILE_BOUNDS.weightKg.max;

  const displayWeight =
    profile.weightKg === null
      ? null
      : isImperial
        ? kgToLb(profile.weightKg)
        : profile.weightKg;

  const handleWeightCommit = (val: number | null) => {
    if (val === null) {
      updateProfile({ weightKg: null });
      return;
    }
    const kg = isImperial ? lbToKg(val) : val;
    const clamped = Math.min(
      RIDER_PROFILE_BOUNDS.weightKg.max,
      Math.max(RIDER_PROFILE_BOUNDS.weightKg.min, Math.round(kg * 10) / 10)
    );
    updateProfile({ weightKg: clamped });
  };

  const heightFtIn =
    profile.heightCm !== null ? cmToFtIn(profile.heightCm) : null;

  const handleHeightFtInCommit = (
    nextFeet: number | null,
    nextInches: number | null
  ) => {
    if (nextFeet === null && nextInches === null) {
      updateProfile({ heightCm: null });
      return;
    }
    const feet = nextFeet ?? heightFtIn?.feet ?? 5;
    const inches = nextInches ?? heightFtIn?.inches ?? 9;
    const cm = Math.round(ftInToCm(feet, inches));
    const clamped = Math.min(
      RIDER_PROFILE_BOUNDS.heightCm.max,
      Math.max(RIDER_PROFILE_BOUNDS.heightCm.min, cm)
    );
    updateProfile({ heightCm: clamped });
  };

  const previewWeight = profile.weightKg ?? 72;
  const previewHeight = profile.heightCm ?? 175;
  const estimatedCda = computeCdA(
    previewWeight,
    previewHeight,
    profile.posture
  );

  return (
    <div className="space-y-3.5 text-xs">
      <div className="grid grid-cols-2 gap-2.5">
        <UnitNumberField
          id="rider-weight-input"
          label={messages.profile.weightLabel}
          value={displayWeight}
          onCommit={handleWeightCommit}
          min={weightMin}
          max={weightMax}
          step={0.5}
          decimals={1}
          unit={isImperial ? "lb" : "kg"}
          required
        />

        <UnitNumberField
          id="rider-ftp-input"
          label={messages.profile.ftpLabel}
          value={profile.ftpW}
          onCommit={(val) =>
            updateProfile({
              ftpW: val === null ? null : Math.round(val),
            })
          }
          min={RIDER_PROFILE_BOUNDS.ftpW.min}
          max={RIDER_PROFILE_BOUNDS.ftpW.max}
          step={5}
          decimals={0}
          unit="W"
          required
        />
      </div>

      {!isImperial ? (
        <UnitNumberField
          id="rider-height-cm-input"
          label={messages.profile.heightLabel}
          value={profile.heightCm}
          onCommit={(val) =>
            updateProfile({
              heightCm: val === null ? null : Math.round(val),
            })
          }
          min={RIDER_PROFILE_BOUNDS.heightCm.min}
          max={RIDER_PROFILE_BOUNDS.heightCm.max}
          step={1}
          decimals={0}
          unit="cm"
          required
        />
      ) : (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground/90">
            <span>{messages.profile.heightLabel}</span>
            {profile.heightCm === null ? (
              <span
                aria-hidden="true"
                className="inline-block size-1.5 rounded-full bg-amber-500/85 dark:bg-amber-400/85"
              />
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <UnitNumberField
              id="rider-height-ft-input"
              value={heightFtIn?.feet ?? null}
              onCommit={(feet) =>
                handleHeightFtInCommit(feet, heightFtIn?.inches ?? 0)
              }
              min={3}
              max={7}
              step={1}
              decimals={0}
              unit={messages.profile.heightFeetLabel}
              required
            />
            <UnitNumberField
              id="rider-height-in-input"
              value={heightFtIn?.inches ?? null}
              onCommit={(inches) =>
                handleHeightFtInCommit(heightFtIn?.feet ?? 5, inches)
              }
              min={0}
              max={11}
              step={1}
              decimals={0}
              unit={messages.profile.heightInchesLabel}
              required
            />
          </div>
        </div>
      )}

      <div className="space-y-2 rounded-lg border border-border/70 bg-secondary/35 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <span>{messages.profile.minCadenceLabel}</span>
            <InfoTooltip
              content={messages.tooltips.minCadence}
              label={messages.tooltips.infoAriaLabel}
            />
          </div>
          <span className="font-semibold tabular-nums text-primary">
            {profile.minCadenceRpm} RPM
          </span>
        </div>
        <Slider
          aria-label={messages.profile.minCadenceLabel}
          min={RIDER_PROFILE_BOUNDS.minCadenceRpm.min}
          max={RIDER_PROFILE_BOUNDS.minCadenceRpm.max}
          step={1}
          value={[profile.minCadenceRpm]}
          onValueChange={(values) => {
            const next = values[0];
            if (typeof next === "number") {
              updateProfile({ minCadenceRpm: next });
            }
          }}
        />
      </div>

      {/* Collapsible Advanced Aerodynamics */}
      <div className="rounded-lg border border-border/70 bg-secondary/25">
        <button
          type="button"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-medium text-foreground/90 hover:text-foreground"
        >
          <span>{messages.profile.advancedPhysicsToggle}</span>
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground transition-transform",
              advancedOpen && "rotate-180"
            )}
          />
        </button>

        {advancedOpen ? (
          <div className="space-y-2 border-t border-border/60 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-medium text-foreground/90">
                {messages.profile.postureLabel}
              </div>
              <TogglePill<ClimbingPosture>
                size="sm"
                ariaLabel={messages.profile.postureLabel}
                value={profile.posture}
                onValueChange={(posture) => updateProfile({ posture })}
                options={POSTURE_VALUES.map((p) => ({
                  value: p,
                  label:
                    p === "tops"
                      ? "Tops"
                      : p === "hoods"
                        ? "Hoods"
                        : "Drops",
                }))}
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
              <span>{messages.profile.postures[profile.posture]}</span>
              <span className="tabular-nums">
                {format(messages.profile.estimatedCdaLabel, {
                  cda: estimatedCda.toFixed(3),
                })}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
