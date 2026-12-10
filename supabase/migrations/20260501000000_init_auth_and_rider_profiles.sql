-- WattClimb v1: Auth tester gate (user_access) & Rider Profile storage (rider_profiles)
-- Provisioned in EU region (eu-central-1) per ADR-0002.

-- 1. Beta tester access gate table
create table if not exists public.user_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  is_tester boolean not null default false,
  granted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.user_access enable row level security;

-- Lock down privileges so authenticated users can only SELECT their own row.
-- Never grant INSERT/UPDATE/DELETE to anon or authenticated to prevent self-promotion.
revoke all on table public.user_access from anon, authenticated;
grant select on table public.user_access to authenticated;

drop policy if exists "user_access_select_own" on public.user_access;
create policy "user_access_select_own"
  on public.user_access
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Automatically provision a pending user_access row whenever a user signs up.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_access (user_id, email, is_tester)
  values (new.id, coalesce(new.email, ''), false)
  on conflict (user_id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

-- Stamp granted_at automatically when is_tester changes in Dashboard / SQL.
create or replace function public.handle_user_access_tester_change()
returns trigger
language plpgsql
as $$
begin
  if new.is_tester = true and (tg_op = 'INSERT' or old.is_tester is distinct from true) then
    new.granted_at := coalesce(new.granted_at, now());
  elsif new.is_tester = false then
    new.granted_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists on_user_access_tester_change on public.user_access;
create trigger on_user_access_tester_change
  before insert or update on public.user_access
  for each row
  execute function public.handle_user_access_tester_change();

-- 2. Versioned Rider Profile JSONB table
create table if not exists public.rider_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 1 check (schema_version >= 1),
  profile jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.rider_profiles enable row level security;

revoke all on table public.rider_profiles from anon;
grant select, insert, update, delete on table public.rider_profiles to authenticated;

drop policy if exists "rider_profiles_select_own" on public.rider_profiles;
create policy "rider_profiles_select_own"
  on public.rider_profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "rider_profiles_insert_own" on public.rider_profiles;
create policy "rider_profiles_insert_own"
  on public.rider_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "rider_profiles_update_own" on public.rider_profiles;
create policy "rider_profiles_update_own"
  on public.rider_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "rider_profiles_delete_own" on public.rider_profiles;
create policy "rider_profiles_delete_own"
  on public.rider_profiles
  for delete
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.set_rider_profile_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists on_rider_profile_updated on public.rider_profiles;
create trigger on_rider_profile_updated
  before update on public.rider_profiles
  for each row
  execute function public.set_rider_profile_updated_at();
