import { describe, expect, it } from "vitest";
import {
  createDefaultRiderProfile,
  LocalProfileRepository,
  RIDER_PROFILE_STORAGE_KEY,
} from "@/lib/profile";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

describe("LocalProfileRepository", () => {
  it("persists, loads, and clears valid RiderProfile JSON", async () => {
    const storage = createMemoryStorage();
    const repo = new LocalProfileRepository({ storage });

    expect(await repo.load()).toBeNull();

    const profile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 71.5,
      ftpW: 275,
    };
    await repo.save(profile);
    expect(repo.storageMode).toBe("localStorage");
    expect(storage.getItem(RIDER_PROFILE_STORAGE_KEY)).toBeTruthy();

    const loaded = await repo.load();
    expect(loaded).toEqual(profile);

    await repo.clear();
    expect(storage.getItem(RIDER_PROFILE_STORAGE_KEY)).toBeNull();
    expect(await repo.load()).toBeNull();
  });

  it("recovers safely from corrupt JSON or invalid schema payloads", async () => {
    const storage = createMemoryStorage();
    const repo = new LocalProfileRepository({ storage });

    storage.setItem(RIDER_PROFILE_STORAGE_KEY, "{not valid json");
    expect(await repo.load()).toBeNull();
    expect(storage.getItem(RIDER_PROFILE_STORAGE_KEY)).toBeNull();

    storage.setItem(
      RIDER_PROFILE_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, weightKg: 9999 })
    );
    expect(await repo.load()).toBeNull();
    expect(storage.getItem(RIDER_PROFILE_STORAGE_KEY)).toBeNull();
  });

  it("falls back to in-memory storage when localStorage throws", async () => {
    const throwingStorage = {
      getItem() {
        throw new Error("SecurityError: storage blocked");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
      removeItem() {
        throw new Error("SecurityError");
      },
    };

    const repo = new LocalProfileRepository({ storage: throwingStorage });
    const profile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 65,
    };

    await repo.save(profile);
    expect(repo.storageMode).toBe("memory");
    expect(await repo.load()).toEqual(profile);

    await repo.clear();
    expect(await repo.load()).toBeNull();
  });
});
