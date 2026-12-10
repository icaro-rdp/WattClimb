export type AccessMode = "public" | "friends_only";

export interface SupabasePublicEnv {
  url: string;
  anonKey: string;
}

export function getAccessMode(): AccessMode {
  const raw = process.env.ACCESS_MODE?.trim().toLowerCase();
  if (raw === "friends_only") {
    return "friends_only";
  }
  return "public";
}

export function getSupabaseEnv(): SupabasePublicEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    return null;
  }
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

export function getSupabaseServiceRoleKey(): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return key ? key : null;
}

export function getCanonicalSiteUrl(origin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (origin) {
    return origin.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}
