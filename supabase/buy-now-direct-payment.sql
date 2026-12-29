-- Buy Now / direct bank transfer / admin payment contacts upgrade.
-- Run after orders.sql, payments.sql, bank-transfer.sql, order-workflow.sql and marketplace-upgrade.sql.

alter table public.payment_settings
  add column if not exists payment_phone text not null default '',
  add column if not exists whatsapp_number text not null default '';

alter table public.orders
  add column if not exists customer_whatsapp text not null default '',
  add column if not exists delivery_state text not null default '',
  add column if not exists delivery_city text not null default '';

create or replace function public.admin_update_payment_contacts(
  p_payment_phone text,
  p_whatsapp_number text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_phone text := btrim(coalesce(p_payment_phone, ''));
  v_whatsapp text := btrim(coalesce(p_whatsapp_number, ''));
  v_before public.payment_settings;
  v_after public.payment_settings;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can update payment settings.';
  end if;
  if (v_phone <> '' and (char_length(v_phone) > 30 or v_phone !~ '^[0-9+() .-]{7,30}$'))
    or (v_whatsapp <> '' and (char_length(v_whatsapp) > 30 or v_whatsapp !~ '^[0-9+() .-]{7,30}$')) then
    raise exception using errcode = '22023', message = 'Enter a valid payment phone number and WhatsApp number.';
  end if;

  select * into v_before from public.payment_settings where id = true;

  update public.payment_settings
     set payment_phone = v_phone,
         whatsapp_number = v_whatsapp,
         updated_by = auth.uid(),
         updated_at = now()
   where id = true
   returning * into v_after;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    auth.uid(),
    coalesce((select email from auth.users where id = auth.uid()), ''),
    'platform',
    'update_payment_contacts',
    jsonb_build_object(
      'payment_phone', coalesce(v_before.payment_phone, ''),
      'whatsapp_number', coalesce(v_before.whatsapp_number, '')
    ),
    jsonb_build_object(
      'payment_phone', coalesce(v_after.payment_phone, ''),
      'whatsapp_number', coalesce(v_after.whatsapp_number, '')
    )
  );

  return to_jsonb(v_after);
end;
$$;

revoke all on function public.admin_update_payment_contacts(text, text) from public, anon;
grant execute on function public.admin_update_payment_contacts(text, text) to authenticated;


drop function if exists public.place_customer_order(text, text, text, text, jsonb);

create or replace function public.place_customer_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_delivery_address text,
  p_items jsonb,
  p_customer_whatsapp text default '',
  p_delivery_state text default '',
  p_delivery_city text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_input jsonb;
  v_product_id text;
  v_seller_id bigint;
  v_quantity integer;
  v_expected_price bigint;
  v_product_name text;
  v_product_description text;
  v_product_image text;
  v_category_label text;
  v_seller_name text;
  v_seller_location text;
  v_current_price bigint;
  v_subtotal bigint := 0;
  v_price_changed boolean := false;
  v_quotes jsonb := '[]'::jsonb;
  v_quote jsonb;
  v_order_id uuid;
  v_order_number text;
  v_receipt_token uuid;
  v_customer_whatsapp text := btrim(coalesce(p_customer_whatsapp, ''));
  v_delivery_state text := btrim(coalesce(p_delivery_state, ''));
  v_delivery_city text := btrim(coalesce(p_delivery_city, ''));
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'You must be signed in to place an order.';
  end if;

  if not exists (
    select 1
    from public.customer_profiles cp
    where cp.user_id = auth.uid()
  ) then
    raise exception using errcode = '42501', message = 'A customer profile is required to place an order.';
  end if;

  if char_length(btrim(coalesce(p_customer_name, ''))) not between 2 and 120
    or char_length(btrim(coalesce(p_customer_phone, ''))) not between 7 and 25
    or btrim(coalesce(p_customer_phone, '')) !~ '^[0-9+() .-]+$'
    or char_length(btrim(coalesce(p_customer_email, ''))) not between 3 and 254
    or btrim(coalesce(p_customer_email, '')) !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    or char_length(btrim(coalesce(p_delivery_address, ''))) not between 8 and 1000
    or (v_customer_whatsapp <> '' and (
      char_length(v_customer_whatsapp) not between 7 and 25
      or v_customer_whatsapp !~ '^[0-9+() .-]+$'
    ))
    or char_length(v_delivery_state) > 80
    or char_length(v_delivery_city) > 80 then
    raise exception using errcode = '22023', message = 'Please check the customer and delivery details.';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array'
    or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception using errcode = '22023', message = 'The order must contain between 1 and 50 items.';
  end if;

  for v_input in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_input) is distinct from 'object'
      or coalesce(v_input ->> 'product_id', '') = ''
      or coalesce(v_input ->> 'seller_id', '') !~ '^[1-9][0-9]{0,17}$'
      or coalesce(v_input ->> 'quantity', '') !~ '^[1-9][0-9]{0,2}$'
      or coalesce(v_input ->> 'price', '') !~ '^[1-9][0-9]{0,9}$' then
      raise exception using errcode = '22023', message = 'An order item is invalid. Review the cart and try again.';
    end if;

    v_product_id := btrim(v_input ->> 'product_id');
    v_seller_id := (v_input ->> 'seller_id')::bigint;
    v_quantity := (v_input ->> 'quantity')::integer;
    v_expected_price := (v_input ->> 'price')::bigint;

    select p.name, p.description, p.image, c.label, s.shop, s.location, s.price
      into v_product_name, v_product_description, v_product_image, v_category_label,
        v_seller_name, v_seller_location, v_current_price
      from public.sellers s
      join public.products p on p.id = s.product_id
      left join public.categories c on c.id = p.category_id
      where s.id = v_seller_id and p.id = v_product_id
      for share of s;

    if not found or v_current_price is null or v_current_price <= 0 then
      raise exception using errcode = '22023', message = 'A selected seller listing is no longer available.';
    end if;

    if v_current_price <> v_expected_price then
      v_price_changed := true;
    end if;

    v_subtotal := v_subtotal + (v_current_price * v_quantity);
    v_quotes := v_quotes || jsonb_build_array(jsonb_build_object(
      'product_id', v_product_id,
      'seller_id', v_seller_id,
      'product_name', v_product_name,
      'product_description', coalesce(v_product_description, ''),
      'product_image', coalesce(v_product_image, ''),
      'category_label', coalesce(v_category_label, ''),
      'seller_name', v_seller_name,
      'seller_location', v_seller_location,
      'quantity', v_quantity,
      'price', v_current_price
    ));
  end loop;

  if v_price_changed then
    return jsonb_build_object(
      'status', 'price_changed',
      'items_subtotal', v_subtotal,
      'items', v_quotes
    );
  end if;

  v_order_id := gen_random_uuid();
  v_order_number := 'HB-' || upper(replace(gen_random_uuid()::text, '-', ''));
  v_receipt_token := gen_random_uuid();

  insert into public.orders (
    id, customer_id, order_number, receipt_token, customer_name, customer_phone, customer_email,
    customer_whatsapp, delivery_address, delivery_state, delivery_city, items_subtotal, total_amount
  )
  values (
    v_order_id, auth.uid(), v_order_number, v_receipt_token, btrim(p_customer_name), btrim(p_customer_phone),
    btrim(p_customer_email), v_customer_whatsapp, btrim(p_delivery_address), v_delivery_state, v_delivery_city,
    v_subtotal, v_subtotal
  );

  for v_quote in select value from jsonb_array_elements(v_quotes)
  loop
    insert into public.order_items (
      order_id, product_id, seller_id, product_name, product_description, product_image,
      category_label, seller_name, seller_location, quantity, unit_price, line_total
    )
    values (
      v_order_id,
      v_quote ->> 'product_id',
      (v_quote ->> 'seller_id')::bigint,
      v_quote ->> 'product_name',
      v_quote ->> 'product_description',
      v_quote ->> 'product_image',
      v_quote ->> 'category_label',
      v_quote ->> 'seller_name',
      v_quote ->> 'seller_location',
      (v_quote ->> 'quantity')::integer,
      (v_quote ->> 'price')::bigint,
      (v_quote ->> 'price')::bigint * (v_quote ->> 'quantity')::integer
    );
  end loop;

  perform public.sync_order_seller_confirmations(v_order_id);

  return jsonb_build_object(
    'status', 'pending',
    'order_number', v_order_number,
    'receipt_token', v_receipt_token,
    'items_subtotal', v_subtotal,
    'total_amount', v_subtotal,
    'delivery_fee', null
  );
