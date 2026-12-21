-- Phone-first registration support.
-- Run after customer-auth.sql and account-roles.sql, following a Supabase backup.
-- Existing Auth users, roles, profile rows and seller approvals are preserved.

alter table public.customer_profiles
  add column if not exists contact_email text;

alter table public.customer_profiles
  drop constraint if exists customer_profiles_contact_email_check;
alter table public.customer_profiles
  add constraint customer_profiles_contact_email_check
  check (
    contact_email is null
    or (
      char_length(btrim(contact_email)) between 3 and 254
      and btrim(contact_email) ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    )
  );

alter table public.seller_profiles
  alter column email drop not null;
alter table public.seller_profiles
  alter column email set default '';
alter table public.seller_profiles
  drop constraint if exists seller_profiles_email_check;
alter table public.seller_profiles
  add constraint seller_profiles_email_check
  check (
    email is null
    or email = ''
    or (
      char_length(btrim(email)) between 3 and 254
      and btrim(email) ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    )
  );

create table if not exists public.account_consents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  accepted_at timestamptz not null default now()
);

alter table public.account_consents enable row level security;
revoke all on table public.account_consents from public, anon, authenticated;

create or replace function public.capture_signup_terms_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ->> 'terms_accepted' = 'true' then
    insert into public.account_consents (user_id, accepted_at)
    values (new.id, now())
    on conflict (user_id) do update
      set accepted_at = excluded.accepted_at;
  end if;
  return new;
end;
$$;

revoke all on function public.capture_signup_terms_consent() from public, anon, authenticated;

drop trigger if exists capture_signup_terms_consent on auth.users;
create trigger capture_signup_terms_consent
  after insert on auth.users
  for each row execute function public.capture_signup_terms_consent();

create or replace function public.record_account_terms_consent()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_accepted_at timestamptz;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to record account consent.';
  end if;

  insert into public.account_consents (user_id, accepted_at)
  values (v_user_id, now())
  on conflict (user_id) do update
    set accepted_at = excluded.accepted_at
  returning accepted_at into v_accepted_at;

  return v_accepted_at;
end;
$$;

revoke all on function public.record_account_terms_consent() from public, anon;
grant execute on function public.record_account_terms_consent() to authenticated;

create or replace function public.create_customer_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_phone text := btrim(coalesce(new.raw_user_meta_data ->> 'phone', ''));
  v_contact_email text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'contact_email', '')));
begin
  if new.raw_user_meta_data ->> 'account_type' is distinct from 'customer' then
    return new;
  end if;

  if char_length(v_full_name) not between 2 and 120
    or char_length(v_phone) not between 7 and 25
    or v_phone !~ '^[0-9+() .-]+$'
    or (
      v_contact_email <> ''
      and (
        char_length(v_contact_email) not between 3 and 254
        or v_contact_email !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
      )
    ) then
    raise exception using
      errcode = '22023',
      message = 'A valid customer name and phone number are required.';
  end if;

  insert into public.customer_profiles (user_id, full_name, phone, contact_email)
  values (new.id, v_full_name, v_phone, nullif(v_contact_email, ''))
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.create_customer_profile_for_auth_user() from public, anon, authenticated;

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
    or (
      v_email <> ''
      and (
        char_length(v_email) not between 3 and 254
        or v_email !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
      )
    )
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
    v_user_id, v_business_name, v_seller_full_name, v_phone, nullif(v_email, ''),
    v_state, v_city, v_market_address, v_categories, v_description, 'pending_verification'
  );

  insert into public.account_roles (user_id, role)
  values (v_user_id, 'seller');

  return jsonb_build_object('status', 'ok', 'role', 'seller', 'seller_status', 'pending_verification', 'already_exists', false);
end;
$$;

revoke all on function public.complete_seller_setup(text, text, text, text, text, text, text, text[], text) from public, anon;
grant execute on function public.complete_seller_setup(text, text, text, text, text, text, text, text[], text) to authenticated;
