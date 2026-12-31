-- ============================================================================
-- Seller business profile: WhatsApp + logo, and safe public seller contact.
-- Additive + idempotent. Run after seller_profiles / marketplace migrations.
--
-- Design:
--   * Private seller_profiles gains whatsapp + logo_url (owner-only RLS unchanged).
--   * The publicly readable sellers listing table gains only SAFE contact
--     fields (phone / whatsapp / logo) so product pages can show them without
--     opening the private profile. A security-definer trigger keeps them synced.
--   * Customers can fetch the seller contact for one of their orders through a
--     small ownership-checked RPC. No broad table access is granted.
-- ============================================================================

-- 1) Private profile extras ---------------------------------------------------
alter table public.seller_profiles
  add column if not exists whatsapp text not null default ''
    check (char_length(btrim(whatsapp)) <= 30
      and (btrim(whatsapp) = '' or btrim(whatsapp) ~ '^[0-9+() .-]{7,30}$')),
  add column if not exists logo_url text not null default ''
    check (char_length(logo_url) <= 500);

-- 2) Public-safe contact fields on listings ----------------------------------
alter table public.sellers
  add column if not exists contact_phone text not null default '',
  add column if not exists whatsapp text not null default '',
  add column if not exists logo_url text not null default '';

-- 3) Backfill existing listings from profiles --------------------------------
update public.sellers s
set contact_phone = p.phone,
    whatsapp      = p.whatsapp,
    logo_url      = p.logo_url
from public.seller_profiles p
where s.seller_user_id = p.user_id
  and (s.contact_phone is distinct from p.phone
    or s.whatsapp is distinct from p.whatsapp
    or s.logo_url is distinct from p.logo_url);

-- 4) Keep public contact fields in sync with the private profile --------------
create or replace function public.sync_seller_public_contact()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.sellers
     set contact_phone = coalesce(new.phone, ''),
         whatsapp      = coalesce(new.whatsapp, ''),
         logo_url      = coalesce(new.logo_url, '')
   where seller_user_id = new.user_id;
  return new;
end;
$$;

drop trigger if exists trg_sync_seller_public_contact on public.seller_profiles;
create trigger trg_sync_seller_public_contact
after insert or update of phone, whatsapp, logo_url
on public.seller_profiles
for each row execute function public.sync_seller_public_contact();

revoke all on function public.sync_seller_public_contact() from public, anon, authenticated;

-- 5) Order-page seller contacts (ownership checked) ---------------------------
create or replace function public.get_order_seller_contacts(p_receipt_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(distinct_contact order by distinct_contact ->> 'seller_name'), '[]'::jsonb)
  from (
    select distinct jsonb_build_object(
      'seller_name', oi.seller_name,
      'phone', coalesce(nullif(s.contact_phone, ''), nullif(p.phone, ''), ''),
      'whatsapp', coalesce(nullif(s.whatsapp, ''), nullif(p.whatsapp, ''), nullif(s.contact_phone, ''), ''),
      'logo_url', coalesce(nullif(s.logo_url, ''), nullif(p.logo_url, ''), '')
    ) as distinct_contact
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    left join public.sellers s on s.id = oi.seller_id
    left join public.seller_profiles p on p.user_id = s.seller_user_id
    where o.receipt_token = p_receipt_token
      and o.customer_id = (select auth.uid())
  ) rows;
$$;

revoke all on function public.get_order_seller_contacts(uuid) from public, anon;
grant execute on function public.get_order_seller_contacts(uuid) to authenticated;

notify pgrst, 'reload schema';
