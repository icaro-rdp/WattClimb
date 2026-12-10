"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, type AccessMode } from "@/lib/supabase/config";
import {
  detectDefaultUnitSystem,
  useUnits,
  type UnitSystem,
} from "@/lib/units";
import {
  LocalProfileRepository,
  SupabaseProfileRepository,
  type ProfileStorageMode,
} from "./repository";
import {
  createDefaultRiderProfile,
  getMissingBiometrics,
  isBikeBiometricsComplete,
  isRiderBiometricsComplete,
  isRiderProfileComplete,
  parseRiderProfile,
  type BiometricFieldKey,
  type RiderProfile,
} from "./schema";
import { reconcileProfilesOnSignIn, type SignInSyncOutcome } from "./sync";

export type AuthStatus = "loading" | "guest" | "authenticated";
export type SyncStatus = "local_only" | "syncing" | "synced" | "error";

export interface AuthenticatedUserSummary {
  id: string;
  email: string | null;
}

export type ProfileUpdater =
  | Partial<RiderProfile>
  | ((prev: RiderProfile) => RiderProfile);

export interface ProfileContextValue {
  profile: RiderProfile;
  hydrated: boolean;
  isComplete: boolean;
  isRiderComplete: boolean;
  isBikeComplete: boolean;
  missingBiometrics: BiometricFieldKey[];
  storageMode: ProfileStorageMode;
  authStatus: AuthStatus;
  user: AuthenticatedUserSummary | null;
  accessMode: AccessMode;
  supabaseConfigured: boolean;
  syncStatus: SyncStatus;
  syncOutcome: SignInSyncOutcome | null;
  syncError: string | null;
  conflictLocalSnapshot: RiderProfile | null;
  updateProfile: (updater: ProfileUpdater) => void;
  setUnitSystem: (unitSystem: UnitSystem) => void;
  resetProfile: () => Promise<void>;
  keepLocalEdits: () => Promise<void>;
  dismissConflict: () => void;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

const CLOUD_SYNC_DEBOUNCE_MS = 350;

function detectClientUnitSystem(): UnitSystem {
  if (typeof navigator === "undefined") {
    return "metric";
  }
  return detectDefaultUnitSystem(
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
  );
}

export interface ProfileProviderProps {
  accessMode?: AccessMode;
  children: React.ReactNode;
}

export function ProfileProvider({
  accessMode = "public",
  children,
}: ProfileProviderProps) {
  const { unitSystem: activeUnits, setUnitSystem: setUnitsContext } =
    useUnits();
  const supabaseConfigured = isSupabaseConfigured();

  const [localRepo] = useState(() => new LocalProfileRepository());

  const cloudRepoRef = useRef<SupabaseProfileRepository | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeUnitsRef = useRef<UnitSystem>(activeUnits);
  useEffect(() => {
    activeUnitsRef.current = activeUnits;
  }, [activeUnits]);

  const [profile, setProfile] = useState<RiderProfile>(() =>
    createDefaultRiderProfile("metric")
  );
  const [hydrated, setHydrated] = useState(false);
  const [storageMode, setStorageMode] =
    useState<ProfileStorageMode>("localStorage");
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() =>
    supabaseConfigured ? "loading" : "guest"
  );
  const [user, setUser] = useState<AuthenticatedUserSummary | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local_only");
  const [syncOutcome, setSyncOutcome] = useState<SignInSyncOutcome | null>(
    null
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [conflictLocalSnapshot, setConflictLocalSnapshot] =
    useState<RiderProfile | null>(null);

  const scheduleCloudSave = useCallback((nextProfile: RiderProfile) => {
    const cloudRepo = cloudRepoRef.current;
    if (!cloudRepo) {
      return;
    }

    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }

    setSyncStatus("syncing");
    setSyncError(null);

    syncTimerRef.current = setTimeout(() => {
      cloudRepo
        .save(nextProfile)
        .then(() => {
          setSyncStatus("synced");
          setSyncError(null);
        })
        .catch((err: unknown) => {
          setSyncStatus("error");
          setSyncError(err instanceof Error ? err.message : String(err));
        });
    }, CLOUD_SYNC_DEBOUNCE_MS);
  }, []);

