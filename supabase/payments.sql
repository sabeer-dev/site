-- Paystack split payments, platform settings, seller subaccounts and payment audit.
-- Run this in the Supabase SQL Editor after supabase/schema.sql, admin.sql,
-- customer-auth.sql, account-roles.sql, marketplace-upgrade.sql and orders.sql.
--
-- Secrets (PAYSTACK_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY) stay in Vercel
-- server-side environment variables and are never stored here.

create table if not exists public.payment_settings (
  id boolean primary key default true check (id),
  customer_service_fee bigint not null default 200 check (customer_service_fee >= 0 and customer_service_fee <= 1000000),
  seller_commission_percent numeric(5,2) not null default 5.00 check (seller_commission_percent >= 0 and seller_commission_percent <= 50),
  company_bank_code text not null default '',
  company_account_number text not null default '',
  company_account_name text not null default '',
  paystack_subaccount_code text not null default '',
  bank_verified_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.payment_settings (id)
values (true)
on conflict (id) do nothing;

create table if not exists public.seller_bank_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  bank_code text not null,
  bank_name text not null,
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  account_name text not null,
  paystack_subaccount_code text not null default '',
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text not null default '',
  scope text not null check (scope in ('platform', 'seller')),
  target_user_id uuid,
  action text not null,
  previous_value jsonb not null default '{}'::jsonb,
  new_value jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  event_id text unique,
  event_type text not null,
  order_id uuid references public.orders (id) on delete set null,
  paystack_reference text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.seller_order_confirmations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  seller_user_id uuid not null references auth.users (id) on delete cascade,
  items_subtotal bigint not null check (items_subtotal >= 0),
  delivery_fee bigint not null default 0 check (delivery_fee >= 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined')),
  note text not null default '',
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, seller_user_id)
);

alter table public.seller_order_confirmations
  alter column delivery_fee set default 0;

alter table public.payment_settings enable row level security;
alter table public.seller_bank_accounts enable row level security;
alter table public.payment_audit_log enable row level security;
alter table public.payment_events enable row level security;
alter table public.seller_order_confirmations enable row level security;

revoke all on table public.payment_settings, public.seller_bank_accounts,
  public.payment_audit_log, public.payment_events, public.seller_order_confirmations
  from public, anon, authenticated;

grant select on table public.seller_bank_accounts, public.seller_order_confirmations to authenticated;
grant select on table public.payment_settings to authenticated;

drop policy if exists "Authenticated read payment settings" on public.payment_settings;
create policy "Authenticated read payment settings" on public.payment_settings
  for select to authenticated using (public.is_admin());

drop policy if exists "Sellers read own bank account" on public.seller_bank_accounts;
create policy "Sellers read own bank account" on public.seller_bank_accounts
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Sellers read own order confirmations" on public.seller_order_confirmations;
create policy "Sellers read own order confirmations" on public.seller_order_confirmations
  for select to authenticated using ((select auth.uid()) = seller_user_id);

-- Extend order records with payment/settlement fields without changing existing orders.
alter table public.orders
  add column if not exists service_fee bigint not null default 0 check (service_fee >= 0),
  add column if not exists commission_total bigint not null default 0 check (commission_total >= 0),
  add column if not exists gateway_fee bigint not null default 0 check (gateway_fee >= 0),
  add column if not exists seller_payout_total bigint not null default 0 check (seller_payout_total >= 0),
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'awaiting_seller', 'ready_to_pay', 'paid', 'refunded', 'failed')),
  add column if not exists paystack_reference text unique,
  add column if not exists payment_amount bigint not null default 0 check (payment_amount >= 0),
  add column if not exists payment_channel text not null default '',
  add column if not exists paid_at timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists cancellation_reason text not null default '';

alter table public.order_items
  add column if not exists seller_delivery_fee bigint not null default 0 check (seller_delivery_fee >= 0),
  add column if not exists seller_commission bigint not null default 0 check (seller_commission >= 0),
  add column if not exists seller_payout bigint not null default 0 check (seller_payout >= 0);

