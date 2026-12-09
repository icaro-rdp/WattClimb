"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  createPersistentStore,
  subscribeMounted,
} from "@/lib/storage/persistent-store";
import {
  detectBrowserLocale,
  formatTemplate,
  LOCALE_STORAGE_KEY,
  type Locale,
} from "./detect";
import { enMessages } from "./messages/en";
import { itMessages } from "./messages/it";
import type { Messages } from "./types";

const MESSAGES_BY_LOCALE: Record<Locale, Messages> = {
  en: enMessages,
  it: itMessages,
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  messages: Messages;
  format: (template: string, params?: Record<string, string | number>) => string;
  mounted: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const localeStore = createPersistentStore<Locale>({
  storageKey: LOCALE_STORAGE_KEY,
  parse: (raw) => (raw === "it" || raw === "en" ? raw : null),
  getFallback: () => {
    if (typeof navigator === "undefined") return "en";
    return detectBrowserLocale(
      navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
    );
  },
  getServerSnapshot: () => "en",
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore<Locale>(
    localeStore.subscribe,
    localeStore.getSnapshot,
    localeStore.getServerSnapshot
  );
  const mounted = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    localeStore.set(next);
  }, []);

  const toggleLocale = useCallback(() => {
    const current = localeStore.getSnapshot();
    setLocale(current === "it" ? "en" : "it");
  }, [setLocale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      messages: MESSAGES_BY_LOCALE[locale],
      format: formatTemplate,
      mounted,
    }),
    [locale, setLocale, toggleLocale, mounted]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return ctx;
}
