"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  createPersistentStore,
  subscribeMounted,
} from "@/lib/storage/persistent-store";
import {
  detectDefaultUnitSystem,
  UNITS_STORAGE_KEY,
  type UnitSystem,
} from "./units";

interface UnitsContextValue {
  unitSystem: UnitSystem;
  setUnitSystem: (unitSystem: UnitSystem) => void;
  toggleUnitSystem: () => void;
  mounted: boolean;
}

const UnitsContext = createContext<UnitsContextValue | null>(null);

const unitsStore = createPersistentStore<UnitSystem>({
  storageKey: UNITS_STORAGE_KEY,
  parse: (raw) => (raw === "metric" || raw === "imperial" ? raw : null),
  getFallback: () => {
    if (typeof navigator === "undefined") return "metric";
    return detectDefaultUnitSystem(
      navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
    );
  },
  getServerSnapshot: () => "metric",
});

export function UnitsProvider({ children }: { children: React.ReactNode }) {
  const unitSystem = useSyncExternalStore<UnitSystem>(
    unitsStore.subscribe,
    unitsStore.getSnapshot,
    unitsStore.getServerSnapshot
  );
  const mounted = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false
  );

  const setUnitSystem = useCallback((next: UnitSystem) => {
    unitsStore.set(next);
  }, []);

  const toggleUnitSystem = useCallback(() => {
    const current = unitsStore.getSnapshot();
    setUnitSystem(current === "metric" ? "imperial" : "metric");
  }, [setUnitSystem]);

  const value = useMemo<UnitsContextValue>(
    () => ({
      unitSystem,
      setUnitSystem,
      toggleUnitSystem,
      mounted,
    }),
    [unitSystem, setUnitSystem, toggleUnitSystem, mounted]
  );

  return (
    <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>
  );
}

export function useUnits(): UnitsContextValue {
  const ctx = useContext(UnitsContext);
  if (!ctx) {
    throw new Error("useUnits must be used within a UnitsProvider");
  }
  return ctx;
}
