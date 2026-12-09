import { afterEach, describe, expect, it, vi } from "vitest";
import { createPersistentStore } from "@/lib/storage/persistent-store";

describe("createPersistentStore", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retains in-memory updates and notifies subscribers when localStorage throws", () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
      setItem: () => {
        throw new Error("QuotaExceededError: storage blocked");
      },
    };

    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();

    vi.stubGlobal("window", {
      localStorage: throwingStorage,
      addEventListener,
      removeEventListener,
    });

    const store = createPersistentStore<"dark" | "light">({
      storageKey: "wattclimb:theme",
      parse: (raw) => (raw === "dark" || raw === "light" ? raw : null),
      getFallback: () => "dark",
      getServerSnapshot: () => "dark",
    });

    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    expect(store.getSnapshot()).toBe("dark");
    store.set("light");
    expect(store.getSnapshot()).toBe("light");
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(removeEventListener).toHaveBeenCalledTimes(1);
  });
});