create index if not exists payment_events_order_id_idx on public.payment_events (order_id);
create index if not exists payment_events_created_at_idx on public.payment_events (created_at desc);
create index if not exists seller_order_confirmations_order_id_idx on public.seller_order_confirmations (order_id);
create index if not exists orders_payment_status_idx on public.orders (payment_status);

-- Admin-only RPCs. All bank detail changes are logged.
create or replace function public.admin_get_payment_settings()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can view payment settings.';
  end if;
  return (select to_jsonb(t) from public.payment_settings t where t.id);
end;
$$;

create or replace function public.admin_update_payment_settings(
  p_customer_service_fee bigint,
  p_seller_commission_percent numeric,
  p_company_bank_code text,
  p_company_account_number text,
  p_company_account_name text,
  p_paystack_subaccount_code text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_before jsonb;
  v_after jsonb;
begin
  if v_user_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can change payment settings.';
  end if;

  if p_customer_service_fee is null or p_customer_service_fee < 0 or p_customer_service_fee > 1000000
    or p_seller_commission_percent is null or p_seller_commission_percent < 0 or p_seller_commission_percent > 50
    or btrim(coalesce(p_company_bank_code, '')) = ''
    or coalesce(p_company_account_number, '') !~ '^[0-9]{10}$'
    or char_length(btrim(coalesce(p_company_account_name, ''))) < 2
    or char_length(btrim(coalesce(p_company_account_name, ''))) > 160 then
    raise exception using errcode = '22023', message = 'Check the bank account details and fee values.';
  end if;

  select to_jsonb(t) into v_before from public.payment_settings t where t.id;

  update public.payment_settings
  set customer_service_fee = p_customer_service_fee,
      seller_commission_percent = p_seller_commission_percent,
      company_bank_code = btrim(p_company_bank_code),
      company_account_number = btrim(p_company_account_number),
      company_account_name = upper(btrim(p_company_account_name)),
      paystack_subaccount_code = btrim(coalesce(p_paystack_subaccount_code, '')),
      bank_verified_at = case
        when company_account_number <> btrim(p_company_account_number)
          or company_account_name <> upper(btrim(p_company_account_name)) then now()
        else bank_verified_at
      end,
      updated_by = v_user_id,
      updated_at = now()
  where id = true
  returning to_jsonb(payment_settings) into v_after;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (v_user_id, v_email, 'platform', 'update_payment_settings',
    jsonb_build_object(
      'customer_service_fee', (v_before ->> 'customer_service_fee')::bigint,
      'seller_commission_percent', (v_before ->> 'seller_commission_percent')::numeric,
      'company_bank_code', v_before ->> 'company_bank_code',
      'company_account_number', v_before ->> 'company_account_number',
      'company_account_name', v_before ->> 'company_account_name'
    ),
    jsonb_build_object(
      'customer_service_fee', p_customer_service_fee,
      'seller_commission_percent', p_seller_commission_percent,
      'company_bank_code', btrim(p_company_bank_code),
      'company_account_number', btrim(p_company_account_number),
      'company_account_name', upper(btrim(p_company_account_name))
    )
  );

  return v_after;
end;
$$;

create or replace function public.admin_get_earnings()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can view earnings.';
  end if;

  return (
    select jsonb_build_object(
      'orders', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', o.id,
          'order_number', o.order_number,
          'customer_name', o.customer_name,
          'payment_status', o.payment_status,
          'order_status', o.status,
          'items_subtotal', o.items_subtotal,
          'service_fee', o.service_fee,
          'commission_total', o.commission_total,
          'delivery_fee', o.delivery_fee,
          'gateway_fee', o.gateway_fee,
          'seller_payout_total', o.seller_payout_total,
          'total_amount', o.total_amount,
          'paystack_reference', o.paystack_reference,
          'paid_at', o.paid_at,
          'created_at', o.created_at
        ) order by o.created_at desc)
        from public.orders o
      ), '[]'::jsonb),
      'totals', coalesce((
        select jsonb_build_object(
          'paid_orders', count(*)::integer,
          'gross_sales', coalesce(sum(total_amount), 0)::bigint,
          'service_fees', coalesce(sum(service_fee), 0)::bigint,
          'commissions', coalesce(sum(commission_total), 0)::bigint,
          'gateway_fees', coalesce(sum(gateway_fee), 0)::bigint,
          'seller_payouts', coalesce(sum(seller_payout_total), 0)::bigint
        )
        from public.orders
        where payment_status in ('paid', 'refunded')
      ), '{}'::jsonb),
      'audit', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', recent.id,
          'actor_email', recent.actor_email,
          'scope', recent.scope,
          'action', recent.action,
          'new_value', recent.new_value,
          'created_at', recent.created_at
        ) order by recent.created_at desc)
        from (
          select a.id, a.actor_email, a.scope, a.action, a.new_value, a.created_at
          from public.payment_audit_log a
          order by a.created_at desc
          limit 50
        ) recent
      ), '[]'::jsonb)
    )
  );
