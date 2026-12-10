import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseRiderProfile,
  RIDER_PROFILE_SCHEMA_VERSION,
  RIDER_PROFILE_STORAGE_KEY,
  type RiderProfile,
} from "./schema";

export type ProfileStorageMode = "localStorage" | "memory";

export interface ProfileRepository {
  load(): Promise<RiderProfile | null>;
  save(profile: RiderProfile): Promise<void>;
  clear(): Promise<void>;
}

export interface LocalProfileRepositoryOptions {
  storageKey?: string;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
}

export class LocalProfileRepository implements ProfileRepository {
  private readonly storageKey: string;
  private readonly customStorage?: Pick<
    Storage,
    "getItem" | "setItem" | "removeItem"
  > | null;
  private memoryProfile: RiderProfile | null = null;
  private mode: ProfileStorageMode = "localStorage";

  constructor(options: LocalProfileRepositoryOptions = {}) {
    this.storageKey = options.storageKey ?? RIDER_PROFILE_STORAGE_KEY;
    this.customStorage = options.storage;
  }

  get storageMode(): ProfileStorageMode {
    return this.mode;
  }

  private getStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> | null {
    if (this.customStorage !== undefined) {
      return this.customStorage;
    }
    if (typeof window === "undefined") {
      return null;
    }
    try {
      return window.localStorage;
    } catch {
      this.mode = "memory";
      return null;
    }
  }

  async load(): Promise<RiderProfile | null> {
    const storage = this.getStorage();
    if (!storage) {
      this.mode = "memory";
      return this.memoryProfile;
    }

    try {
      const raw = storage.getItem(this.storageKey);
      this.mode = "localStorage";
      if (!raw) {
        return this.memoryProfile;
      }

      let decoded: unknown = null;
      let parseFailed = false;
      try {
        decoded = JSON.parse(raw) as unknown;
      } catch {
        parseFailed = true;
      }

      const parsed = parseFailed ? null : parseRiderProfile(decoded);
      if (!parsed) {
        // Discard corrupt or incompatible local payload safely
        try {
          storage.removeItem(this.storageKey);
        } catch {
          // Ignore secondary storage errors
        }
        this.memoryProfile = null;
        return null;
      }

      this.memoryProfile = parsed;
      return parsed;
    } catch {
      this.mode = "memory";
      return this.memoryProfile;
    }
  }

  async save(profile: RiderProfile): Promise<void> {
    const validated = parseRiderProfile(profile);
    if (!validated) {
      throw new Error("Refusing to persist invalid RiderProfile");
    }

    this.memoryProfile = validated;
    const storage = this.getStorage();
    if (!storage) {
      this.mode = "memory";
      return;
    }

    try {
      storage.setItem(this.storageKey, JSON.stringify(validated));
      this.mode = "localStorage";
    } catch {
      this.mode = "memory";
    }
  }

  async clear(): Promise<void> {
    this.memoryProfile = null;
    const storage = this.getStorage();
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(this.storageKey);
    } catch {
      this.mode = "memory";
    }
  }
}

interface RiderProfilesRow {
  user_id: string;
  schema_version: number;
  profile: unknown;
  updated_at: string;
}

export class SupabaseProfileRepository implements ProfileRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string
  ) {}

  async load(): Promise<RiderProfile | null> {
    const { data, error } = await this.client
      .from("rider_profiles")
      .select("schema_version, profile, updated_at")
      .eq("user_id", this.userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load Rider Profile: ${error.message}`);
    }
    if (!data) {
      return null;
    }

    const row = data as Pick<
      RiderProfilesRow,
      "schema_version" | "profile" | "updated_at"
    >;
    const parsed = parseRiderProfile(row.profile);
    if (!parsed) {
      return null;
    }

    return {
      ...parsed,
      updatedAt: parsed.updatedAt ?? row.updated_at,
    };
  }

  async save(profile: RiderProfile): Promise<void> {
    const validated = parseRiderProfile(profile);
    if (!validated) {
      throw new Error("Refusing to upload invalid RiderProfile");
    }

    const now = new Date().toISOString();
    const payload: RiderProfile = {
      ...validated,
      updatedAt: now,
    };

    const { error } = await this.client.from("rider_profiles").upsert(
      {
        user_id: this.userId,
        schema_version: RIDER_PROFILE_SCHEMA_VERSION,
        profile: payload,
        updated_at: now,
      },
      { onConflict: "user_id" }
    );

    if (error) {
      throw new Error(`Failed to save Rider Profile: ${error.message}`);
    }
  }

  async clear(): Promise<void> {
    const { error } = await this.client
      .from("rider_profiles")
      .delete()
      .eq("user_id", this.userId);

    if (error) {
      throw new Error(`Failed to clear Rider Profile: ${error.message}`);
    }
  }
}
