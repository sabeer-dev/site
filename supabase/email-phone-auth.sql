-- Email-first Supabase Auth with Nigerian phone sign-in mapping.
-- Run after customer-auth.sql, account-roles.sql and phone-first-registration.sql.
-- Existing accounts, roles, profiles and orders are preserved.

create table if not exists public.account_identifiers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  phone text not null unique check (phone ~ '^\+234[789][01][0-9]{8}$'),
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.account_identifiers is
  'Canonical phone-to-auth mapping for Nigerian phone sign-in. Maintained by auth.users triggers only.';

alter table public.account_identifiers enable row level security;
revoke all on table public.account_identifiers from public, anon, authenticated;

create or replace function public.normalize_ng_phone(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') ~ '^234[789][01][0-9]{8}$'
      then '+' || regexp_replace(p_phone, '\D', '', 'g')
    when regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') ~ '^0[789][01][0-9]{8}$'
      then '+234' || substring(regexp_replace(p_phone, '\D', '', 'g') from 2)
    when regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') ~ '^[789][01][0-9]{8}$'
      then '+234' || regexp_replace(p_phone, '\D', '', 'g')
    else ''
  end;
$$;

revoke all on function public.normalize_ng_phone(text) from public, anon, authenticated;

create or replace function public.sync_account_identifier()
returns trigger
language plpgsql
security definer
set search_path = '', pg_temp
as $$
declare
  v_phone text := public.normalize_ng_phone(new.raw_user_meta_data ->> 'phone');
  v_email text := lower(btrim(coalesce(new.email, '')));
begin
  if v_phone = '' then
    return new;
  end if;

  if v_email = '' then
    raise exception using errcode = '22023', message = 'An email address is required to create an account.';
  end if;

  insert into public.account_identifiers (user_id, phone, email)
  values (new.id, v_phone, v_email)
  on conflict (user_id) do update
    set phone = excluded.phone,
        email = excluded.email,
        updated_at = now();

  return new;
exception
  when unique_violation then
    raise exception using errcode = '23505',
      message = 'That phone number is already registered. Sign in or use password recovery.';
end;
$$;

revoke all on function public.sync_account_identifier() from public, anon, authenticated;

drop trigger if exists sync_account_identifier_after_auth_change on auth.users;
create trigger sync_account_identifier_after_auth_change
  after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function public.sync_account_identifier();

-- Backfill existing accounts with a valid phone in metadata or profile.
-- If two legacy accounts share the same phone, keep the earliest account so
-- both accounts remain intact and new registrations stay unique.
insert into public.account_identifiers (user_id, phone, email)
select distinct on (phones.phone)
  phones.user_id,
  phones.phone,
  phones.email
from (
  select
    u.id as user_id,
    lower(btrim(u.email)) as email,
    u.created_at,
    coalesce(
      nullif(public.normalize_ng_phone(u.raw_user_meta_data ->> 'phone'), ''),
      nullif(public.normalize_ng_phone(cp.phone), ''),
      nullif(public.normalize_ng_phone(sp.phone), '')
    ) as phone
  from auth.users u
  left join public.customer_profiles cp on cp.user_id = u.id
  left join public.seller_profiles sp on sp.user_id = u.id
  where nullif(lower(btrim(u.email)), '') is not null
) phones
where phones.phone is not null
order by phones.phone, phones.created_at
on conflict (user_id) do nothing;

create or replace function public.lookup_email_by_phone(p_phone text)
returns text
language sql
security definer
set search_path = '', pg_temp
as $$
  select lower(btrim(u.email))
  from public.account_identifiers ai
  join auth.users u on u.id = ai.user_id
  where ai.phone = public.normalize_ng_phone(p_phone)
    and public.normalize_ng_phone(p_phone) <> ''
  limit 1;
$$;

revoke all on function public.lookup_email_by_phone(text) from public;
grant execute on function public.lookup_email_by_phone(text) to anon, authenticated;
