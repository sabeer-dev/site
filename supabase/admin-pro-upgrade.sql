-- ============================================================================
-- HARVEST BASKET — ADMIN PRO UPGRADE (Phase 1: secure data + analytics layer)
-- Additive + idempotent. Does NOT change existing function behaviour or the
-- working admin/seller/customer flows. Every admin RPC is SECURITY DEFINER with
-- an is_admin() gate; sellers/customers cannot call them.
--
-- Run after the existing migrations (incl. service-role-grants.sql).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Generic admin audit log (payment_audit_log stays payment-specific)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text not null default '',
  action text not null,
  entity_type text not null default '',
  entity_id text not null default '',
  previous_value jsonb not null default '{}'::jsonb,
  new_value jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
create index if not exists admin_audit_log_entity_idx on public.admin_audit_log (entity_type, entity_id);

alter table public.admin_audit_log enable row level security;
revoke all on table public.admin_audit_log from public, anon, authenticated;

create or replace function public.admin_list_audit_log(
  p_limit integer default 100,
  p_entity_type text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc), '[]'::jsonb)
    from public.admin_audit_log a
    where (p_entity_type is null or a.entity_type = p_entity_type)
    limit greatest(1, least(500, coalesce(p_limit, 100)))
  );
end;
$$;

revoke all on function public.admin_list_audit_log(integer, text) from public, anon;
grant execute on function public.admin_list_audit_log(integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Product moderation
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists moderation_status text not null default 'approved'
    check (moderation_status in ('pending', 'approved', 'rejected', 'removed')),
  add column if not exists moderation_note text not null default '',
  add column if not exists moderated_by uuid references auth.users(id) on delete set null,
  add column if not exists moderated_at timestamptz;

create index if not exists products_moderation_idx on public.products (moderation_status);

create or replace function public.admin_set_product_moderation(
  p_product_id text,
  p_status text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_before public.products;
  v_status text := lower(btrim(coalesce(p_status, '')));
begin
  if v_admin is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  if v_status not in ('pending', 'approved', 'rejected', 'removed') then
    raise exception using errcode = '22023', message = 'Invalid product moderation status.';
  end if;

  select * into v_before from public.products where id = p_product_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Product not found.';
  end if;

  update public.products
     set moderation_status = v_status,
         moderation_note = left(btrim(coalesce(p_note, '')), 500),
         moderated_by = v_admin,
         moderated_at = now()
   where id = p_product_id;

  insert into public.admin_audit_log (actor_id, actor_email, action, entity_type, entity_id, previous_value, new_value)
  values (
    v_admin, v_email, 'product_moderation_' || v_status, 'product', p_product_id,
    jsonb_build_object('moderation_status', v_before.moderation_status, 'moderation_note', v_before.moderation_note),
    jsonb_build_object('moderation_status', v_status, 'moderation_note', left(btrim(coalesce(p_note, '')), 500))
  );

  return jsonb_build_object('status', 'ok', 'product_id', p_product_id, 'moderation_status', v_status);
end;
$$;

revoke all on function public.admin_set_product_moderation(text, text, text) from public, anon;
grant execute on function public.admin_set_product_moderation(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Customer restriction + extended customer list
-- ---------------------------------------------------------------------------
alter table public.customer_profiles
  add column if not exists status text not null default 'active'
    check (status in ('active', 'restricted', 'suspended')),
  add column if not exists restriction_reason text not null default '',
  add column if not exists restricted_by uuid references auth.users(id) on delete set null,
  add column if not exists restricted_at timestamptz;

create or replace function public.admin_list_customers()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', cp.user_id,
      'full_name', cp.full_name,
      'phone', cp.phone,
      'email', coalesce(u.email, ''),
      'created_at', cp.created_at,
      'order_count', (select count(*) from public.orders o where o.customer_id = cp.user_id),
      'status', cp.status,
      'restriction_reason', cp.restriction_reason,
      'restricted_at', cp.restricted_at
    ) order by cp.created_at desc), '[]'::jsonb)
    from public.customer_profiles cp
    left join auth.users u on u.id = cp.user_id
  );
end;
$$;

revoke all on function public.admin_list_customers() from public, anon;
grant execute on function public.admin_list_customers() to authenticated;

