export type Locale = "it" | "en";

export const LOCALE_STORAGE_KEY = "wattclimb:locale";
export const SUPPORTED_LOCALES: readonly Locale[] = ["en", "it"] as const;

export function detectBrowserLocale(
  languages?: readonly string[] | string | null
): Locale {
  if (!languages) {
    return "en";
  }

  const list = typeof languages === "string" ? [languages] : languages;
  for (const raw of list) {
    const normalized = raw.trim().replaceAll("_", "-").toLowerCase();
    if (!normalized) continue;
    if (normalized === "it" || normalized.startsWith("it-")) {
      return "it";
    }
    if (normalized === "en" || normalized.startsWith("en-")) {
      return "en";
    }
  }

  return "en";
}

export function formatTemplate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    return value === undefined ? `{${key}}` : String(value);
  });
}
