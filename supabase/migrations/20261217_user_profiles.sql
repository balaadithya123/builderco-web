-- Canonical account profile shared by the web app and Android app.
-- One row per Supabase auth user; the API (service role) owns verification state.

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  contact_email text not null default '',
  address_line1 text not null default '',
  address_line2 text not null default '',
  area text not null default '',
  city text not null default '',
  state text not null default '',
  postal_pincode text not null default '',
  phone_verified boolean not null default false,
  phone_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
grant select, insert, update on public.user_profiles to authenticated;

drop policy if exists "Users can read own profile" on public.user_profiles;
create policy "Users can read own profile"
  on public.user_profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles for insert
  to authenticated
  with check (
    id = auth.uid()
    and phone_verified = false
    and phone_verified_at is null
  );

drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
  on public.user_profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- phone_verified / phone_verified_at may only be set by the server (service
-- role). Authenticated users can update their own row, but the trigger below
-- restores the old verification values for every non-service-role update so a
-- user cannot tick their own verification box.
create or replace function public.user_profiles_guard_phone_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.phone_verified := old.phone_verified;
    new.phone_verified_at := old.phone_verified_at;
  end if;
  return new;
end;
$$;

drop trigger if exists user_profiles_guard_phone_verification on public.user_profiles;
create trigger user_profiles_guard_phone_verification
  before update on public.user_profiles
  for each row
  execute function public.user_profiles_guard_phone_verification();

create index if not exists user_profiles_phone_idx on public.user_profiles (phone);
