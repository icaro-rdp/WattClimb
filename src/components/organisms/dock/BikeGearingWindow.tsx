"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { TogglePill } from "@/components/atoms";
import { UnitNumberField } from "@/components/molecules";
import { useI18n } from "@/lib/i18n";
import {
  BIKE_TYPE_CONFIG,
  BIKE_TYPE_VALUES,
  findTireEntry,
  getTiresForWheel,
  RIDER_PROFILE_BOUNDS,
  useRiderProfile,
  WHEEL_DIAMETER_LABELS,
  type BikeType,
  type WheelDiameter,
} from "@/lib/profile";
import { kgToLb, lbToKg, useUnits } from "@/lib/units";
import { cn } from "@/lib/utils";

export function BikeGearingWindow() {
  const { messages } = useI18n();
  const { unitSystem } = useUnits();
  const { profile, updateProfile } = useRiderProfile();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [advancedOpen, setAdvancedOpen] = React.useState(false);
  const [lastWheelDiameter, setLastWheelDiameter] =
    React.useState<WheelDiameter | null>(null);

  const isImperial = unitSystem === "imperial";
  const bikeType = profile.gearing.bikeType;
  const config = BIKE_TYPE_CONFIG[bikeType];

  const weightMin = isImperial
    ? Math.ceil(kgToLb(RIDER_PROFILE_BOUNDS.bikeWeightKg.min))
    : RIDER_PROFILE_BOUNDS.bikeWeightKg.min;
  const weightMax = isImperial
    ? Math.floor(kgToLb(RIDER_PROFILE_BOUNDS.bikeWeightKg.max))
    : RIDER_PROFILE_BOUNDS.bikeWeightKg.max;

  const displayBikeWeight =
    profile.bikeWeightKg === null
      ? null
      : isImperial
        ? kgToLb(profile.bikeWeightKg)
        : profile.bikeWeightKg;

  const handleBikeWeightCommit = (val: number | null) => {
    if (val === null) {
      updateProfile({ bikeWeightKg: null });
      return;
    }
    const kg = isImperial ? lbToKg(val) : val;
    const clamped = Math.min(
      RIDER_PROFILE_BOUNDS.bikeWeightKg.max,
      Math.max(
        RIDER_PROFILE_BOUNDS.bikeWeightKg.min,
        Math.round(kg * 10) / 10
      )
    );
    updateProfile({ bikeWeightKg: clamped });
  };

  const handleBikeTypeChange = (nextBikeType: BikeType) => {
    const nextDefaults = BIKE_TYPE_CONFIG[nextBikeType].defaults;
    const defaultEntry = findTireEntry(nextDefaults.tireSize);
    setLastWheelDiameter(defaultEntry?.wheelDiameter ?? null);
    updateProfile((prev) => ({
      ...prev,
      gearing: {
        bikeType: nextBikeType,
        ...nextDefaults,
        customChainring: false,
        customCog: false,
      },
    }));
  };

  const activeTireEntry = findTireEntry(profile.gearing.tireSize);
  const activeWheelDiameter: WheelDiameter =
    activeTireEntry &&
    config.wheelDiameters.includes(activeTireEntry.wheelDiameter)
      ? activeTireEntry.wheelDiameter
      : lastWheelDiameter && config.wheelDiameters.includes(lastWheelDiameter)
        ? lastWheelDiameter
        : config.wheelDiameters[0]!;

  const tireOptionsForWheel = getTiresForWheel(activeWheelDiameter, bikeType);

  const handleWheelDiameterSelect = (diameter: WheelDiameter) => {
    const candidates = getTiresForWheel(diameter, bikeType);
    const first = candidates[0];
    if (!first) return;
    setLastWheelDiameter(diameter);
    updateProfile((prev) => ({
      ...prev,
      gearing: {
        ...prev.gearing,
        tireSize: first.id,
        wheelCircumferenceM: first.circumferenceM,
      },
    }));
  };

  const circumferenceMm = Math.round(
    profile.gearing.wheelCircumferenceM * 1000
  );

  const activeFrontPreset = !profile.gearing.customChainring
    ? config.frontPresets.find(
        (preset) => preset.teeth === profile.gearing.lowestChainringT
      )
    : undefined;
  const activeRearPreset = !profile.gearing.customCog
    ? config.rearPresets.find(
        (preset) => preset.teeth === profile.gearing.largestCogT
      )
    : undefined;

  const frontDisplay = activeFrontPreset
    ? activeFrontPreset.label
    : `${profile.gearing.lowestChainringT}T`;
  const rearDisplay = activeRearPreset
    ? activeRearPreset.label
    : `${profile.gearing.largestCogT}T`;
  const wheelLabel =
    profile.gearing.tireSize === "custom"
      ? messages.profile.summaryWheelLabel
      : messages.profile.summaryTireLabel;
  const wheelDisplay =
    profile.gearing.tireSize === "custom"
      ? `${circumferenceMm} mm`
      : (activeTireEntry?.label ?? profile.gearing.tireSize);

  return (
    <div className="space-y-3.5 text-xs">
      {/* Bike + gear weight */}
      <UnitNumberField
        id="bike-weight-input"
        label={messages.profile.bikeWeightLabel}
        value={displayBikeWeight}
        onCommit={handleBikeWeightCommit}
        min={weightMin}
        max={weightMax}
        step={0.2}
        decimals={1}
        unit={isImperial ? "lb" : "kg"}
        required
      />

      {/* Bike type selector */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-medium text-foreground/90">
          {messages.profile.bikeTypeLabel}
        </div>
        <TogglePill<BikeType>
          size="sm"
          ariaLabel={messages.profile.bikeTypeLabel}
          value={bikeType}
          onValueChange={handleBikeTypeChange}
          options={BIKE_TYPE_VALUES.map((type) => ({
            value: type,
            label: messages.profile.bikeTypes[type],
          }))}
        />
      </div>

      {/* Unified clickable summary header + expandable selection menu */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-foreground/90">
          {messages.profile.gearingAndTiresLabel}
        </div>

        <div className="rounded-lg border border-border/70 bg-secondary/30">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
              <span>
                <span className="text-muted-foreground">
                  {messages.profile.summaryFrontLabel}{" "}
                </span>
                <span className="font-semibold text-foreground">
                  {frontDisplay}
                </span>
              </span>
              <span aria-hidden="true" className="text-muted-foreground/60">
                ·
              </span>
              <span>
                <span className="text-muted-foreground">
                  {messages.profile.summaryRearLabel}{" "}
                </span>
                <span className="font-semibold text-foreground">
                  {rearDisplay}
                </span>
              </span>
              <span aria-hidden="true" className="text-muted-foreground/60">
                ·
              </span>
              <span>
                <span className="text-muted-foreground">{wheelLabel} </span>
                <span className="font-semibold text-foreground">
                  {wheelDisplay}
                </span>
              </span>
            </div>
            <ChevronDown
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground transition-transform",
                menuOpen && "rotate-180"
              )}
            />
          </button>

        {menuOpen ? (
          <div className="space-y-3 border-t border-border/60 px-3 py-3">
            {/* Drivetrain choices */}
            <div className="space-y-2.5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-foreground/90">
                  {messages.profile.frontChainringLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {config.frontPresets.map((preset) => {
                    const selected =
                      !profile.gearing.customChainring &&
                      profile.gearing.lowestChainringT === preset.teeth;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateProfile((prev) => ({
                            ...prev,
                            gearing: {
                              ...prev.gearing,
                              lowestChainringT: preset.teeth,
                              customChainring: false,
                            },
                          }))
                        }
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                          selected
                            ? "border-primary/60 bg-primary text-primary-foreground"
                            : "border-border/80 bg-secondary/60 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-foreground/90">
                  {messages.profile.rearCassetteLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {config.rearPresets.map((preset) => {
                    const selected =
                      !profile.gearing.customCog &&
                      profile.gearing.largestCogT === preset.teeth;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateProfile((prev) => ({
                            ...prev,
                            gearing: {
                              ...prev.gearing,
                              largestCogT: preset.teeth,
                              customCog: false,
                            },
                          }))
                        }
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                          selected
                            ? "border-primary/60 bg-primary text-primary-foreground"
                            : "border-border/80 bg-secondary/60 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Wheel diameter & tire width choices */}
            <div className="space-y-2.5 border-t border-border/50 pt-2.5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-foreground/90">
                  {messages.profile.wheelSizeLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {config.wheelDiameters.map((diameter) => {
                    const selected =
                      profile.gearing.tireSize !== "custom" &&
                      activeWheelDiameter === diameter;
                    return (
                      <button
                        key={diameter}
                        type="button"
                        onClick={() => handleWheelDiameterSelect(diameter)}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                          selected
                            ? "border-primary/60 bg-primary text-primary-foreground"
                            : "border-border/80 bg-secondary/60 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {WHEEL_DIAMETER_LABELS[diameter]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-foreground/90">
                  {messages.profile.tireSizeLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tireOptionsForWheel.map((entry) => {
                    const selected = profile.gearing.tireSize === entry.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setLastWheelDiameter(entry.wheelDiameter);
                          updateProfile((prev) => ({
                            ...prev,
                            gearing: {
                              ...prev.gearing,
                              tireSize: entry.id,
                              wheelCircumferenceM: entry.circumferenceM,
                            },
                          }));
                        }}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                          selected
                            ? "border-primary/60 bg-primary text-primary-foreground"
                            : "border-border/80 bg-secondary/60 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {entry.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Nested advanced custom numeric overrides */}
            <div className="border-t border-border/50 pt-2">
              <button
                type="button"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                aria-expanded={advancedOpen}
                className="flex w-full items-center justify-between py-1 text-[11px] font-medium text-foreground/90 hover:text-foreground"
              >
                <span>{messages.profile.advancedCustomToggle}</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 text-muted-foreground transition-transform",
                    advancedOpen && "rotate-180"
                  )}
                />
              </button>

              {advancedOpen ? (
                <div className="mt-2 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <UnitNumberField
                      id="gearing-chainring-custom"
                      label={messages.profile.frontChainringLabel}
                      value={profile.gearing.lowestChainringT}
                      onCommit={(val) => {
                        if (val === null) return;
                        updateProfile((prev) => ({
                          ...prev,
                          gearing: {
                            ...prev.gearing,
                            lowestChainringT: Math.round(val),
                            customChainring: true,
                          },
                        }));
                      }}
                      min={RIDER_PROFILE_BOUNDS.lowestChainringT.min}
                      max={RIDER_PROFILE_BOUNDS.lowestChainringT.max}
                      step={1}
                      decimals={0}
                      unit="T"
                      allowClear={false}
                    />

                    <UnitNumberField
                      id="gearing-cog-custom"
                      label={messages.profile.rearCassetteLabel}
                      value={profile.gearing.largestCogT}
                      onCommit={(val) => {
                        if (val === null) return;
                        updateProfile((prev) => ({
                          ...prev,
                          gearing: {
                            ...prev.gearing,
                            largestCogT: Math.round(val),
                            customCog: true,
                          },
                        }));
                      }}
                      min={RIDER_PROFILE_BOUNDS.largestCogT.min}
                      max={RIDER_PROFILE_BOUNDS.largestCogT.max}
                      step={1}
                      decimals={0}
                      unit="T"
                      allowClear={false}
                    />
                  </div>

                  <UnitNumberField
                    id="gearing-circumference-input"
                    label={messages.profile.wheelCircumferenceLabel}
                    value={circumferenceMm}
                    onCommit={(val) => {
                      if (val === null) return;
                      if (activeTireEntry) {
                        setLastWheelDiameter(activeTireEntry.wheelDiameter);
                      }
                      updateProfile((prev) => ({
                        ...prev,
                        gearing: {
                          ...prev.gearing,
                          tireSize: "custom",
                          wheelCircumferenceM: Math.round(val) / 1000,
                        },
                      }));
                    }}
                    min={Math.round(
                      RIDER_PROFILE_BOUNDS.wheelCircumferenceM.min * 1000
                    )}
                    max={Math.round(
                      RIDER_PROFILE_BOUNDS.wheelCircumferenceM.max * 1000
                    )}
                    step={1}
                    decimals={0}
                    unit="mm"
                    allowClear={false}
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        </div>
      </div>
    </div>
  );
}
