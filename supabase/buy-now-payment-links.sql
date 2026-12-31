-- ============================================================================
-- Unique generated Paystack payment links for instant "Buy Now" checkout.
-- Harvest Basket — additive, idempotent migration.
--
-- Run AFTER (in this order):
--   schema.sql, seed.sql, admin.sql, customer-auth.sql, account-roles.sql,
--   marketplace-upgrade.sql, orders.sql, customer-dashboard.sql,
--   customer-features.sql, payments.sql, wallet.sql, bank-transfer.sql,
--   payment-methods.sql, order-workflow.sql, buy-now-direct-payment.sql,
--   messaging.sql, support-messaging.sql
--
-- What it adds:
--   1. payment_settings.buy_now_enabled / buy_now_delivery_fee
--   2. orders.checkout_mode ('quote' | 'buy_now'), orders.payment_token
--      (secret per-order payment-link token) and orders.paystack_authorization_url
--   3. create_buy_now_order(...)  — server-authoritative price + order creation
--   4. get_payment_link_order(uuid) — customer reader for the /pay/[token] page
--   5. admin_list_payment_links(int) — admin payment-link report
--   6. admin_update_buy_now_settings(bool, bigint) — admin fee/toggle
--   7. Recreates get_customer_order(uuid) with the new link fields so the
--      existing confirmation page can branch Buy Now orders to direct Paystack.
--
-- It does NOT change or delete existing products, customers, sellers, orders,
-- the quote workflow, wallet, or the split-payment initializer.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Instant Buy Now settings (flat delivery fee is set by the admin).
-- ---------------------------------------------------------------------------
alter table public.payment_settings
  add column if not exists buy_now_enabled boolean not null default true,
  add column if not exists buy_now_delivery_fee bigint not null default 0
    check (buy_now_delivery_fee between 0 and 1000000);

-- ---------------------------------------------------------------------------
-- 2. Order link fields.
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists checkout_mode text not null default 'quote'
    check (checkout_mode in ('quote', 'buy_now')),
  add column if not exists payment_token uuid,
  add column if not exists paystack_authorization_url text not null default '';

-- Backfill secret tokens for pre-existing orders, then enforce the constraint.
update public.orders
   set payment_token = gen_random_uuid()
 where payment_token is null;

alter table public.orders
  alter column payment_token set default gen_random_uuid();
alter table public.orders
  alter column payment_token set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'orders_payment_token_key'
  ) then
    alter table public.orders
      add constraint orders_payment_token_key unique (payment_token);
  end if;
end
$$;

