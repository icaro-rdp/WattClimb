import {
  RIDER_PROFILE_SCHEMA_VERSION,
  type RiderProfile,
} from "./schema";

export interface RiderProfileExportPayload {
  app: "WattClimb";
  exportedAt: string;
  schemaVersion: typeof RIDER_PROFILE_SCHEMA_VERSION;
  profile: RiderProfile;
}

export function buildProfileExportPayload(
  profile: RiderProfile,
  now: Date = new Date()
): RiderProfileExportPayload {
  return {
    app: "WattClimb",
    exportedAt: now.toISOString(),
    schemaVersion: RIDER_PROFILE_SCHEMA_VERSION,
    profile,
  };
}

export function serializeProfileExport(
  profile: RiderProfile,
  now: Date = new Date()
): string {
  return JSON.stringify(buildProfileExportPayload(profile, now), null, 2);
}

export function downloadProfileJson(
  profile: RiderProfile,
  now: Date = new Date()
): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const json = serializeProfileExport(profile, now);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const dateTag = now.toISOString().slice(0, 10);

  const link = document.createElement("a");
  link.href = url;
  link.download = `wattclimb-rider-profile-${dateTag}.json`;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