create or replace function public.admin_set_customer_status(
  p_user_id uuid,
  p_status text,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_before text;
  v_status text := lower(btrim(coalesce(p_status, '')));
begin
  if v_admin is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  if v_status not in ('active', 'restricted', 'suspended') then
    raise exception using errcode = '22023', message = 'Invalid customer status.';
  end if;

  select status into v_before from public.customer_profiles where user_id = p_user_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Customer profile not found.';
  end if;

  update public.customer_profiles
     set status = v_status,
         restriction_reason = case when v_status = 'active' then '' else left(btrim(coalesce(p_reason, '')), 500) end,
         restricted_by = case when v_status = 'active' then null else v_admin end,
         restricted_at = case when v_status = 'active' then null else now() end
   where user_id = p_user_id;

  insert into public.admin_audit_log (actor_id, actor_email, action, entity_type, entity_id, previous_value, new_value)
  values (
    v_admin, v_email, 'customer_' || v_status, 'customer', p_user_id::text,
    jsonb_build_object('status', v_before),
    jsonb_build_object('status', v_status, 'reason', left(btrim(coalesce(p_reason, '')), 500))
  );

  return jsonb_build_object('status', 'ok', 'user_id', p_user_id, 'customer_status', v_status);
end;
$$;

revoke all on function public.admin_set_customer_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_customer_status(uuid, text, text) to authenticated;

-- Block new orders from restricted/suspended customers (covers checkout + Buy Now).
create or replace function public.enforce_customer_not_restricted()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
begin
  select status into v_status from public.customer_profiles where user_id = new.customer_id;
  if v_status in ('restricted', 'suspended') then
    raise exception using errcode = '42501',
      message = 'This account is restricted from placing orders. Contact support if you believe this is a mistake.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_customer_not_restricted on public.orders;
create trigger trg_enforce_customer_not_restricted
before insert on public.orders
for each row execute function public.enforce_customer_not_restricted();

-- ---------------------------------------------------------------------------
-- 4. Reports / complaints (seller, product, order, user)
-- ---------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  reporter_email text not null default '',
  target_type text not null check (target_type in ('seller', 'product', 'order', 'user')),
  target_id text not null,
  reason text not null check (char_length(btrim(reason)) between 3 and 120),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  admin_note text not null default '',
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists reports_status_created_idx on public.reports (status, created_at desc);
create index if not exists reports_target_idx on public.reports (target_type, target_id);

alter table public.reports enable row level security;
revoke all on table public.reports from public, anon, authenticated;

create or replace function public.create_marketplace_report(
  p_target_type text,
  p_target_id text,
  p_reason text,
  p_details text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_type text := lower(btrim(coalesce(p_target_type, '')));
  v_id uuid;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'Please sign in to submit a report.';
  end if;
  if v_type not in ('seller', 'product', 'order', 'user') then
    raise exception using errcode = '22023', message = 'Invalid report target.';
  end if;
  if coalesce(p_target_id, '') = '' or char_length(btrim(p_reason)) < 3 then
    raise exception using errcode = '22023', message = 'Provide the reported item and a short reason.';
  end if;

  insert into public.reports (reporter_id, reporter_email, target_type, target_id, reason, details)
  values (v_user, v_email, v_type, btrim(p_target_id), btrim(p_reason), left(btrim(coalesce(p_details, '')), 2000))
  returning id into v_id;

  return jsonb_build_object('status', 'ok', 'report_id', v_id);
end;
$$;

revoke all on function public.create_marketplace_report(text, text, text, text) from public, anon;
grant execute on function public.create_marketplace_report(text, text, text, text) to authenticated;

create or replace function public.admin_list_reports(
  p_status text default null,
  p_limit integer default 200
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb)
    from public.reports r
    where (p_status is null or p_status = '' or r.status = p_status)
    limit greatest(1, least(500, coalesce(p_limit, 200)))
  );
end;
$$;

revoke all on function public.admin_list_reports(text, integer) from public, anon;
grant execute on function public.admin_list_reports(text, integer) to authenticated;

create or replace function public.admin_resolve_report(
  p_report_id uuid,
  p_status text,
  p_admin_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_status text := lower(btrim(coalesce(p_status, '')));
begin
  if v_admin is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  if v_status not in ('open', 'investigating', 'resolved', 'dismissed') then
    raise exception using errcode = '22023', message = 'Invalid report status.';
  end if;

  update public.reports
     set status = v_status,
         admin_note = left(btrim(coalesce(p_admin_note, '')), 1000),
         handled_by = v_admin,
         handled_at = now()
   where id = p_report_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Report not found.';
  end if;

  insert into public.admin_audit_log (actor_id, actor_email, action, entity_type, entity_id, new_value)
  values (v_admin, v_email, 'report_' || v_status, 'report', p_report_id::text,
    jsonb_build_object('status', v_status, 'note', left(btrim(coalesce(p_admin_note, '')), 1000)));

  return jsonb_build_object('status', 'ok', 'report_id', p_report_id, 'report_status', v_status);
end;
$$;

revoke all on function public.admin_resolve_report(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_report(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Announcements (public active read via RLS; admin via RPC)
-- ---------------------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  body text not null default '' check (char_length(body) <= 2000),
  level text not null default 'info' check (level in ('info', 'success', 'warning', 'urgent')),
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.announcements enable row level security;

drop policy if exists "Anyone reads active announcements" on public.announcements;
create policy "Anyone reads active announcements"
  on public.announcements for select
  to anon, authenticated
  using (
    is_active = true
    and starts_at <= now()
    and (ends_at is null or ends_at > now())
  );

grant select on public.announcements to anon, authenticated;
revoke all on table public.announcements from public;

create or replace function public.admin_list_announcements()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc), '[]'::jsonb)
    from public.announcements a
  );
end;
$$;

create or replace function public.admin_upsert_announcement(
  p_id uuid default null,
  p_title text default '',
  p_body text default '',
  p_level text default 'info',
  p_is_active boolean default true,
  p_starts_at timestamptz default now(),
  p_ends_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_level text := lower(btrim(coalesce(p_level, 'info')));
  v_id uuid := p_id;
begin
  if v_admin is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) < 2 then
    raise exception using errcode = '22023', message = 'Announcement title is required.';
  end if;
  if v_level not in ('info', 'success', 'warning', 'urgent') then
    v_level := 'info';
  end if;

  if v_id is null then
    insert into public.announcements (title, body, level, is_active, starts_at, ends_at, created_by)
    values (btrim(p_title), left(coalesce(p_body, ''), 2000), v_level, coalesce(p_is_active, true),
            coalesce(p_starts_at, now()), p_ends_at, v_admin)
    returning id into v_id;
  else
    update public.announcements
       set title = btrim(p_title),
           body = left(coalesce(p_body, ''), 2000),
           level = v_level,
           is_active = coalesce(p_is_active, true),
           starts_at = coalesce(p_starts_at, now()),
           ends_at = p_ends_at,
           updated_at = now()
     where id = v_id;
    if not found then raise exception using errcode = 'P0002', message = 'Announcement not found.'; end if;
  end if;

  insert into public.admin_audit_log (actor_id, actor_email, action, entity_type, entity_id, new_value)
  values (v_admin, v_email, 'announcement_saved', 'announcement', v_id::text,
    jsonb_build_object('title', btrim(p_title), 'level', v_level, 'active', coalesce(p_is_active, true)));

  return jsonb_build_object('status', 'ok', 'id', v_id);
end;
$$;

create or replace function public.admin_delete_announcement(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin uuid := auth.uid();
begin
  if v_admin is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  delete from public.announcements where id = p_id;
  return jsonb_build_object('status', 'ok', 'id', p_id);
end;
$$;

revoke all on function public.admin_list_announcements() from public, anon;
revoke all on function public.admin_upsert_announcement(uuid, text, text, text, boolean, timestamptz, timestamptz) from public, anon;
revoke all on function public.admin_delete_announcement(uuid) from public, anon;
grant execute on function public.admin_list_announcements() to authenticated;
grant execute on function public.admin_upsert_announcement(uuid, text, text, text, boolean, timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_delete_announcement(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Dashboard metrics + analytics (real records only)
-- ---------------------------------------------------------------------------
create index if not exists orders_paid_at_idx on public.orders (paid_at);

create or replace function public.admin_get_dashboard_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  select jsonb_build_object(
    'customers', (select count(*) from public.customer_profiles),
    'sellers', (select count(*) from public.seller_profiles),
    'approved_sellers', (select count(*) from public.seller_profiles where status = 'active'),
    'pending_sellers', (select count(*) from public.seller_profiles where status = 'pending_verification'),
    'rejected_sellers', (select count(*) from public.seller_profiles where status = 'rejected'),
    'suspended_sellers', (select count(*) from public.seller_profiles where status = 'suspended'),
    'products', (select count(*) from public.products),
    'pending_products', (select count(*) from public.products where moderation_status = 'pending'),
    'rejected_products', (select count(*) from public.products where moderation_status in ('rejected', 'removed')),
    'orders', (select count(*) from public.orders),
    'pending_orders', (select count(*) from public.orders where status = 'pending'),
    'completed_orders', (select count(*) from public.orders where status in ('completed', 'fulfilled')),
    'verified_payments', (select count(*) from public.orders where payment_status = 'paid'),
    'verified_revenue', (select coalesce(sum(total_amount), 0) from public.orders where payment_status = 'paid'),
    'pending_transfers', (select count(*) from public.payment_submissions where status = 'submitted'),
    'pending_withdrawals', (select count(*) from public.seller_withdrawal_requests where status = 'pending'),
    'open_reports', (select count(*) from public.reports where status in ('open', 'investigating')),
    'restricted_customers', (select count(*) from public.customer_profiles where status in ('restricted', 'suspended')),
    'recent_orders', (
      select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select id, order_number, customer_name, total_amount, status, payment_status, created_at
        from public.orders order by created_at desc limit 6
      ) x
    ),
    'recent_sellers', (
      select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select user_id, business_name, status, city, state, created_at
        from public.seller_profiles order by created_at desc limit 6
      ) x
    ),
    'recent_reports', (
      select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select id, target_type, target_id, reason, status, created_at
        from public.reports order by created_at desc limit 5
      ) x
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_get_dashboard_metrics() from public, anon;
grant execute on function public.admin_get_dashboard_metrics() to authenticated;

create or replace function public.admin_get_sales_daily(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_days int := greatest(7, least(365, coalesce(p_days, 30)));
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'day', d.day::date,
      'orders', coalesce(o.orders, 0),
      'revenue', coalesce(o.revenue, 0)
    ) order by d.day), '[]'::jsonb)
    from generate_series(current_date - (v_days - 1), current_date, interval '1 day') as d(day)
    left join (
      select date_trunc('day', paid_at)::date as day,
             count(*) as orders,
             coalesce(sum(total_amount), 0) as revenue
      from public.orders
      where payment_status = 'paid' and paid_at >= current_date - (v_days - 1)
      group by 1
    ) o on o.day = d.day::date
  );
