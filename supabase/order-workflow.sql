-- Full order lifecycle: confirmed -> processing -> shipped -> delivered -> completed,
-- plus cancelled, rejected, tracking events, and refund requests.
-- Run after orders.sql, payments.sql, admin.sql, wallet.sql and bank-transfer.sql.

alter table public.orders
  add column if not exists tracking_number text not null default '' check (char_length(tracking_number) <= 120),
  add column if not exists carrier text not null default '' check (char_length(carrier) <= 120),
  add column if not exists refund_requested_at timestamptz,
  add column if not exists refund_reason text not null default '' check (char_length(refund_reason) <= 1000),
  add column if not exists rejection_reason text not null default '' check (char_length(rejection_reason) <= 1000);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null,
  note text not null default '' check (char_length(note) <= 1000),
  tracking_number text not null default '' check (char_length(tracking_number) <= 120),
  actor_id uuid references auth.users (id) on delete set null,
  actor_role text not null default 'system' check (actor_role in ('system', 'customer', 'seller', 'admin')),
  created_at timestamptz not null default now()
);

create index if not exists order_events_order_created_idx on public.order_events (order_id, created_at desc);
alter table public.order_events enable row level security;
revoke all on public.order_events from public, anon, authenticated;

drop policy if exists "Order participants read events" on public.order_events;
create policy "Order participants read events" on public.order_events
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()))
    or exists (
      select 1 from public.order_items oi
      join public.sellers s on s.id = oi.seller_id
      where oi.order_id = order_events.order_id and s.seller_user_id = (select auth.uid())
    )
  );

create or replace function public.log_order_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := 'system';
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  if v_uid is not null then
    v_role := case
      when public.is_admin() then 'admin'
      when exists (select 1 from public.account_roles r where r.user_id = v_uid and r.role = 'seller') then 'seller'
      when new.customer_id = v_uid then 'customer'
      else 'system'
    end;
  end if;

  insert into public.order_events (order_id, status, note, tracking_number, actor_id, actor_role)
  values (
    new.id,
    new.status,
    left(coalesce(current_setting('hb.order_event_note', true), ''), 1000),
    coalesce(new.tracking_number, ''),
    v_uid,
    v_role
  );

  return new;
end;
$$;

revoke all on function public.log_order_event() from public, anon, authenticated;
drop trigger if exists log_order_event on public.orders;
create trigger log_order_event
  after insert or update of status, tracking_number on public.orders
  for each row execute function public.log_order_event();

drop function if exists public.admin_set_order_status(uuid, text);

create or replace function public.admin_set_order_status(
  p_order_id uuid,
  p_status text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
  v_order public.orders;
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_normalized text := case when v_status = 'fulfilled' then 'completed' else v_status end;
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  if v_normalized not in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'rejected') then
    raise exception using errcode = '22023', message = 'Choose a valid order status.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;

  if v_normalized in ('processing', 'shipped', 'delivered', 'completed') and v_order.payment_status <> 'paid' then
    raise exception using errcode = '22023', message = 'Confirm the payment before moving this order to fulfilment.';
  end if;
  if v_normalized = 'rejected' and v_order.payment_status = 'paid' then
    raise exception using errcode = '22023', message = 'A paid order cannot be rejected. Use refund or cancellation instead.';
  end if;

  perform set_config('hb.order_event_note', left(coalesce(btrim(p_note), ''), 1000), true);
  update public.orders
  set status = v_normalized,
      rejection_reason = case when v_normalized = 'rejected' then left(coalesce(btrim(p_note), ''), 1000) else rejection_reason end
  where id = p_order_id;

  if v_normalized = 'cancelled' and v_order.payment_status in ('unpaid', 'awaiting_seller', 'ready_to_pay', 'pending_verification') then
    update public.orders set payment_status = 'failed' where id = p_order_id;
  end if;

  return jsonb_build_object('status', 'ok', 'order_status', v_normalized);
end;
$$;

