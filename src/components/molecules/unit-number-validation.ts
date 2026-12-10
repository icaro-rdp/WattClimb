export type NumericValidationResult =
  | { status: "empty" }
  | { status: "valid"; value: number }
  | { status: "incomplete" }
  | { status: "error"; reason: "required" | "invalid_number" | "out_of_range" };

export interface NumericValidationOptions {
  min: number;
  max: number;
  decimals: number;
  allowClear: boolean;
  focused: boolean;
}

const INTEGER_PATTERN = /^[+-]?\d+$/;
const DECIMAL_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

/**
 * Validates raw text entered into a numeric unit field:
 * - Accepts both "." and "," decimal separators.
 * - Rejects scientific notation (e.g. "1e5"), letters, and extra punctuation.
 * - Allows intermediate typing ("-", "70.", "70,") only while focused.
 */
export function validateNumericInput(
  raw: string,
  options: NumericValidationOptions
): NumericValidationResult {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return options.allowClear
      ? { status: "empty" }
      : { status: "error", reason: "required" };
  }

  const normalized = trimmed.replaceAll(",", ".");

  if (options.focused) {
    if (normalized === "-" && options.min < 0) {
      return { status: "incomplete" };
    }
    if (
      options.decimals > 0 &&
      (normalized === "." ||
        normalized === "-." ||
        /^[+-]?\d+\.$/.test(normalized))
    ) {
      return { status: "incomplete" };
    }
  }

  const pattern = options.decimals === 0 ? INTEGER_PATTERN : DECIMAL_PATTERN;
  if (!pattern.test(normalized) || normalized.endsWith(".")) {
    return { status: "error", reason: "invalid_number" };
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { status: "error", reason: "invalid_number" };
  }

  if (parsed < 0 && options.min >= 0) {
    return { status: "error", reason: "out_of_range" };
  }

  if (parsed < options.min || parsed > options.max) {
    return { status: "error", reason: "out_of_range" };
  }

  return { status: "valid", value: parsed };
}
