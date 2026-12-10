import type { UnitSystem } from "@/lib/units";
import type { ProfileRepository } from "./repository";
import {
  areProfilesSemanticallyEqual,
  createDefaultRiderProfile,
  hasAnyProfileData,
  type RiderProfile,
} from "./schema";

export type SignInSyncOutcome =
  | "imported_local"
  | "hydrated_cloud"
  | "in_sync"
  | "conflict_cloud_won"
  | "empty";

export interface ReconcileProfilesResult {
  outcome: SignInSyncOutcome;
  activeProfile: RiderProfile;
  conflictLocalSnapshot: RiderProfile | null;
}

export interface ReconcileProfilesParams {
  localRepo: ProfileRepository;
  cloudRepo: ProfileRepository;
  defaultUnitSystem: UnitSystem;
}

/**
 * Reconciles guest localStorage Rider Profile and cloud Supabase Rider Profile on sign-in:
 * - Cloud empty + local has data -> auto-import local into Supabase.
 * - Cloud exists + local empty/default -> hydrate from Supabase.
 * - Both exist + match -> in sync.
 * - Both exist + differ -> cloud wins + non-blocking "Keep local edits?" snapshot.
 */
export async function reconcileProfilesOnSignIn({
  localRepo,
  cloudRepo,
  defaultUnitSystem,
}: ReconcileProfilesParams): Promise<ReconcileProfilesResult> {
  const [localProfile, cloudProfile] = await Promise.all([
    localRepo.load(),
    cloudRepo.load(),
  ]);

  const localHasMeaningfulData =
    localProfile !== null && hasAnyProfileData(localProfile);

  if (!cloudProfile) {
    if (localProfile && localHasMeaningfulData) {
      await cloudRepo.save(localProfile);
      return {
        outcome: "imported_local",
        activeProfile: localProfile,
        conflictLocalSnapshot: null,
      };
    }

    const blank =
      localProfile ?? createDefaultRiderProfile(defaultUnitSystem);
    return {
      outcome: "empty",
      activeProfile: blank,
      conflictLocalSnapshot: null,
    };
  }

  if (!localProfile || !localHasMeaningfulData) {
    await localRepo.save(cloudProfile);
    return {
      outcome: "hydrated_cloud",
      activeProfile: cloudProfile,
      conflictLocalSnapshot: null,
    };
  }

  if (areProfilesSemanticallyEqual(localProfile, cloudProfile)) {
    return {
      outcome: "in_sync",
      activeProfile: cloudProfile,
      conflictLocalSnapshot: null,
    };
  }

  await localRepo.save(cloudProfile);
  return {
    outcome: "conflict_cloud_won",
    activeProfile: cloudProfile,
    conflictLocalSnapshot: localProfile,
  };
}