create index if not exists orders_checkout_mode_created_idx
  on public.orders (checkout_mode, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. Create an instant Buy Now order.
--    The browser never supplies a price: the listing price is re-read from
--    public.sellers / public.products inside this security-definer function.
--    A confirmed seller_order_confirmations row is written up-front so the
--    existing finalize_order_payment / seller_credit_payout / admin earnings
--    pipeline (which keys off confirmed confirmations) works unchanged.
-- ---------------------------------------------------------------------------
drop function if exists public.create_buy_now_order(
  text, bigint, integer, text, text, text, text, text, text, text
);

create or replace function public.create_buy_now_order(
  p_product_id text,
  p_seller_id bigint,
  p_quantity integer,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_delivery_address text,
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
  v_user_id uuid := auth.uid();
  v_qty integer := greatest(1, least(999, coalesce(p_quantity, 1)));

  v_product_name text;
  v_product_description text;
  v_product_image text;
  v_category_label text;
  v_seller_name text;
  v_seller_location text;
  v_unit_price bigint;
  v_seller_user_id uuid;
  v_is_active boolean;

  v_buy_now_enabled boolean := true;
  v_delivery_fee bigint := 0;
  v_service_fee bigint := 200;
  v_commission_percent numeric(5,2) := 5.00;

  v_subtotal bigint;
  v_commission bigint;
  v_total bigint;
  v_payment_amount bigint;

  v_order_id uuid;
  v_order_number text;
  v_receipt_token uuid;
  v_payment_token uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to buy now.';
  end if;

  if not exists (
    select 1 from public.customer_profiles cp where cp.user_id = v_user_id
  ) then
    raise exception using errcode = '42501', message = 'A customer profile is required to place an order.';
  end if;

  if coalesce(p_product_id, '') = '' or p_seller_id is null or p_seller_id <= 0 then
    raise exception using errcode = '22023', message = 'Choose a valid product and seller.';
  end if;

  if char_length(btrim(coalesce(p_customer_name, ''))) not between 2 and 120
    or char_length(btrim(coalesce(p_customer_phone, ''))) not between 7 and 25
    or btrim(coalesce(p_customer_phone, '')) !~ '^[0-9+() .-]+$'
    or char_length(btrim(coalesce(p_customer_email, ''))) not between 3 and 254
    or btrim(coalesce(p_customer_email, '')) !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    or char_length(btrim(coalesce(p_delivery_address, ''))) not between 8 and 1000
    or (btrim(coalesce(p_customer_whatsapp, '')) <> '' and (
      char_length(btrim(p_customer_whatsapp)) not between 7 and 25
      or btrim(p_customer_whatsapp) !~ '^[0-9+() .-]+$'
    ))
    or char_length(btrim(coalesce(p_delivery_state, ''))) > 80
    or char_length(btrim(coalesce(p_delivery_city, ''))) > 80 then
    raise exception using errcode = '22023', message = 'Please check your name, phone, email and delivery details.';
  end if;

  -- Server-side price + seller lookup. The client-supplied price is ignored.
  select p.name, p.description, p.image, c.label,
         s.shop, s.location, s.price, s.seller_user_id, coalesce(s.is_active, true)
    into v_product_name, v_product_description, v_product_image, v_category_label,
         v_seller_name, v_seller_location, v_unit_price, v_seller_user_id, v_is_active
    from public.sellers s
    join public.products p on p.id = s.product_id
    left join public.categories c on c.id = p.category_id
   where s.id = p_seller_id
     and p.id = p_product_id
   for share of s;

  if not found or v_unit_price is null or v_unit_price <= 0 then
    raise exception using errcode = '22023', message = 'This product listing is no longer available.';
  end if;
  if v_is_active is not true then
    raise exception using errcode = '22023', message = 'This seller listing is currently unavailable.';
  end if;
  if v_seller_user_id is null then
    raise exception using errcode = '22023',
      message = 'This listing uses the request-quote checkout. Add it to cart and place the order from checkout.';
  end if;

  select coalesce(buy_now_enabled, true),
         coalesce(buy_now_delivery_fee, 0),
         coalesce(customer_service_fee, 200),
         coalesce(seller_commission_percent, 5.00)
    into v_buy_now_enabled, v_delivery_fee, v_service_fee, v_commission_percent
    from public.payment_settings
   where id = true;

  v_buy_now_enabled := coalesce(v_buy_now_enabled, true);
  v_delivery_fee := coalesce(v_delivery_fee, 0);
  v_service_fee := coalesce(v_service_fee, 200);
  v_commission_percent := coalesce(v_commission_percent, 5.00);

  if v_buy_now_enabled is not true then
    raise exception using errcode = '22023', message = 'Instant Buy Now checkout is currently disabled. Please use Add to Cart.';
  end if;

  v_subtotal := v_unit_price * v_qty;
  v_commission := floor(v_subtotal * v_commission_percent / 100)::bigint;
  v_total := v_subtotal + v_delivery_fee + v_service_fee;
  v_payment_amount := v_total * 100; -- Paystack amounts are in kobo.

  v_order_id := gen_random_uuid();
  v_order_number := 'HB-' || upper(replace(gen_random_uuid()::text, '-', ''));
  v_receipt_token := gen_random_uuid();
  v_payment_token := gen_random_uuid();

  insert into public.orders (
    id, customer_id, order_number, receipt_token, payment_token, checkout_mode,
    customer_name, customer_phone, customer_email, customer_whatsapp,
    delivery_address, delivery_state, delivery_city,
    items_subtotal, delivery_fee, service_fee, total_amount, payment_amount,
    status, payment_status
  ) values (
    v_order_id, v_user_id, v_order_number, v_receipt_token, v_payment_token, 'buy_now',
    btrim(p_customer_name), btrim(p_customer_phone), btrim(p_customer_email),
    btrim(coalesce(p_customer_whatsapp, '')),
    btrim(p_delivery_address), btrim(coalesce(p_delivery_state, '')),
    btrim(coalesce(p_delivery_city, '')),
    v_subtotal, v_delivery_fee, v_service_fee, v_total, v_payment_amount,
    'pending', 'ready_to_pay'
  );

  insert into public.order_items (
    order_id, product_id, seller_id, product_name, product_description, product_image,
    category_label, seller_name, seller_location, quantity, unit_price, line_total,
    seller_delivery_fee, seller_commission, seller_payout
  ) values (
    v_order_id, p_product_id, p_seller_id,
    v_product_name, coalesce(v_product_description, ''), coalesce(v_product_image, ''),
    coalesce(v_category_label, ''), v_seller_name, v_seller_location,
    v_qty, v_unit_price, v_subtotal,
    v_delivery_fee, v_commission, greatest(0, v_subtotal - v_commission)
  );

  -- Pre-confirmed quote so the shared payment finalization + wallet credit runs.
  insert into public.seller_order_confirmations (
    order_id, seller_user_id, items_subtotal, delivery_fee, status, note, confirmed_at
  ) values (
    v_order_id, v_seller_user_id, v_subtotal, v_delivery_fee,
    'confirmed', 'Instant Buy Now — delivery fee fixed at checkout', now()
  );

  return jsonb_build_object(
    'status', 'ready',
    'order_id', v_order_id,
    'order_number', v_order_number,
    'receipt_token', v_receipt_token,
    'payment_token', v_payment_token,
    'payment_path', '/pay/' || v_payment_token,
    'currency', 'NGN',
    'quantity', v_qty,
    'unit_price', v_unit_price,
    'items_subtotal', v_subtotal,
    'delivery_fee', v_delivery_fee,
    'service_fee', v_service_fee,
    'commission_total', v_commission,
    'total_amount', v_total,
    'payment_amount', v_payment_amount,
    'product_name', v_product_name,
    'product_image', coalesce(v_product_image, ''),
    'seller_name', v_seller_name,
    'seller_location', v_seller_location
  );
end;
$$;

revoke all on function public.create_buy_now_order(
  text, bigint, integer, text, text, text, text, text, text, text
) from public, anon;
grant execute on function public.create_buy_now_order(
  text, bigint, integer, text, text, text, text, text, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Customer reader for the secure /pay/[token] page.
-- ---------------------------------------------------------------------------
create or replace function public.get_payment_link_order(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', o.id,
    'order_number', o.order_number,
    'checkout_mode', o.checkout_mode,
    'payment_token', o.payment_token,
    'receipt_token', o.receipt_token,
    'customer_name', o.customer_name,
    'customer_phone', o.customer_phone,
    'customer_email', o.customer_email,
    'customer_whatsapp', coalesce(o.customer_whatsapp, ''),
    'delivery_address', o.delivery_address,
    'delivery_state', coalesce(o.delivery_state, ''),
    'delivery_city', coalesce(o.delivery_city, ''),
    'items_subtotal', o.items_subtotal,
    'delivery_fee', coalesce(o.delivery_fee, 0),
    'service_fee', o.service_fee,
    'commission_total', o.commission_total,
    'seller_payout_total', o.seller_payout_total,
    'total_amount', o.total_amount,
    'payment_amount', o.payment_amount,
    'currency', 'NGN',
    'status', o.status,
    'payment_status', o.payment_status,
    'paystack_reference', o.paystack_reference,
    'paystack_authorization_url', coalesce(o.paystack_authorization_url, ''),
    'paid_at', o.paid_at,
    'created_at', o.created_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_name', oi.product_name,
        'product_description', oi.product_description,
        'product_image', oi.product_image,
        'seller_name', oi.seller_name,
        'seller_location', oi.seller_location,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price,
        'line_total', oi.line_total
      ) order by oi.product_name)
      from public.order_items oi
      where oi.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where o.payment_token = p_token
    and o.customer_id = (select auth.uid());
$$;

revoke all on function public.get_payment_link_order(uuid) from public, anon;
grant execute on function public.get_payment_link_order(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Admin: generated payment-link report (customer, product/seller, refs,
--    amounts, payment + delivery status, commission and seller earnings).
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_payment_links(p_limit integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_limit integer := greatest(1, least(500, coalesce(p_limit, 200)));
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  return (
    select coalesce(jsonb_agg(link_row order by created_at desc), '[]'::jsonb)
    from (
      select
        o.id,
        o.order_number,
        o.checkout_mode,
        o.payment_token,
        o.receipt_token,
        o.paystack_reference,
        o.paystack_authorization_url,
        o.customer_name,
        o.customer_phone,
        o.customer_email,
        o.customer_whatsapp,
        o.delivery_address,
        o.delivery_state,
        o.delivery_city,
        o.status as delivery_status,
        o.payment_status,
        o.items_subtotal,
        o.delivery_fee,
        o.service_fee,
        o.commission_total,
        o.gateway_fee,
        o.seller_payout_total,
        o.total_amount,
        o.payment_amount,
        o.paid_at,
        o.created_at,
        (
          select coalesce(jsonb_agg(jsonb_build_object(
            'product_name', oi.product_name,
            'product_image', oi.product_image,
            'seller_name', oi.seller_name,
            'seller_location', oi.seller_location,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price,
            'line_total', oi.line_total,
            'seller_commission', oi.seller_commission,
            'seller_payout', oi.seller_payout
          ) order by oi.product_name), '[]'::jsonb)
          from public.order_items oi
          where oi.order_id = o.id
        ) as items
      from public.orders o
      where o.checkout_mode = 'buy_now'
      order by o.created_at desc
      limit v_limit
    ) link_row
  );
end;
$$;

revoke all on function public.admin_list_payment_links(integer) from public, anon;
grant execute on function public.admin_list_payment_links(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Admin: toggle instant Buy Now and set the flat delivery fee.
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_buy_now_settings(
  p_enabled boolean,
  p_delivery_fee bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
  v_before public.payment_settings;
  v_after public.payment_settings;
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can change Buy Now settings.';
  end if;
  if p_delivery_fee is null or p_delivery_fee < 0 or p_delivery_fee > 1000000 then
    raise exception using errcode = '22023', message = 'Enter a valid Buy Now delivery fee between 0 and 1,000,000.';
  end if;

  select * into v_before from public.payment_settings where id = true;

  update public.payment_settings
     set buy_now_enabled = coalesce(p_enabled, true),
         buy_now_delivery_fee = p_delivery_fee,
         updated_by = v_admin_id,
         updated_at = now()
   where id = true
  returning * into v_after;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_admin_id,
    coalesce((select email from auth.users where id = v_admin_id), ''),
    'platform',
    'update_buy_now_settings',
    jsonb_build_object(
      'buy_now_enabled', coalesce(v_before.buy_now_enabled, true),
      'buy_now_delivery_fee', coalesce(v_before.buy_now_delivery_fee, 0)
    ),
    jsonb_build_object(
      'buy_now_enabled', coalesce(v_after.buy_now_enabled, true),
      'buy_now_delivery_fee', v_after.buy_now_delivery_fee
    )
  );

  return jsonb_build_object(
    'buy_now_enabled', v_after.buy_now_enabled,
    'buy_now_delivery_fee', v_after.buy_now_delivery_fee
  );
end;
$$;

revoke all on function public.admin_update_buy_now_settings(boolean, bigint) from public, anon;
grant execute on function public.admin_update_buy_now_settings(boolean, bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Extend the existing customer order reader with link fields.
--    (The live definition is the buy-now-direct-payment.sql version; this
--    recreates it with the same signature and the extra columns.)
-- ---------------------------------------------------------------------------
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
    'checkout_mode', o.checkout_mode,
    'payment_token', o.payment_token,
    'paystack_authorization_url', coalesce(o.paystack_authorization_url, ''),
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
    'payment_amount', o.payment_amount,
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

revoke all on function public.get_customer_order(uuid) from public, anon;
grant execute on function public.get_customer_order(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Expose checkout_mode to the seller order reader so the seller dashboard
--    can keep instant Buy Now quotes read-only (sellers must not change the
--    locked amount, delivery fee or payment status).
-- ---------------------------------------------------------------------------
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
        'checkout_mode', o.checkout_mode,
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

notify pgrst, 'reload schema';
