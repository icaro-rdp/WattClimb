# WattClimb Supabase Setup (EU Region)

WattClimb uses Supabase (`eu-central-1` / Frankfurt for EU/GDPR compliance) for optional Google OAuth + Email Magic Link authentication, the Phase 1 friends/tester gate (`user_access`), and cloud **Rider Profile** persistence (`rider_profiles`).

Local development defaults to `ACCESS_MODE=public` and works fully in `localStorage` with zero Supabase environment variables.

## 1. Apply the SQL migration

Run `supabase/migrations/20260501000000_init_auth_and_rider_profiles.sql` via the Supabase CLI (`supabase db push`) or paste it into the Supabase Dashboard SQL Editor.

## 2. Configure Auth providers

In **Authentication → Providers**:
- Enable **Email** (Magic Link / OTP).
- Enable **Google** OAuth and set the redirect URL to `<SITE_URL>/auth/callback` (e.g. `http://localhost:3000/auth/callback` and your production domain).

## 3. Approve a beta tester (`ACCESS_MODE=friends_only`)

When a friend signs in for the first time, the `on_auth_user_created` trigger automatically creates a `public.user_access` row with `is_tester = false`. Approve them in the Supabase Table Editor or via SQL:

```sql
update public.user_access
set is_tester = true
where email = 'friend@example.com';
```

## 4. Environment variables

Copy `.env.example` to `.env.local` and set:
- `ACCESS_MODE=friends_only` (or `public`)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, used solely by `POST /api/account/delete`)
- `NEXT_PUBLIC_SITE_URL`
