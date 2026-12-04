# Supabase Auth, DB Tester Gate, and Dual Rider Profile Persistence

Status: accepted

WattClimb v1 launches first to friends and testers before opening as a free public web app with optional cloud **Rider Profile** sync. We will use **Supabase Auth (`@supabase/ssr`)** (Google OAuth + Email Magic Link) in an **EU Supabase region**, gate Phase 1 access with an `ACCESS_MODE=friends_only | public` env flag backed by a separate read-only-for-users `user_access` (`is_tester`) table, and store **Rider Profiles** as versioned JSONB in `rider_profiles` behind a dual `ProfileRepository` (`localStorage` for guests, Supabase for signed-in users).

## Considered Options

- **Auth.js (NextAuth v5) + Supabase Postgres adapter**: Rejected. Adds adapter tables and custom JWT/service-role plumbing to keep Postgres Row-Level Security working, whereas Supabase Auth natively populates `auth.uid()` inside RLS policies on a 50,000 MAU free tier.
- **Storing `is_tester` on `rider_profiles`**: Rejected for security. Keeping `is_tester` in a separate `user_access` table with `SELECT`-only user RLS prevents signed-in users from self-promoting via their `rider_profiles` `UPDATE` policy.
- **Normalized SQL columns for every Rider Profile field**: Rejected. A versioned `profile jsonb` + `schema_version` column mirrors the guest `localStorage` Zod schema 1:1 and avoids DB migrations as physics/equipment fields evolve.

## Consequences

- **Zero-code public launch switch**: Flipping `ACCESS_MODE` from `friends_only` to `public` disables the tester gate in Next.js middleware, opens guest `localStorage` mode immediately, and makes sign-in optional via the Dock's `Account` window. Local dev defaults to `ACCESS_MODE=public`.
- **Guest-to-cloud sync**: Unauthenticated users work fully in `localStorage`. On sign-in, if the cloud profile is empty, local data is imported automatically; if both exist and differ, cloud wins with a non-blocking 1-click *"Keep local edits"* toast. Sign-out clears both the Supabase session and `localStorage`.
- **EU/GDPR privacy posture**: Provision Supabase in an EU region (`eu-central-1`), store only strictly necessary data (email, `is_tester`, Rider Profile) with no ad/tracking cookies, link a concise IT/EN `/privacy` page at sign-in and in the Dock, and expose 1-click **"Export my profile (JSON)"** and **"Delete my account & data"** actions in the `Account` window.
