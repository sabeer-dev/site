-- Flutterwave alternative, cash-on-delivery toggle, and verified gateway finalization.
-- Run after order-workflow.sql and bank-transfer.sql.
-- Secrets (FLUTTERWAVE_SECRET_KEY, FLUTTERWAVE_SECRET_HASH) are server-only Vercel env vars.

alter table public.orders
  add column if not exists flutterwave_reference text not null default '' check (char_length(flutterwave_reference) <= 120);

alter table public.payment_settings
  add column if not exists cod_enabled boolean not null default false,
  add column if not exists cod_instructions text not null default 'Pay the courier in cash when your order is delivered.' check (char_length(cod_instructions) <= 1000);

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'fulfilled', 'cancelled', 'rejected'));

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('unpaid', 'awaiting_seller', 'ready_to_pay', 'pending_verification', 'cod_pending', 'paid', 'refunded', 'failed'));

-- Customer opts into cash on delivery only after seller confirmations and when admin enabled it.
create or replace function public.request_cod_payment(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_settings public.payment_settings;
  v_confirmations integer;
  v_total_amount numeric(14,2);
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Please sign in before choosing cash on delivery.';
  end if;
  if not public.is_admin() then
    select * into v_settings from public.payment_settings where id = true;
    if coalesce(v_settings.cod_enabled, false) is not true then
      raise exception using errcode = '22023', message = 'Cash on delivery is not currently enabled.';
    end if;
  end if;

  select * into v_order from public.orders where id = p_order_id and customer_id = v_user_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'Order not found or access denied.';
  end if;
  if v_order.status in ('cancelled', 'rejected', 'completed', 'fulfilled') or v_order.payment_status in ('paid', 'refunded', 'pending_verification') then
    raise exception using errcode = '22023', message = 'This order is no longer awaiting payment.';
  end if;

  select count(*) into v_confirmations
  from public.seller_order_confirmations
  where order_id = p_order_id and status = 'confirmed';
  if v_confirmations = 0 then
    raise exception using errcode = '22023', message = 'Sellers must confirm availability, price and delivery fee first.';
  end if;

  v_total_amount := coalesce(v_order.total_amount, 0);
  if v_total_amount <= 0 then
    raise exception using errcode = '22023', message = 'The order total is not ready yet.';
  end if;

  update public.orders
  set payment_status = 'cod_pending',
      payment_channel = 'cash_on_delivery',
      paystack_reference = coalesce(nullif(paystack_reference, ''), v_order.order_number)
  where id = p_order_id;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_user_id,
    (select email from auth.users where id = v_user_id),
    'platform',
    'cod_requested',
    jsonb_build_object('order_number', v_order.order_number, 'payment_status', v_order.payment_status),
    jsonb_build_object('order_number', v_order.order_number, 'amount', v_total_amount)
  );

  insert into public.notifications (user_id, type, title, body)
  select au.id, 'order', 'Cash on delivery selected',
    'Order ' || v_order.order_number || ' will be paid in cash on delivery. Confirm receipt once cash is collected.'
  from public.admin_users adm join auth.users au on lower(au.email) = lower(adm.email);

  return jsonb_build_object('status', 'cod_pending', 'order_id', p_order_id, 'amount', v_total_amount);
end;
$$;

-- Admin confirms or rejects cash collected by the courier.
create or replace function public.admin_review_cod_payment(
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
  v_final_amount numeric(14,2);
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can confirm cash on delivery.';
  end if;
  if v_action not in ('verify', 'reject') then
    raise exception using errcode = '22023', message = 'Invalid review action.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;
  if v_order.payment_status <> 'cod_pending' then
    raise exception using errcode = '22023', message = 'This order is not awaiting cash-on-delivery confirmation.';
  end if;

  if v_action = 'verify' then
    update public.orders set payment_status = 'ready_to_pay' where id = p_order_id;
    perform public.finalize_order_payment(p_order_id, v_order.order_number, 'cash_on_delivery', 0);
    perform public.seller_credit_payout(p_order_id);
    select total_amount into v_final_amount from public.orders where id = p_order_id;
  else
    update public.orders set payment_status = 'failed' where id = p_order_id;
  end if;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_admin_id,
    (select email from auth.users where id = v_admin_id),
    'platform',
    case when v_action = 'verify' then 'cod_confirmed' else 'cod_rejected' end,
    jsonb_build_object('order_number', v_order.order_number, 'payment_status', v_order.payment_status),
    jsonb_build_object('order_number', v_order.order_number, 'note', v_note)
  );

  insert into public.notifications (user_id, type, title, body)
  values (
    v_order.customer_id,
    'order',
    case when v_action = 'verify' then 'Cash on delivery confirmed' else 'Cash on delivery not confirmed' end,
    case when v_action = 'verify'
      then 'Cash received for order ' || v_order.order_number || '. Thank you!'
      else 'Cash on delivery for order ' || v_order.order_number || ' could not be confirmed. ' || v_note
    end
  );

  return jsonb_build_object('status', case when v_action = 'verify' then 'paid' else 'failed' end, 'order_id', p_order_id);
end;
$$;

