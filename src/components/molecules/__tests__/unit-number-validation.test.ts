import { describe, expect, it } from "vitest";
import { validateNumericInput } from "../unit-number-validation";

describe("validateNumericInput", () => {
  it("handles empty strings according to allowClear", () => {
    expect(
      validateNumericInput("   ", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: false,
      })
    ).toEqual({ status: "empty" });

    expect(
      validateNumericInput("", {
        min: 22,
        max: 60,
        decimals: 0,
        allowClear: false,
        focused: false,
      })
    ).toEqual({ status: "error", reason: "required" });
  });

  it("accepts dots and EU commas for decimals and rejects decimals for integer fields", () => {
    expect(
      validateNumericInput("70.5", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: false,
      })
    ).toEqual({ status: "valid", value: 70.5 });

    expect(
      validateNumericInput("70,5", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: false,
      })
    ).toEqual({ status: "valid", value: 70.5 });

    expect(
      validateNumericInput("260.5", {
        min: 50,
        max: 600,
        decimals: 0,
        allowClear: true,
        focused: false,
      })
    ).toEqual({ status: "error", reason: "invalid_number" });
  });

  it("rejects non-numeric text, scientific notation, and out-of-range values", () => {
    expect(
      validateNumericInput("abc", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: true,
      })
    ).toEqual({ status: "error", reason: "invalid_number" });

    expect(
      validateNumericInput("1e2", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: false,
      })
    ).toEqual({ status: "error", reason: "invalid_number" });

    expect(
      validateNumericInput("999", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: false,
      })
    ).toEqual({ status: "error", reason: "out_of_range" });
  });

  it("permits incomplete typing only while focused", () => {
    expect(
      validateNumericInput("70.", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: true,
      })
    ).toEqual({ status: "incomplete" });

    expect(
      validateNumericInput("70.", {
        min: 30,
        max: 200,
        decimals: 1,
        allowClear: true,
        focused: false,
      })
    ).toEqual({ status: "error", reason: "invalid_number" });

    expect(
      validateNumericInput("-", {
        min: -15,
        max: 50,
        decimals: 0,
        allowClear: false,
        focused: true,
      })
    ).toEqual({ status: "incomplete" });
  });
});
