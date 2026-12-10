import { describe, expect, it } from "vitest";
import {
  createDefaultRiderProfile,
  reconcileProfilesOnSignIn,
  type ProfileRepository,
  type RiderProfile,
} from "@/lib/profile";

function createInMemoryRepo(initial: RiderProfile | null): ProfileRepository {
  let current = initial;
  return {
    async load() {
      return current;
    },
    async save(profile: RiderProfile) {
      current = profile;
    },
    async clear() {
      current = null;
    },
  };
}

describe("reconcileProfilesOnSignIn", () => {
  it("auto-imports local profile into Supabase when cloud is empty", async () => {
    const localProfile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 70,
      ftpW: 280,
    };
    const localRepo = createInMemoryRepo(localProfile);
    const cloudRepo = createInMemoryRepo(null);

    const result = await reconcileProfilesOnSignIn({
      localRepo,
      cloudRepo,
      defaultUnitSystem: "metric",
    });

    expect(result.outcome).toBe("imported_local");
    expect(result.activeProfile).toEqual(localProfile);
    expect(result.conflictLocalSnapshot).toBeNull();
    expect(await cloudRepo.load()).toEqual(localProfile);
  });

  it("hydrates local storage from cloud when local is empty or blank", async () => {
    const cloudProfile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 66,
      heightCm: 174,
      bikeWeightKg: 7.8,
      ftpW: 255,
    };
    const localRepo = createInMemoryRepo(createDefaultRiderProfile("metric"));
    const cloudRepo = createInMemoryRepo(cloudProfile);

    const result = await reconcileProfilesOnSignIn({
      localRepo,
      cloudRepo,
      defaultUnitSystem: "metric",
    });

    expect(result.outcome).toBe("hydrated_cloud");
    expect(result.activeProfile).toEqual(cloudProfile);
    expect(result.conflictLocalSnapshot).toBeNull();
    expect(await localRepo.load()).toEqual(cloudProfile);
  });

  it("returns in_sync when local and cloud match semantically", async () => {
    const localProfile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 72,
      updatedAt: "2026-05-01T08:00:00.000Z",
    };
    const cloudProfile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 72,
      updatedAt: "2026-05-01T09:00:00.000Z",
    };
    const localRepo = createInMemoryRepo(localProfile);
    const cloudRepo = createInMemoryRepo(cloudProfile);

    const result = await reconcileProfilesOnSignIn({
      localRepo,
      cloudRepo,
      defaultUnitSystem: "metric",
    });

    expect(result.outcome).toBe("in_sync");
    expect(result.conflictLocalSnapshot).toBeNull();
  });

  it("prefers cloud on conflict and exposes local snapshot for 'Keep local edits?' toast", async () => {
    const localProfile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 74,
      ftpW: 290,
    };
    const cloudProfile = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 70,
      ftpW: 265,
    };
    const localRepo = createInMemoryRepo(localProfile);
    const cloudRepo = createInMemoryRepo(cloudProfile);

    const result = await reconcileProfilesOnSignIn({
      localRepo,
      cloudRepo,
      defaultUnitSystem: "metric",
    });

    expect(result.outcome).toBe("conflict_cloud_won");
    expect(result.activeProfile).toEqual(cloudProfile);
    expect(result.conflictLocalSnapshot).toEqual(localProfile);
    expect(await localRepo.load()).toEqual(cloudProfile);
  });

  it("returns default profile when both local and cloud are empty", async () => {
    const localRepo = createInMemoryRepo(null);
    const cloudRepo = createInMemoryRepo(null);

    const result = await reconcileProfilesOnSignIn({
      localRepo,
      cloudRepo,
      defaultUnitSystem: "imperial",
    });

    expect(result.outcome).toBe("empty");
    expect(result.activeProfile.unitSystem).toBe("imperial");
    expect(result.conflictLocalSnapshot).toBeNull();
  });
});
