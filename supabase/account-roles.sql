-- Account roles and seller profiles for Harvest Basket.
-- Run after supabase/customer-auth.sql (and after customer-dashboard/orders if present).
-- Preserves existing customer_profiles and customer records.

create table if not exists public.account_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('customer', 'seller')),
  created_at timestamptz not null default now()
);

comment on table public.account_roles is 'Secure account role for each authenticated user. Role is assigned once via RPC.';

alter table public.account_roles enable row level security;
revoke all on table public.account_roles from public, anon, authenticated;
grant select on table public.account_roles to authenticated;

drop policy if exists "Users read own account role" on public.account_roles;
create policy "Users read own account role" on public.account_roles
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- No insert/update/delete policies for authenticated users.
-- Role assignment happens only through security-definer RPCs below.

create or replace function public.prevent_account_role_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = '42501',
    message = 'Account role cannot be changed.';
end;
$$;

revoke all on function public.prevent_account_role_mutation() from public, anon, authenticated;

drop trigger if exists prevent_account_role_update on public.account_roles;
create trigger prevent_account_role_update
  before update on public.account_roles
  for each row execute function public.prevent_account_role_mutation();

-- No delete trigger: deleting an auth user must be able to cascade to their role row.
-- Clients still have no direct delete privilege on account_roles (RLS + grants).
drop trigger if exists prevent_account_role_delete on public.account_roles;

create table if not exists public.seller_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  business_name text not null check (char_length(btrim(business_name)) between 2 and 160),
  seller_full_name text not null check (char_length(btrim(seller_full_name)) between 2 and 120),
  phone text not null check (
    char_length(btrim(phone)) between 7 and 25
    and btrim(phone) ~ '^[0-9+() .-]+$'
  ),
  email text not null check (
    char_length(btrim(email)) between 3 and 254
    and btrim(email) ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  ),
  state text not null check (char_length(btrim(state)) between 2 and 100),
  city text not null check (char_length(btrim(city)) between 2 and 100),
  market_address text not null check (char_length(btrim(market_address)) between 8 and 300),
  food_categories text[] not null default '{}'::text[],
  business_description text not null default '' check (char_length(business_description) <= 1000),
  status text not null default 'pending_verification'
    check (status in ('pending_verification', 'active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint seller_profiles_food_categories_count check (cardinality(food_categories) between 1 and 20)
);

comment on table public.seller_profiles is 'Seller/store account details linked to Supabase Auth users.';

alter table public.seller_profiles enable row level security;
revoke all on table public.seller_profiles from public, anon, authenticated;
grant select, update on table public.seller_profiles to authenticated;

drop policy if exists "Sellers read own profile" on public.seller_profiles;
create policy "Sellers read own profile" on public.seller_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Sellers update own profile" on public.seller_profiles;
create policy "Sellers update own profile" on public.seller_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- No direct insert policy: seller profile creation happens through the secure setup RPC.

create or replace function public.set_seller_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  -- Clients must not change verification status.
  if tg_op = 'UPDATE' then
    new.status := old.status;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

revoke all on function public.set_seller_profile_updated_at() from public, anon, authenticated;

drop trigger if exists set_seller_profile_updated_at on public.seller_profiles;
create trigger set_seller_profile_updated_at
  before update on public.seller_profiles
  for each row execute function public.set_seller_profile_updated_at();

create or replace function public.complete_customer_setup(
  p_full_name text,
  p_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_full_name text := btrim(coalesce(p_full_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_role text;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to complete account setup.';
  end if;

  select role into v_role from public.account_roles where user_id = v_user_id;
  if found then
    if v_role = 'customer' then
      return jsonb_build_object('status', 'ok', 'role', 'customer', 'already_exists', true);
    end if;
    raise exception using errcode = '42501', message = 'This account already has a different account type.';
  end if;

  if char_length(v_full_name) not between 2 and 120
    or char_length(v_phone) not between 7 and 25
    or v_phone !~ '^[0-9+() .-]+$' then
    raise exception using errcode = '22023', message = 'A valid full name and phone number are required.';
  end if;

  insert into public.customer_profiles (user_id, full_name, phone)
  values (v_user_id, v_full_name, v_phone)
  on conflict (user_id) do update
    set full_name = excluded.full_name,
        phone = excluded.phone,
        updated_at = now();

  insert into public.account_roles (user_id, role)
  values (v_user_id, 'customer');

  return jsonb_build_object('status', 'ok', 'role', 'customer', 'already_exists', false);
end;
$$;

create or replace function public.complete_seller_setup(
  p_business_name text,
  p_seller_full_name text,
  p_phone text,
  p_email text,
  p_state text,
  p_city text,
  p_market_address text,
  p_food_categories text[],
  p_business_description text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_business_name text := btrim(coalesce(p_business_name, ''));
  v_seller_full_name text := btrim(coalesce(p_seller_full_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_state text := btrim(coalesce(p_state, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_market_address text := btrim(coalesce(p_market_address, ''));
  v_description text := btrim(coalesce(p_business_description, ''));
  v_categories text[] := array(
    select distinct btrim(cat)
    from unnest(coalesce(p_food_categories, '{}'::text[])) as cat
    where char_length(btrim(cat)) between 2 and 60
    order by btrim(cat)
  );
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to complete account setup.';
  end if;

  select role into v_role from public.account_roles where user_id = v_user_id;
  if found then
    if v_role = 'seller' then
      return jsonb_build_object('status', 'ok', 'role', 'seller', 'already_exists', true);
    end if;
    raise exception using errcode = '42501', message = 'This account already has a different account type.';
  end if;

  if char_length(v_business_name) not between 2 and 160
    or char_length(v_seller_full_name) not between 2 and 120
    or char_length(v_phone) not between 7 and 25
    or v_phone !~ '^[0-9+() .-]+$'
    or char_length(v_email) not between 3 and 254
    or v_email !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    or char_length(v_state) not between 2 and 100
    or char_length(v_city) not between 2 and 100
    or char_length(v_market_address) not between 8 and 300
    or char_length(v_description) > 1000
    or cardinality(v_categories) < 1 then
    raise exception using errcode = '22023', message = 'Please complete all required seller details.';
  end if;

  insert into public.seller_profiles (
    user_id, business_name, seller_full_name, phone, email,
    state, city, market_address, food_categories, business_description, status
  )
  values (
    v_user_id, v_business_name, v_seller_full_name, v_phone, v_email,
    v_state, v_city, v_market_address, v_categories, v_description, 'pending_verification'
  );

  insert into public.account_roles (user_id, role)
  values (v_user_id, 'seller');

  return jsonb_build_object('status', 'ok', 'role', 'seller', 'seller_status', 'pending_verification', 'already_exists', false);
end;
$$;

revoke all on function public.complete_customer_setup(text, text) from public, anon;
revoke all on function public.complete_seller_setup(text, text, text, text, text, text, text, text[], text) from public, anon;
grant execute on function public.complete_customer_setup(text, text) to authenticated;
grant execute on function public.complete_seller_setup(text, text, text, text, text, text, text, text[], text) to authenticated;

-- Preserve existing customer accounts.
insert into public.account_roles (user_id, role)
select cp.user_id, 'customer'
from public.customer_profiles cp
on conflict (user_id) do nothing;
