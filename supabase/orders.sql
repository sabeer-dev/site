-- Customer order storage and secure order RPCs.
-- Run after schema.sql, seed.sql, admin.sql, customer-auth.sql, and account-roles.sql.

alter table public.products
  add column if not exists description text not null default '';

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users (id) on delete set null default auth.uid(),
  order_number text not null unique,
  receipt_token uuid not null unique,
  customer_name text not null check (char_length(btrim(customer_name)) between 2 and 120),
  customer_phone text not null check (char_length(btrim(customer_phone)) between 7 and 25),
  customer_email text not null check (char_length(btrim(customer_email)) between 3 and 254),
  customer_whatsapp text not null default '',
  delivery_address text not null check (char_length(btrim(delivery_address)) between 8 and 1000),
  delivery_state text not null default '',
  delivery_city text not null default '',
  items_subtotal bigint not null check (items_subtotal > 0),
  delivery_fee bigint check (delivery_fee is null or delivery_fee >= 0),
  total_amount bigint not null check (total_amount > 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'fulfilled', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists customer_whatsapp text not null default '',
  add column if not exists delivery_state text not null default '',
  add column if not exists delivery_city text not null default '';

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id text references public.products (id) on delete set null,
  seller_id bigint references public.sellers (id) on delete set null,
  product_name text not null,
  product_description text not null default '',
  product_image text not null default '',
  category_label text not null default '',
  seller_name text not null,
  seller_location text not null,
  quantity integer not null check (quantity between 1 and 999),
  unit_price bigint not null check (unit_price > 0),
  line_total bigint not null check (line_total = unit_price * quantity)
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists order_items_order_id_idx on public.order_items (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on table public.orders, public.order_items from public, anon, authenticated;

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

create or replace function public.get_customer_order(p_receipt_token uuid)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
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
    'total_amount', o.total_amount,
    'status', o.status,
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

revoke all on function public.place_customer_order(text, text, text, text, jsonb, text, text, text) from public;
revoke all on function public.get_customer_order(uuid) from public;
revoke all on function public.place_customer_order(text, text, text, text, jsonb, text, text, text) from anon;
revoke all on function public.get_customer_order(uuid) from anon;
grant execute on function public.place_customer_order(text, text, text, text, jsonb, text, text, text) to authenticated;
grant execute on function public.get_customer_order(uuid) to authenticated;