end;
$$;

revoke all on function public.admin_get_sales_daily(integer) from public, anon;
grant execute on function public.admin_get_sales_daily(integer) to authenticated;

create or replace function public.admin_get_top_products(p_limit integer default 5)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', t.product_name,
      'quantity', t.qty,
      'revenue', t.revenue
    ) order by t.qty desc), '[]'::jsonb)
    from (
      select oi.product_name,
             sum(oi.quantity) as qty,
             coalesce(sum(oi.line_total), 0) as revenue
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where o.payment_status = 'paid'
      group by oi.product_name
      order by qty desc
      limit greatest(1, least(50, coalesce(p_limit, 5)))
    ) t
  );
end;
$$;

revoke all on function public.admin_get_top_products(integer) from public, anon;
grant execute on function public.admin_get_top_products(integer) to authenticated;

create or replace function public.admin_get_top_sellers(p_limit integer default 5)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', t.seller_name,
      'orders', t.orders,
      'revenue', t.revenue,
      'payout', t.payout
    ) order by t.revenue desc), '[]'::jsonb)
    from (
      select oi.seller_name,
             count(distinct oi.order_id) as orders,
             coalesce(sum(oi.line_total), 0) as revenue,
             coalesce(sum(oi.seller_payout), 0) as payout
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where o.payment_status = 'paid'
      group by oi.seller_name
      order by revenue desc
      limit greatest(1, least(50, coalesce(p_limit, 5)))
    ) t
  );
end;
$$;

revoke all on function public.admin_get_top_sellers(integer) from public, anon;
grant execute on function public.admin_get_top_sellers(integer) to authenticated;

create or replace function public.admin_get_growth_daily(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_days int := greatest(7, least(365, coalesce(p_days, 30)));
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'day', d.day::date,
      'customers', (select count(*) from public.customer_profiles c where c.created_at::date = d.day::date),
      'sellers', (select count(*) from public.seller_profiles s where s.created_at::date = d.day::date)
    ) order by d.day), '[]'::jsonb)
    from generate_series(current_date - (v_days - 1), current_date, interval '1 day') as d(day)
  );
end;
$$;

revoke all on function public.admin_get_growth_daily(integer) from public, anon;
grant execute on function public.admin_get_growth_daily(integer) to authenticated;

notify pgrst, 'reload schema';