end;
$$;

create or replace function public.seller_get_bank_account()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
begin
  select role into v_role from public.account_roles where user_id = v_user_id;
  if v_role is distinct from 'seller' then
    raise exception using errcode = '42501', message = 'Only a seller can view seller bank details.';
  end if;

  return coalesce(
    (select to_jsonb(b) from public.seller_bank_accounts b where b.user_id = v_user_id),
    '{}'::jsonb
  );
end;
$$;

create or replace function public.seller_update_bank_account(
  p_bank_code text,
  p_bank_name text,
  p_account_number text,
  p_account_name text,
  p_paystack_subaccount_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_role text;
  v_before jsonb;
  v_after jsonb;
begin
  select role into v_role from public.account_roles where user_id = v_user_id;
  if v_role is distinct from 'seller' then
    raise exception using errcode = '42501', message = 'Only a seller can update their own bank details.';
  end if;

  if btrim(coalesce(p_bank_code, '')) = ''
    or char_length(btrim(coalesce(p_bank_name, ''))) < 2
    or coalesce(p_account_number, '') !~ '^[0-9]{10}$'
    or char_length(btrim(coalesce(p_account_name, ''))) < 2
    or char_length(btrim(coalesce(p_paystack_subaccount_code, ''))) < 3 then
    raise exception using errcode = '22023', message = 'Verified bank details and a Paystack subaccount code are required.';
  end if;

  select to_jsonb(b) into v_before from public.seller_bank_accounts b where b.user_id = v_user_id;

  insert into public.seller_bank_accounts (
    user_id, bank_code, bank_name, account_number, account_name,
    paystack_subaccount_code, verified_at, updated_at
  )
  values (
    v_user_id, btrim(p_bank_code), btrim(p_bank_name), btrim(p_account_number),
    upper(btrim(p_account_name)), btrim(p_paystack_subaccount_code), now(), now()
  )
  on conflict (user_id) do update
    set bank_code = excluded.bank_code,
        bank_name = excluded.bank_name,
        account_number = excluded.account_number,
        account_name = excluded.account_name,
        paystack_subaccount_code = excluded.paystack_subaccount_code,
        verified_at = now(),
        updated_at = now()
  returning to_jsonb(seller_bank_accounts) into v_after;

  insert into public.payment_audit_log (actor_id, actor_email, scope, target_user_id, action, previous_value, new_value)
  values (
    v_user_id, v_email, 'seller', v_user_id, 'update_seller_bank_account',
    coalesce(v_before, '{}'::jsonb),
    jsonb_build_object(
      'bank_code', btrim(p_bank_code),
      'bank_name', btrim(p_bank_name),
      'account_number', btrim(p_account_number),
      'account_name', upper(btrim(p_account_name)),
      'paystack_subaccount_code', btrim(p_paystack_subaccount_code)
    )
  );

  return v_after;
end;
$$;

-- Create one confirmation row for each seller involved in an order.
-- Called by place_customer_order after all order_items are inserted.
-- Orders placed before this existed must not wait on an orders-row trigger,
-- which fires before any order_items are present.
drop trigger if exists create_order_seller_confirmations on public.orders;
drop function if exists public.create_order_seller_confirmations();

create or replace function public.sync_order_seller_confirmations(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
  v_seller_user_id uuid;
  v_service_fee bigint;
  v_total bigint;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    return jsonb_build_object('status', 'order_not_found');
  end if;

  select coalesce(customer_service_fee, 200) into v_service_fee
  from public.payment_settings where id;

  for v_seller_user_id in
    select distinct s.seller_user_id
    from public.order_items oi
    join public.sellers s on s.id = oi.seller_id
    where oi.order_id = p_order_id
      and s.seller_user_id is not null
  loop
    insert into public.seller_order_confirmations (order_id, seller_user_id, items_subtotal, delivery_fee)
    select p_order_id, v_seller_user_id, coalesce(sum(oi.line_total), 0), 0
    from public.order_items oi
    join public.sellers s on s.id = oi.seller_id
    where oi.order_id = p_order_id
      and s.seller_user_id = v_seller_user_id
    on conflict (order_id, seller_user_id) do nothing;
  end loop;

  -- Legacy catalogue listings have no seller account to confirm a quote.
  -- They use the fixed listed price, so make the order payable immediately.
  if not exists (select 1 from public.seller_order_confirmations where order_id = p_order_id) then
    v_total := coalesce(v_order.items_subtotal, 0) + coalesce(v_service_fee, 200);
    update public.orders
    set service_fee = coalesce(v_service_fee, 200),
        delivery_fee = 0,
        total_amount = v_total,
        payment_amount = v_total * 100,
        payment_status = 'ready_to_pay'
    where id = p_order_id;
  else
    update public.orders
    set payment_status = 'awaiting_seller',
        service_fee = coalesce(v_service_fee, 200)
    where id = p_order_id;
  end if;

  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function public.sync_order_seller_confirmations(uuid) from public, anon, authenticated;

-- Sellers confirm availability, price and their own delivery charge before payment.
create or replace function public.confirm_seller_order_quote(
  p_order_id uuid,
  p_delivery_fee bigint,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_order record;
  v_confirmation record;
  v_subtotal bigint;
  v_remaining integer;
  v_commission_percent numeric;
  v_commission bigint;
  v_delivery_total bigint;
  v_service_fee bigint;
begin
  select role into v_role from public.account_roles where user_id = v_user_id;
  if v_role is distinct from 'seller' then
    raise exception using errcode = '42501', message = 'Only a seller can confirm an order quote.';
  end if;

  if p_delivery_fee is null or p_delivery_fee < 0 or p_delivery_fee > 1000000 then
    raise exception using errcode = '22023', message = 'Enter a valid delivery fee.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = '22023', message = 'Order not found.';
  end if;
  if v_order.status in ('cancelled', 'fulfilled') or v_order.payment_status in ('paid', 'refunded') then
    raise exception using errcode = '22023', message = 'This order can no longer be confirmed.';
  end if;

  select * into v_confirmation
  from public.seller_order_confirmations
  where order_id = p_order_id and seller_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'This order does not belong to your store.';
  end if;

  select coalesce(sum(oi.line_total), 0) into v_subtotal
  from public.order_items oi
  join public.sellers s on s.id = oi.seller_id
  where oi.order_id = p_order_id and s.seller_user_id = v_user_id;

  select seller_commission_percent into v_commission_percent
  from public.payment_settings where id;

  v_commission := floor(v_subtotal * coalesce(v_commission_percent, 5) / 100)::bigint;

  update public.seller_order_confirmations
  set items_subtotal = v_subtotal,
      delivery_fee = p_delivery_fee,
      status = 'confirmed',
      note = left(coalesce(p_note, ''), 500),
      confirmed_at = now()
  where id = v_confirmation.id;

  update public.order_items oi
  set seller_delivery_fee = case
        when oi.id = (
          select oi2.id from public.order_items oi2
          join public.sellers s2 on s2.id = oi2.seller_id
          where oi2.order_id = p_order_id and s2.seller_user_id = v_user_id
          order by oi2.id limit 1
        ) then p_delivery_fee else 0
      end,
      seller_commission = v_commission,
      seller_payout = oi.line_total
  where oi.order_id = p_order_id
    and exists (
      select 1 from public.sellers s
      where s.id = oi.seller_id and s.seller_user_id = v_user_id
    );

  -- Distribute commission evenly across this seller's item lines for reporting.
  if v_commission > 0 then
    update public.order_items oi
    set seller_payout = greatest(0, oi.line_total - (
      select floor(v_commission * oi.line_total / nullif(v_subtotal, 0))::bigint
    ))
    where oi.order_id = p_order_id
      and exists (
        select 1 from public.sellers s
        where s.id = oi.seller_id and s.seller_user_id = v_user_id
      );
  end if;

  select count(*) into v_remaining
  from public.seller_order_confirmations
  where order_id = p_order_id and status <> 'confirmed';

  select coalesce(sum(delivery_fee), 0) into v_delivery_total
  from public.seller_order_confirmations
  where order_id = p_order_id and status = 'confirmed';

  select coalesce(customer_service_fee, 200) into v_service_fee
  from public.payment_settings where id;

  update public.orders
  set service_fee = coalesce(v_service_fee, 200),
      delivery_fee = v_delivery_total,
      total_amount = items_subtotal + v_delivery_total + coalesce(v_service_fee, 200),
      payment_amount = (items_subtotal + v_delivery_total + coalesce(v_service_fee, 200)) * 100,
      payment_status = case when v_remaining = 0 then 'ready_to_pay' else 'awaiting_seller' end
  where id = p_order_id;

  return jsonb_build_object(
    'status', 'ok',
    'ready_to_pay', v_remaining = 0,
    'delivery_fee', v_delivery_total,
    'seller_items_subtotal', v_subtotal,
    'seller_commission', v_commission
  );
end;
$$;

create or replace function public.decline_seller_order_quote(
  p_order_id uuid,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
begin
  select role into v_role from public.account_roles where user_id = v_user_id;
  if v_role is distinct from 'seller' then
    raise exception using errcode = '42501', message = 'Only a seller can decline an order quote.';
  end if;

  update public.seller_order_confirmations
  set status = 'declined', note = left(coalesce(p_note, ''), 500), confirmed_at = now()
  where order_id = p_order_id and seller_user_id = v_user_id;

  if not found then
    raise exception using errcode = '42501', message = 'This order does not belong to your store.';
  end if;

  update public.orders
  set status = 'cancelled',
      payment_status = 'failed',
      cancellation_reason = left(coalesce(p_note, 'A seller could not fulfil this order.'), 500)
  where id = p_order_id and payment_status in ('unpaid', 'awaiting_seller', 'ready_to_pay');

  return jsonb_build_object('status', 'ok');
end;
$$;

-- Restrict direct table access while keeping the RPCs usable by authenticated users.
revoke all on function public.admin_get_payment_settings() from public, anon;
revoke all on function public.admin_update_payment_settings(bigint, numeric, text, text, text, text) from public, anon;
revoke all on function public.admin_get_earnings() from public, anon;
revoke all on function public.seller_get_bank_account() from public, anon;
revoke all on function public.seller_update_bank_account(text, text, text, text, text) from public, anon;
revoke all on function public.create_order_seller_confirmations() from public, anon, authenticated;
revoke all on function public.confirm_seller_order_quote(uuid, bigint, text) from public, anon;
revoke all on function public.decline_seller_order_quote(uuid, text) from public, anon;

grant execute on function public.admin_get_payment_settings() to authenticated;
grant execute on function public.admin_update_payment_settings(bigint, numeric, text, text, text, text) to authenticated;
grant execute on function public.admin_get_earnings() to authenticated;
grant execute on function public.seller_get_bank_account() to authenticated;
grant execute on function public.seller_update_bank_account(text, text, text, text, text) to authenticated;
grant execute on function public.confirm_seller_order_quote(uuid, bigint, text) to authenticated;
grant execute on function public.decline_seller_order_quote(uuid, text) to authenticated;

-- Server-side payment finalization (uses service role from Next.js API routes only).
create or replace function public.finalize_order_payment(
  p_order_id uuid,
  p_reference text,
  p_channel text,
  p_gateway_fee bigint default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings record;
  v_commission_percent numeric;
  v_total_delivery bigint;
  v_gross bigint;
  v_service_fee bigint;
  v_commission_total bigint := 0;
  v_payout_total bigint := 0;
  v_confirmation record;
  v_seller_commission bigint;
  v_seller_payout bigint;
begin
  select * into v_settings from public.payment_settings where id;
  select coalesce(sum(delivery_fee), 0) into v_total_delivery
  from public.seller_order_confirmations
  where order_id = p_order_id and status = 'confirmed';

  select o.items_subtotal into v_gross from public.orders o where o.id = p_order_id;
  if not found then
    raise exception using errcode = '22023', message = 'Order not found.';
  end if;

  v_service_fee := coalesce(v_settings.customer_service_fee, 200);
  v_commission_percent := coalesce(v_settings.seller_commission_percent, 5);

  for v_confirmation in
    select * from public.seller_order_confirmations
    where order_id = p_order_id and status = 'confirmed'
  loop
    v_seller_commission := floor(v_confirmation.items_subtotal * v_commission_percent / 100)::bigint;
    v_seller_payout := greatest(0, v_confirmation.items_subtotal - v_seller_commission + v_confirmation.delivery_fee);
    v_commission_total := v_commission_total + v_seller_commission;
    v_payout_total := v_payout_total + v_seller_payout;
  end loop;

  update public.orders
  set service_fee = v_service_fee,
      delivery_fee = v_total_delivery,
      commission_total = v_commission_total,
      seller_payout_total = v_payout_total,
      gateway_fee = greatest(0, coalesce(p_gateway_fee, 0)),
      total_amount = v_gross + v_total_delivery + v_service_fee,
      payment_amount = (v_gross + v_total_delivery + v_service_fee) * 100,
      status = 'confirmed',
      payment_status = 'paid',
      paystack_reference = p_reference,
      payment_channel = coalesce(p_channel, ''),
      paid_at = now()
  where id = p_order_id
    and payment_status in ('awaiting_seller', 'ready_to_pay', 'unpaid', 'failed');

  return jsonb_build_object(
    'status', 'ok',
    'items_subtotal', v_gross,
    'service_fee', v_service_fee,
    'delivery_fee', v_total_delivery,
    'total_amount', v_gross + v_total_delivery + v_service_fee,
    'commission_total', v_commission_total,
    'seller_payout_total', v_payout_total
  );
end;
$$;

create or replace function public.mark_order_refunded(
  p_order_id uuid,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.orders
  set status = 'cancelled',
      payment_status = 'refunded',
      refunded_at = now(),
      cancellation_reason = left(coalesce(p_reason, 'Refunded by administrator.'), 500)
  where id = p_order_id and payment_status = 'paid';

  if not found then
    raise exception using errcode = '22023', message = 'Only a paid order can be marked refunded.';
  end if;

  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function public.finalize_order_payment(uuid, text, text, bigint) from public, anon, authenticated;
revoke all on function public.mark_order_refunded(uuid, text) from public, anon, authenticated;

-- Expose payment breakdown through the existing customer order reader.
create or replace function public.get_customer_order(p_receipt_token uuid)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', o.id,
    'order_number', o.order_number,
    'customer_name', o.customer_name,
    'customer_phone', o.customer_phone,
    'customer_email', o.customer_email,
    'delivery_address', o.delivery_address,
    'items_subtotal', o.items_subtotal,
    'delivery_fee', o.delivery_fee,
    'service_fee', o.service_fee,
    'commission_total', o.commission_total,
    'seller_payout_total', o.seller_payout_total,
    'gateway_fee', o.gateway_fee,
    'total_amount', o.total_amount,
    'status', o.status,
    'payment_status', o.payment_status,
    'paystack_reference', o.paystack_reference,
    'cancellation_reason', o.cancellation_reason,
    'paid_at', o.paid_at,
    'created_at', o.created_at,
    'items', coalesce(
      jsonb_agg(jsonb_build_object(
        'product_name', oi.product_name,
        'product_description', oi.product_description,
        'product_image', oi.product_image,
        'category_label', oi.category_label,
        'seller_name', oi.seller_name,
        'seller_location', oi.seller_location,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price,
        'line_total', oi.line_total
      ) order by oi.product_name),
      '[]'::jsonb
    )
  )
  from public.orders o
  left join public.order_items oi on oi.order_id = o.id
  where o.receipt_token = p_receipt_token
    and o.customer_id = (select auth.uid())
  group by o.id;
$$;

revoke all on function public.get_customer_order(uuid) from public, anon;
grant execute on function public.get_customer_order(uuid) to authenticated;

-- Expose seller-specific quote and payout figures through the existing seller order reader.
create or replace function public.get_seller_orders()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(order_json order by created_at desc),
    '[]'::jsonb
  )
  from (
    select
      o.created_at,
      jsonb_build_object(
        'id', o.id,
        'order_number', o.order_number,
        'status', o.status,
        'payment_status', o.payment_status,
        'created_at', o.created_at,
        'customer_name', o.customer_name,
        'customer_phone', o.customer_phone,
        'customer_email', o.customer_email,
        'delivery_address', o.delivery_address,
        'service_fee', o.service_fee,
        'total_amount', o.total_amount,
        'quote', (
          select jsonb_build_object(
            'status', q.status,
            'items_subtotal', q.items_subtotal,
            'delivery_fee', q.delivery_fee,
            'commission', (
              select coalesce(sum(oi.seller_commission), 0)
              from public.order_items oi
              join public.sellers s3 on s3.id = oi.seller_id
              where oi.order_id = o.id and s3.seller_user_id = (select auth.uid())
            ),
            'payout', (
              select coalesce(sum(oi.seller_payout), 0)
              from public.order_items oi
              join public.sellers s3 on s3.id = oi.seller_id
              where oi.order_id = o.id and s3.seller_user_id = (select auth.uid())
            ),
            'note', q.note,
            'confirmed_at', q.confirmed_at
          )
          from public.seller_order_confirmations q
          where q.order_id = o.id and q.seller_user_id = (select auth.uid())
          limit 1
        ),
        'items', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', oi.id,
              'product_name', oi.product_name,
              'product_image', oi.product_image,
              'quantity', oi.quantity,
              'unit_price', oi.unit_price,
              'line_total', oi.line_total,
              'seller_status', oi.seller_status,
              'seller_commission', oi.seller_commission,
              'seller_payout', oi.seller_payout
            )
            order by oi.product_name
          )
          from public.order_items oi
          join public.sellers s2 on s2.id = oi.seller_id
          where oi.order_id = o.id
            and s2.seller_user_id = (select auth.uid())
        ), '[]'::jsonb)
      ) as order_json
    from public.orders o
    where exists (
      select 1
      from public.order_items oi
      join public.sellers s on s.id = oi.seller_id
      where oi.order_id = o.id
        and s.seller_user_id = (select auth.uid())
    )
  ) orders;
$$;

revoke all on function public.get_seller_orders() from public, anon;
grant execute on function public.get_seller_orders() to authenticated;