create or replace function public.admin_set_order_tracking(
  p_order_id uuid,
  p_tracking_number text,
  p_carrier text default '',
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_admin_id uuid := auth.uid();
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  update public.orders
  set tracking_number = left(btrim(coalesce(p_tracking_number, '')), 120),
      carrier = left(btrim(coalesce(p_carrier, '')), 120)
  where id = p_order_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;

  perform set_config('hb.order_event_note', left(coalesce(btrim(p_note), ''), 1000), true);
  insert into public.order_events (order_id, status, note, tracking_number, actor_id, actor_role)
  select id, status, left(coalesce(btrim(p_note), 'Tracking details updated.'), 1000), tracking_number, v_admin_id, 'admin'
  from public.orders where id = p_order_id;

  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function public.request_order_refund(
  p_order_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_reason text := left(btrim(coalesce(p_reason, '')), 1000);
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to request a refund.';
  end if;
  if char_length(v_reason) < 10 then
    raise exception using errcode = '22023', message = 'Describe the issue in at least 10 characters.';
  end if;

  select * into v_order from public.orders where id = p_order_id and customer_id = v_user_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'Order not found.';
  end if;
  if v_order.payment_status <> 'paid' then
    raise exception using errcode = '22023', message = 'Only paid orders can be refunded.';
  end if;
  if v_order.refund_requested_at is not null or v_order.payment_status = 'refunded' then
    raise exception using errcode = '22023', message = 'A refund request already exists for this order.';
  end if;

  update public.orders
  set refund_requested_at = now(), refund_reason = v_reason
  where id = p_order_id;

  insert into public.order_events (order_id, status, note, actor_id, actor_role)
  values (p_order_id, v_order.status, 'Refund requested: ' || v_reason, v_user_id, 'customer');

  insert into public.notifications (user_id, type, title, body)
  select au.id, 'order', 'Refund request', 'Refund requested for ' || v_order.order_number || ': ' || v_reason
  from public.admin_users adm join auth.users au on lower(au.email) = lower(adm.email);

  return jsonb_build_object('status', 'requested');
end;
$$;

create or replace function public.admin_resolve_refund_request(
  p_order_id uuid,
  p_action text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
  v_order public.orders;
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_note text := left(btrim(coalesce(p_note, '')), 1000);
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;
  if v_action not in ('approve', 'reject') then
    raise exception using errcode = '22023', message = 'Invalid refund action.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;
  if v_order.refund_requested_at is null then
    raise exception using errcode = '22023', message = 'There is no open refund request for this order.';
  end if;

  if v_action = 'approve' then
    if v_order.payment_status <> 'paid' then
      raise exception using errcode = '22023', message = 'Only a paid order can be refunded.';
    end if;
    perform public.mark_order_refunded(p_order_id, v_note);

    -- Reverse any seller earnings credited for this order, or create a negative adjustment if already withdrawn.
    insert into public.seller_wallet_transactions (seller_user_id, order_id, type, amount, status, reference, note)
    select w.seller_user_id, p_order_id, 'adjustment', -w.amount,
      case when w.status = 'paid' then 'paid' else 'rejected' end,
      v_order.order_number,
      'Refund reversal for ' || v_order.order_number
    from public.seller_wallet_transactions w
    where w.order_id = p_order_id and w.type = 'earning' and w.status in ('pending', 'available', 'paid');

    update public.seller_wallet_transactions
    set status = 'rejected', updated_at = now()
    where order_id = p_order_id and type = 'earning' and status in ('pending', 'available');

    insert into public.order_events (order_id, status, note, actor_id, actor_role)
    values (p_order_id, v_order.status, 'Refund approved: ' || case when v_note = '' then 'Refunded to customer' else v_note end, v_admin_id, 'admin');
  else
    if v_note = '' then
      raise exception using errcode = '22023', message = 'Provide a reason for rejecting the refund request.';
    end if;
    insert into public.order_events (order_id, status, note, actor_id, actor_role)
    values (p_order_id, v_order.status, 'Refund declined: ' || v_note, v_admin_id, 'admin');
  end if;

  update public.orders set refund_requested_at = null, refund_reason = '' where id = p_order_id;

  insert into public.notifications (user_id, type, title, body)
  values (
    v_order.customer_id,
    'order',
    case when v_action = 'approve' then 'Refund approved' else 'Refund request declined' end,
    case when v_action = 'approve'
      then 'Your refund for ' || v_order.order_number || ' has been processed.'
      else 'Your refund request for ' || v_order.order_number || ' was declined: ' || v_note
    end
  );

  return jsonb_build_object('status', case when v_action = 'approve' then 'refunded' else 'declined' end);
end;
$$;

create or replace function public.get_order_timeline(p_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_allowed boolean;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to view order tracking.';
  end if;

  select (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = p_order_id and o.customer_id = v_user_id)
    or exists (
      select 1 from public.order_items oi join public.sellers s on s.id = oi.seller_id
      where oi.order_id = p_order_id and s.seller_user_id = v_user_id
    )
  ) into v_allowed;

  if not v_allowed then
    raise exception using errcode = '42501', message = 'Order not found or access denied.';
  end if;

  return jsonb_build_object(
    'order_id', p_order_id,
    'status', (select status from public.orders where id = p_order_id),
    'payment_status', (select payment_status from public.orders where id = p_order_id),
    'tracking_number', (select tracking_number from public.orders where id = p_order_id),
    'carrier', (select carrier from public.orders where id = p_order_id),
    'refund_requested_at', (select refund_requested_at from public.orders where id = p_order_id),
    'refund_reason', (select refund_reason from public.orders where id = p_order_id),
    'events', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.created_at desc)
      from (select id, status, note, tracking_number, actor_role, created_at
            from public.order_events where order_id = p_order_id
            order by created_at desc limit 100) e
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_set_order_status(uuid, text, text) from public, anon;
revoke all on function public.admin_set_order_tracking(uuid, text, text, text) from public, anon;
revoke all on function public.request_order_refund(uuid, text) from public, anon;
revoke all on function public.admin_resolve_refund_request(uuid, text, text) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text, text) to authenticated;
grant execute on function public.admin_set_order_tracking(uuid, text, text, text) to authenticated;
grant execute on function public.request_order_refund(uuid, text) to authenticated;
grant execute on function public.admin_resolve_refund_request(uuid, text, text) to authenticated;
grant execute on function public.get_order_timeline(uuid) to authenticated;

-- Expose lifecycle fields in the existing order read functions.
create or replace function public.admin_list_orders()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id,
      'order_number', o.order_number,
      'customer_name', o.customer_name,
      'customer_phone', o.customer_phone,
      'customer_email', o.customer_email,
      'customer_whatsapp', coalesce(o.customer_whatsapp, ''),
      'delivery_address', o.delivery_address,
      'delivery_state', coalesce(o.delivery_state, ''),
      'delivery_city', coalesce(o.delivery_city, ''),
      'status', o.status,
      'payment_status', o.payment_status,
      'tracking_number', o.tracking_number,
      'carrier', o.carrier,
      'refund_requested_at', o.refund_requested_at,
      'refund_reason', o.refund_reason,
      'total_amount', o.total_amount,
      'created_at', o.created_at,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'product_name', oi.product_name,
          'seller_name', oi.seller_name,
          'quantity', oi.quantity,
          'unit_price', oi.unit_price,
          'line_total', oi.line_total
        ) order by oi.product_name)
        from public.order_items oi
        where oi.order_id = o.id
      ), '[]'::jsonb)
    ) order by o.created_at desc), '[]'::jsonb)
    from public.orders o
  );
end;
$$;

create or replace function public.get_customer_order(p_receipt_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', o.id,
    'order_number', o.order_number,
    'customer_name', o.customer_name,
    'customer_phone', o.customer_phone,
    'customer_email', o.customer_email,
    'customer_whatsapp', coalesce(o.customer_whatsapp, ''),
    'delivery_address', o.delivery_address,
    'delivery_state', coalesce(o.delivery_state, ''),
    'delivery_city', coalesce(o.delivery_city, ''),
    'items_subtotal', o.items_subtotal,
    'delivery_fee', o.delivery_fee,
    'service_fee', o.service_fee,
    'commission_total', o.commission_total,
    'seller_payout_total', o.seller_payout_total,
    'gateway_fee', o.gateway_fee,
    'total_amount', o.total_amount,
    'status', o.status,
    'payment_status', o.payment_status,
    'tracking_number', o.tracking_number,
    'carrier', o.carrier,
    'refund_requested_at', o.refund_requested_at,
    'refund_reason', o.refund_reason,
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

revoke all on function public.admin_list_orders() from public, anon;
grant execute on function public.admin_list_orders() to authenticated;
grant execute on function public.get_customer_order(uuid) to authenticated;

notify pgrst, 'reload schema';