-- Atomically finalize a verified gateway payment (Paystack or Flutterwave).
-- Callable only by server-side service role (webhook/verify routes) or an administrator.
create or replace function public.verify_gateway_payment(
  p_order_id uuid,
  p_reference text,
  p_channel text,
  p_expected_amount numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
  v_reference text := btrim(coalesce(p_reference, ''));
  v_channel text := lower(btrim(coalesce(p_channel, 'paystack')));
  v_total numeric(14,2);
begin
  if auth.uid() is null and auth.role() <> 'service_role' then
    raise exception using errcode = '42501', message = 'Server verification is required.';
  end if;
  if auth.uid() is not null and not public.is_admin() and auth.role() <> 'service_role' then
    raise exception using errcode = '42501', message = 'Administrator or server access required.';
  end if;
  if v_reference = '' then
    raise exception using errcode = '22023', message = 'A payment reference is required.';
  end if;
  if v_channel not in ('paystack', 'flutterwave') then
    raise exception using errcode = '22023', message = 'Unsupported payment channel.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;

  if v_order.payment_status = 'paid' then
    if v_order.paystack_reference = v_reference then
      return jsonb_build_object('status', 'ok', 'already_paid', true, 'order_id', p_order_id);
    end if;
    raise exception using errcode = '22023', message = 'Order is already paid with another reference.';
  end if;
  if v_order.status in ('cancelled', 'rejected') or v_order.payment_status = 'refunded' then
    raise exception using errcode = '22023', message = 'Order is no longer payable.';
  end if;
  if v_order.payment_status not in ('awaiting_seller', 'ready_to_pay', 'unpaid', 'failed', 'pending_verification') then
    raise exception using errcode = '22023', message = 'Order is not awaiting gateway payment.';
  end if;

  -- Provider verification returns the amount in the smallest currency unit (kobo).
  if coalesce(p_expected_amount, 0) > 0 then
    update public.orders
    set service_fee = (select customer_service_fee from public.payment_settings where id),
        delivery_fee = (select coalesce(sum(delivery_fee), 0) from public.seller_order_confirmations where order_id = p_order_id and status = 'confirmed')
    where id = p_order_id;
    select items_subtotal + coalesce(delivery_fee, 0) + coalesce(service_fee, 200)
      into v_total from public.orders where id = p_order_id;
    if p_expected_amount <> v_total * 100 then
      raise exception using errcode = '22023', message = 'Verified payment amount does not match the order total.';
    end if;
  end if;

  update public.orders set payment_status = 'ready_to_pay' where id = p_order_id;
  perform public.finalize_order_payment(p_order_id, v_reference, v_channel, 0);
  if v_channel = 'flutterwave' then
    update public.orders set flutterwave_reference = v_reference where id = p_order_id;
  end if;
  perform public.seller_credit_payout(p_order_id);

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    auth.uid(),
    (select email from auth.users where id = auth.uid()),
    'platform',
    case when v_channel = 'flutterwave' then 'flutterwave_verified' else 'paystack_verified' end,
    jsonb_build_object('order_number', v_order.order_number, 'payment_status', v_order.payment_status),
    jsonb_build_object('order_number', v_order.order_number, 'reference', v_reference, 'channel', v_channel)
  );

  return jsonb_build_object('status', 'ok', 'already_paid', false, 'order_id', p_order_id);
end;
$$;

create or replace function public.admin_get_cod_orders()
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
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id,
      'order_number', o.order_number,
      'customer_name', o.customer_name,
      'customer_phone', o.customer_phone,
      'total_amount', o.total_amount,
      'delivery_address', o.delivery_address,
      'created_at', o.created_at
    ) order by o.created_at desc)
    from public.orders o where o.payment_status = 'cod_pending'
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_update_payment_options(
  p_cod_enabled boolean default false,
  p_cod_instructions text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
  v_before jsonb;
  v_after jsonb;
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  select to_jsonb(t) into v_before from public.payment_settings t where id = true;
  update public.payment_settings
  set cod_enabled = coalesce(p_cod_enabled, false),
      cod_instructions = left(btrim(coalesce(p_cod_instructions, '')), 1000),
      updated_by = v_admin_id,
      updated_at = now()
  where id = true
  returning to_jsonb(payment_settings) into v_after;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_admin_id,
    (select email from auth.users where id = v_admin_id),
    'platform',
    'update_payment_options',
    jsonb_build_object('cod_enabled', (v_before->>'cod_enabled')::boolean, 'cod_instructions', v_before->>'cod_instructions'),
    jsonb_build_object('cod_enabled', coalesce(p_cod_enabled, false), 'cod_instructions', left(btrim(coalesce(p_cod_instructions, '')), 1000))
  );

  return v_after;
end;
$$;

revoke all on function public.request_cod_payment(uuid) from public, anon;
revoke all on function public.admin_update_payment_options(boolean, text) from public, anon;
grant execute on function public.admin_update_payment_options(boolean, text) to authenticated;
revoke all on function public.admin_review_cod_payment(uuid, text, text) from public, anon;
revoke all on function public.verify_gateway_payment(uuid, text, text, numeric) from public, anon;
revoke all on function public.admin_get_cod_orders() from public, anon;
grant execute on function public.request_cod_payment(uuid) to authenticated;
grant execute on function public.admin_review_cod_payment(uuid, text, text) to authenticated;
grant execute on function public.verify_gateway_payment(uuid, text, text, numeric) to service_role;
grant execute on function public.admin_get_cod_orders() to authenticated;

notify pgrst, 'reload schema';