end;
$$;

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

create or replace function public.get_bank_transfer_checkout(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_settings public.payment_settings;
  v_submission public.payment_submissions;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Please sign in to view payment instructions.';
  end if;

  select * into v_order from public.orders where id = p_order_id and customer_id = v_user_id;
  if not found then
    raise exception using errcode = '42501', message = 'Order not found or access denied.';
  end if;

  select * into v_settings from public.payment_settings where id = true;

  select * into v_submission
  from public.payment_submissions
  where order_id = p_order_id
  order by submitted_at desc
  limit 1;

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_status', v_order.payment_status,
    'amount', coalesce(v_order.total_amount, 0),
    'service_fee', coalesce(v_order.service_fee, coalesce(v_settings.customer_service_fee, 200)),
    'delivery_fee', coalesce(v_order.delivery_fee, 0),
    'items_subtotal', coalesce(v_order.items_subtotal, v_order.total_amount, 0),
    'bank', jsonb_build_object(
      'enabled', coalesce(v_settings.bank_transfer_enabled, true),
      'bank_code', coalesce(v_settings.company_bank_code, ''),
      'bank_name', coalesce(v_settings.company_bank_name, ''),
      'account_name', coalesce(v_settings.company_account_name, ''),
      'account_number', coalesce(v_settings.company_account_number, ''),
      'payment_phone', coalesce(v_settings.payment_phone, ''),
      'whatsapp_number', coalesce(v_settings.whatsapp_number, ''),
      'instructions', coalesce(v_settings.bank_transfer_instructions, '')
    ),
    'submission', case when v_submission.id is null then null else jsonb_build_object(
      'id', v_submission.id,
      'status', v_submission.status,
      'transfer_reference', v_submission.transfer_reference,
      'receipt_path', v_submission.receipt_path,
      'submitted_at', v_submission.submitted_at,
      'review_note', v_submission.review_note
    ) end
  );
end;
$$;

revoke all on function public.place_customer_order(text, text, text, text, jsonb, text, text, text) from public, anon;
grant execute on function public.place_customer_order(text, text, text, text, jsonb, text, text, text) to authenticated;
revoke all on function public.get_customer_order(uuid) from public, anon;
grant execute on function public.get_customer_order(uuid) to authenticated;
revoke all on function public.admin_list_orders() from public, anon;
grant execute on function public.admin_list_orders() to authenticated;

notify pgrst, 'reload schema';
