import { describe, expect, it } from "vitest";
import {
  detectBrowserLocale,
  enMessages,
  formatTemplate,
  itMessages,
} from "@/lib/i18n";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe("IT / EN i18n", () => {
  it("detects Italian for it* locales (hyphen or underscore) and falls back to English otherwise", () => {
    expect(detectBrowserLocale("it")).toBe("it");
    expect(detectBrowserLocale("it-IT")).toBe("it");
    expect(detectBrowserLocale("it_IT")).toBe("it");
    expect(detectBrowserLocale(["IT-CH", "en-US"])).toBe("it");
    expect(detectBrowserLocale(["IT_ch", "en_US"])).toBe("it");
    expect(detectBrowserLocale(["en-US", "it-IT"])).toBe("en");
    expect(detectBrowserLocale(["en_US", "it_IT"])).toBe("en");
    expect(detectBrowserLocale(["fr-FR", "de-DE"])).toBe("en");
    expect(detectBrowserLocale([])).toBe("en");
    expect(detectBrowserLocale(null)).toBe("en");
  });

  it("maintains full key parity and non-empty strings between EN and IT", () => {
    const enKeys = collectLeafKeys(
      enMessages as unknown as Record<string, unknown>
    );
    const itKeys = collectLeafKeys(
      itMessages as unknown as Record<string, unknown>
    );
    expect(itKeys).toEqual(enKeys);

    expect(
      formatTemplate(enMessages.sidebar.resultsCount, {
        count: 11,
        radius: "25 km",
      })
    ).toBe("11 Climbs within 25 km");
    expect(
      formatTemplate(itMessages.sidebar.resultsCount, {
        count: 11,
        radius: "25 km",
      })
    ).toBe("11 Climb entro 25 km");
  });
});