  const commitProfile = useCallback(
    (nextProfile: RiderProfile, options?: { skipCloud?: boolean }) => {
      void localRepo.save(nextProfile).then(() => {
        setStorageMode(localRepo.storageMode);
      });

      if (!options?.skipCloud && cloudRepoRef.current) {
        scheduleCloudSave(nextProfile);
      }
    },
    [localRepo, scheduleCloudSave]
  );

  useEffect(() => {
    let cancelled = false;
    const supabase = getBrowserSupabaseClient();

    const syncForUser = async (
      nextUser: AuthenticatedUserSummary | null
    ): Promise<void> => {
      const defaultUnit = activeUnitsRef.current || detectClientUnitSystem();

      if (!supabase || !nextUser) {
        cloudRepoRef.current = null;
        const localLoaded = await localRepo.load();
        if (cancelled) return;

        const resolved =
          localLoaded ?? createDefaultRiderProfile(defaultUnit);
        setProfile(resolved);
        setUnitsContext(resolved.unitSystem);
        setStorageMode(localRepo.storageMode);
        setUser(null);
        setAuthStatus("guest");
        setSyncStatus("local_only");
        setSyncOutcome(null);
        setSyncError(null);
        setConflictLocalSnapshot(null);
        setHydrated(true);
        return;
      }

      const cloudRepo = new SupabaseProfileRepository(supabase, nextUser.id);
      cloudRepoRef.current = cloudRepo;
      setUser(nextUser);
      setAuthStatus("authenticated");
      setSyncStatus("syncing");
      setSyncError(null);

      try {
        const reconciled = await reconcileProfilesOnSignIn({
          localRepo,
          cloudRepo,
          defaultUnitSystem: defaultUnit,
        });
        if (cancelled) return;

        setProfile(reconciled.activeProfile);
        setUnitsContext(reconciled.activeProfile.unitSystem);
        setStorageMode(localRepo.storageMode);
        setSyncStatus("synced");
        setSyncOutcome(reconciled.outcome);
        setConflictLocalSnapshot(reconciled.conflictLocalSnapshot);
        setHydrated(true);
      } catch (err: unknown) {
        if (cancelled) return;
        const localFallback =
          (await localRepo.load()) ?? createDefaultRiderProfile(defaultUnit);
        if (cancelled) return;

        setProfile(localFallback);
        setUnitsContext(localFallback.unitSystem);
        setStorageMode(localRepo.storageMode);
        setSyncStatus("error");
        setSyncError(err instanceof Error ? err.message : String(err));
        setHydrated(true);
      }
    };

    const initialize = async () => {
      if (!supabase) {
        await syncForUser(null);
        return;
      }

      const { data, error } = await supabase.auth.getUser();
      if (cancelled) return;

      if (error || !data.user) {
        await syncForUser(null);
        return;
      }

      await syncForUser({
        id: data.user.id,
        email: data.user.email ?? null,
      });
    };

    void initialize();

    if (!supabase) {
      return () => {
        cancelled = true;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === "SIGNED_OUT") {
        void localRepo.clear().then(() => syncForUser(null));
        return;
      }
      if (!session?.user) {
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        void syncForUser({
          id: session.user.id,
          email: session.user.email ?? null,
        });
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
    };
  }, [localRepo, setUnitsContext]);

  const updateProfile = useCallback(
    (updater: ProfileUpdater) => {
      setProfile((prev) => {
        const candidate =
          typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
        const parsed = parseRiderProfile(candidate);
        if (!parsed) {
          return prev;
        }
        const withTimestamp: RiderProfile = {
          ...parsed,
          updatedAt: new Date().toISOString(),
        };
        if (withTimestamp.unitSystem !== prev.unitSystem) {
          setUnitsContext(withTimestamp.unitSystem);
        }
        commitProfile(withTimestamp);
        return withTimestamp;
      });
    },
    [commitProfile, setUnitsContext]
  );

  const setUnitSystem = useCallback(
    (nextUnits: UnitSystem) => {
      setUnitsContext(nextUnits);
      setProfile((prev) => {
        if (prev.unitSystem === nextUnits) {
          return prev;
        }
        const next: RiderProfile = {
          ...prev,
          unitSystem: nextUnits,
          updatedAt: new Date().toISOString(),
        };
        commitProfile(next);
        return next;
      });
    },
    [commitProfile, setUnitsContext]
  );

  const resetProfile = useCallback(async () => {
    const defaultUnit = activeUnitsRef.current || detectClientUnitSystem();
    const blank = createDefaultRiderProfile(defaultUnit);
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }

    setProfile(blank);
    setConflictLocalSnapshot(null);

    await localRepo.clear();
    setStorageMode(localRepo.storageMode);

    if (cloudRepoRef.current) {
      setSyncStatus("syncing");
      try {
        await cloudRepoRef.current.save(blank);
        setSyncStatus("synced");
        setSyncError(null);
      } catch (err: unknown) {
        setSyncStatus("error");
        setSyncError(err instanceof Error ? err.message : String(err));
      }
    }
  }, [localRepo]);

