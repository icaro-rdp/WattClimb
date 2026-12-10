"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { validateNumericInput } from "./unit-number-validation";

export interface UnitNumberFieldProps {
  id?: string;
  label?: string;
  value: number | null;
  onCommit: (next: number | null) => void;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  unit?: string;
  placeholder?: string;
  allowClear?: boolean;
  required?: boolean;
  className?: string;
  rightBadge?: React.ReactNode;
  headerAction?: React.ReactNode;
}

interface DraftState {
  text: string;
  baseValue: number | null;
  baseUnit?: string;
}

function formatDisplay(value: number | null, decimals: number): string {
  if (value === null || !Number.isFinite(value)) {
    return "";
  }
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return decimals === 0 ? String(Math.round(rounded)) : String(rounded);
}

export function UnitNumberField({
  id,
  label,
  value,
  onCommit,
  min,
  max,
  decimals = 0,
  unit,
  placeholder,
  allowClear = true,
  required = false,
  className,
  rightBadge,
  headerAction,
}: UnitNumberFieldProps) {
  const { messages, format } = useI18n();
  const [focused, setFocused] = React.useState(false);
  const [draft, setDraft] = React.useState<DraftState | null>(null);

  const isDraftActive =
    draft !== null &&
    (focused || (draft.baseValue === value && draft.baseUnit === unit));

  const displayed = isDraftActive ? draft.text : formatDisplay(value, decimals);

  const validation = isDraftActive
    ? validateNumericInput(draft.text, {
        min,
        max,
        decimals,
        allowClear,
        focused,
      })
    : null;

  const errorReason =
    validation && validation.status === "error" ? validation.reason : null;

  const isRequiredEmpty =
    required &&
    errorReason === null &&
    (isDraftActive
      ? validation?.status === "empty"
      : value === null);

  const errorMessage =
    errorReason === "invalid_number"
      ? messages.profile.invalidNumberHint
      : errorReason === "out_of_range" || errorReason === "required"
        ? format(messages.profile.outOfRangeHint, {
            min: formatDisplay(min, decimals),
            max: formatDisplay(max, decimals),
            unit: unit ?? "",
          }).trim()
        : null;

  return (
    <div className={cn("space-y-1", className)}>
      {label ? (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="flex items-center gap-1.5 text-[11px] font-medium text-foreground/90"
          >
            <span>{label}</span>
            {isRequiredEmpty ? (
              <span
                aria-hidden="true"
                className="inline-block size-1.5 rounded-full bg-amber-500/85 dark:bg-amber-400/85"
              />
            ) : null}
            {headerAction}
          </label>
          {rightBadge}
        </div>
      ) : null}

      <div className="relative flex items-center">
        <Input
          id={id}
          type="text"
          inputMode={decimals === 0 && min >= 0 ? "numeric" : "decimal"}
          autoComplete="off"
          value={displayed}
          placeholder={placeholder}
          aria-required={required || undefined}
          aria-invalid={errorMessage ? true : undefined}
          onFocus={() => {
            setFocused(true);
            setDraft((prev) => {
              if (
                prev &&
                prev.baseValue === value &&
                prev.baseUnit === unit
              ) {
                return prev;
              }
              return {
                text: formatDisplay(value, decimals),
                baseValue: value,
                baseUnit: unit,
              };
            });
          }}
          onBlur={() => {
            setFocused(false);
            if (!draft) return;
            const check = validateNumericInput(draft.text, {
              min,
              max,
              decimals,
              allowClear,
              focused: false,
            });
            if (check.status === "valid" || check.status === "empty") {
              setDraft(null);
            }
          }}
          onChange={(event) => {
            const raw = event.target.value;
            const check = validateNumericInput(raw, {
              min,
              max,
              decimals,
              allowClear,
              focused: true,
            });
            setDraft({
              text: raw,
              baseValue: value,
              baseUnit: unit,
            });
            if (check.status === "empty") {
              onCommit(null);
            } else if (check.status === "valid") {
              onCommit(check.value);
            }
          }}
          className={cn(
            "h-8 text-xs tabular-nums",
            unit ? "pr-11" : undefined,
            errorMessage
              ? "border-destructive/80 bg-destructive/[0.04] focus-visible:ring-destructive/40"
              : isRequiredEmpty
                ? "border-amber-500/50 bg-amber-500/[0.04] dark:border-amber-400/45 dark:bg-amber-400/[0.05]"
                : undefined
          )}
        />
        {unit ? (
          <span className="pointer-events-none absolute right-2.5 text-[11px] font-medium text-muted-foreground">
            {unit}
          </span>
        ) : null}
      </div>

      {errorMessage ? (
        <p role="alert" className="text-[10px] text-destructive">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
