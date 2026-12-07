-- Customer profiles linked to Supabase Auth users.
-- Run after supabase/schema.sql. This migration does not change admin tables or policies.

create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  phone text not null check (
    char_length(btrim(phone)) between 7 and 25
    and btrim(phone) ~ '^[0-9+() .-]+$'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customer_profiles enable row level security;
revoke all on table public.customer_profiles from public, anon, authenticated;
grant select, insert, update on table public.customer_profiles to authenticated;

drop policy if exists "Customers read own profile" on public.customer_profiles;
create policy "Customers read own profile" on public.customer_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Customers create own profile" on public.customer_profiles;
create policy "Customers create own profile" on public.customer_profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Customers update own profile" on public.customer_profiles;
create policy "Customers update own profile" on public.customer_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.set_customer_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_customer_profile_updated_at() from public, anon, authenticated;

drop trigger if exists set_customer_profile_updated_at on public.customer_profiles;
create trigger set_customer_profile_updated_at
  before update on public.customer_profiles
  for each row execute function public.set_customer_profile_updated_at();

create or replace function public.create_customer_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_phone text := btrim(coalesce(new.raw_user_meta_data ->> 'phone', ''));
begin
  if new.raw_user_meta_data ->> 'account_type' is distinct from 'customer' then
    return new;
  end if;

  if char_length(v_full_name) not between 2 and 120
    or char_length(v_phone) not between 7 and 25
    or v_phone !~ '^[0-9+() .-]+$' then
    raise exception using
      errcode = '22023',
      message = 'A valid customer name and phone number are required.';
  end if;

  insert into public.customer_profiles (user_id, full_name, phone)
  values (new.id, v_full_name, v_phone)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.create_customer_profile_for_auth_user() from public, anon, authenticated;

drop trigger if exists create_customer_profile_after_auth_signup on auth.users;
create trigger create_customer_profile_after_auth_signup
  after insert on auth.users
  for each row execute function public.create_customer_profile_for_auth_user();