  const keepLocalEdits = useCallback(async () => {
    if (!conflictLocalSnapshot) {
      return;
    }

    const chosen: RiderProfile = {
      ...conflictLocalSnapshot,
      updatedAt: new Date().toISOString(),
    };
    setProfile(chosen);
    setUnitsContext(chosen.unitSystem);
    setConflictLocalSnapshot(null);

    await localRepo.save(chosen);
    setStorageMode(localRepo.storageMode);

    if (cloudRepoRef.current) {
      setSyncStatus("syncing");
      try {
        await cloudRepoRef.current.save(chosen);
        setSyncStatus("synced");
        setSyncOutcome("imported_local");
        setSyncError(null);
      } catch (err: unknown) {
        setSyncStatus("error");
        setSyncError(err instanceof Error ? err.message : String(err));
      }
    }
  }, [conflictLocalSnapshot, localRepo, setUnitsContext]);

  const dismissConflict = useCallback(() => {
    setConflictLocalSnapshot(null);
  }, []);

  const signOut = useCallback(async () => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    cloudRepoRef.current = null;

    const supabase = getBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }

    await localRepo.clear();
    setStorageMode(localRepo.storageMode);

    const defaultUnit = detectClientUnitSystem();
    const blank = createDefaultRiderProfile(defaultUnit);
    setProfile(blank);
    setUnitsContext(blank.unitSystem);
    setUser(null);
    setAuthStatus("guest");
    setSyncStatus("local_only");
    setSyncOutcome(null);
    setSyncError(null);
    setConflictLocalSnapshot(null);
  }, [localRepo, setUnitsContext]);

  const deleteAccount = useCallback(async () => {
    const response = await fetch("/api/account/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ confirm: true }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(
        payload?.error ?? `Account deletion failed (${response.status})`
      );
    }

    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    cloudRepoRef.current = null;

    await localRepo.clear();
    setStorageMode(localRepo.storageMode);

    const blank = createDefaultRiderProfile(detectClientUnitSystem());
    setProfile(blank);
    setUnitsContext(blank.unitSystem);
    setUser(null);
    setAuthStatus("guest");
    setSyncStatus("local_only");
    setSyncOutcome(null);
    setSyncError(null);
    setConflictLocalSnapshot(null);
  }, [localRepo, setUnitsContext]);

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      hydrated,
      isComplete: isRiderProfileComplete(profile),
      isRiderComplete: isRiderBiometricsComplete(profile),
      isBikeComplete: isBikeBiometricsComplete(profile),
      missingBiometrics: getMissingBiometrics(profile),
      storageMode,
      authStatus,
      user,
      accessMode,
      supabaseConfigured,
      syncStatus,
      syncOutcome,
      syncError,
      conflictLocalSnapshot,
      updateProfile,
      setUnitSystem,
      resetProfile,
      keepLocalEdits,
      dismissConflict,
      signOut,
      deleteAccount,
    }),
    [
      profile,
      hydrated,
      storageMode,
      authStatus,
      user,
      accessMode,
      supabaseConfigured,
      syncStatus,
      syncOutcome,
      syncError,
      conflictLocalSnapshot,
      updateProfile,
      setUnitSystem,
      resetProfile,
      keepLocalEdits,
      dismissConflict,
      signOut,
      deleteAccount,
    ]
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export function useRiderProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useRiderProfile must be used within a ProfileProvider");
  }
  return ctx;
}
