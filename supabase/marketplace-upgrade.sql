-- Harvest Basket marketplace upgrade
-- Additive, idempotent migration. Run AFTER:
--   schema.sql, seed.sql, admin.sql, customer-auth.sql,
--   customer-dashboard.sql, orders.sql, customer-features.sql, account-roles.sql
--
-- This migration does not delete or recreate existing tables or records.
-- It adds seller-owned catalogue listings, inventory, notifications,
-- admin operations, support messages and configurable public settings.

-- ---------------------------------------------------------------------------
-- 1. Catalogue ownership and seller inventory
-- ---------------------------------------------------------------------------

alter table public.products
  add column if not exists created_by uuid references auth.users (id) on delete set null;

alter table public.sellers
  add column if not exists seller_user_id uuid references auth.users (id) on delete cascade;
alter table public.sellers
  add column if not exists stock_quantity integer not null default 0;
alter table public.sellers
  add column if not exists is_active boolean not null default true;

alter table public.order_items
  add column if not exists seller_status text not null default 'new';

alter table public.order_items
  drop constraint if exists order_items_seller_status_check;
alter table public.order_items
  add constraint order_items_seller_status_check
  check (seller_status in ('new', 'processing', 'ready', 'completed'));

create index if not exists products_created_by_idx on public.products (created_by);
create index if not exists sellers_seller_user_idx on public.sellers (seller_user_id);
create index if not exists sellers_active_idx on public.sellers (is_active);
create index if not exists order_items_seller_idx on public.order_items (seller_id);

-- Existing catalogue rows keep working: seller_user_id is null and is_active
-- defaults to true, so legacy listings remain visible.

-- ---------------------------------------------------------------------------
-- 2. Seller application statuses and safe status changes
-- ---------------------------------------------------------------------------

alter table public.seller_profiles
  drop constraint if exists seller_profiles_status_check;
alter table public.seller_profiles
  add constraint seller_profiles_status_check
  check (status in ('pending_verification', 'active', 'suspended', 'rejected'));

-- Recreate the update guard so only administrators can change verification
-- status. Sellers can still update their own business details.
create or replace function public.set_seller_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();

  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;

    if not exists (
      select 1
      from public.admin_users
      where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    ) then
      new.status := old.status;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.set_seller_profile_updated_at() from public, anon, authenticated;

drop trigger if exists set_seller_profile_updated_at on public.seller_profiles;
create trigger set_seller_profile_updated_at
  before update on public.seller_profiles
  for each row execute function public.set_seller_profile_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Administrator read/update policies
-- ---------------------------------------------------------------------------

drop policy if exists "Admins read all seller profiles" on public.seller_profiles;
create policy "Admins read all seller profiles" on public.seller_profiles
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins update seller profiles" on public.seller_profiles;
create policy "Admins update seller profiles" on public.seller_profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins read all account roles" on public.account_roles;
create policy "Admins read all account roles" on public.account_roles
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins read all customer profiles" on public.customer_profiles;
create policy "Admins read all customer profiles" on public.customer_profiles
  for select to authenticated
  using (public.is_admin());

grant select on table public.orders, public.order_items to authenticated;
grant update on table public.orders to authenticated;

drop policy if exists "Admins read all orders" on public.orders;
create policy "Admins read all orders" on public.orders
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins update all orders" on public.orders;
create policy "Admins update all orders" on public.orders
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins read all order items" on public.order_items;
create policy "Admins read all order items" on public.order_items
  for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. Notifications generated by real application events
-- ---------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null default 'general'
    check (type in ('general', 'order', 'seller', 'account', 'support')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null default '' check (char_length(body) <= 1000),
  link text not null default '' check (char_length(link) <= 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on table public.notifications from public, anon, authenticated;
grant select, update on table public.notifications to authenticated;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Admins read all notifications" on public.notifications;
create policy "Admins read all notifications" on public.notifications
  for select to authenticated
  using (public.is_admin());

create or replace function public.notify_order_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.customer_id is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.customer_id,
      'order',
      'Order received',
      'We received your order ' || new.order_number || '. You can follow its status in your account.',
      '/account/orders'
    );
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      new.customer_id,
      'order',
      'Order status updated',
      'Order ' || new.order_number || ' is now ' || new.status || '.',
      '/account/orders'
    );
  end if;

  return new;
end;
$$;

revoke all on function public.notify_order_event() from public, anon, authenticated;

drop trigger if exists notify_order_event on public.orders;
create trigger notify_order_event
  after insert or update of status on public.orders
  for each row execute function public.notify_order_event();

create or replace function public.notify_seller_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  values (
    new.user_id,
    'seller',
    'Seller application updated',
    'Your seller account status is now ' || new.status || '.',
    '/seller/dashboard'
  );
  return new;
end;
$$;

revoke all on function public.notify_seller_status() from public, anon, authenticated;

drop trigger if exists notify_seller_status on public.seller_profiles;
create trigger notify_seller_status
  after update of status on public.seller_profiles
  for each row
  when (new.status is distinct from old.status)
  execute function public.notify_seller_status();

-- New customers get a welcome notification.
create or replace function public.notify_new_customer()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  values (
    new.user_id,
    'account',
    'Welcome to Harvest Basket',
    'Your customer account is ready. Browse the marketplace and start building your basket.',
    '/#browse-products'
  );
  return new;
end;
$$;

revoke all on function public.notify_new_customer() from public, anon, authenticated;

drop trigger if exists notify_new_customer on public.customer_profiles;
create trigger notify_new_customer
  after insert on public.customer_profiles
  for each row execute function public.notify_new_customer();

-- ---------------------------------------------------------------------------
-- 5. Configurable public settings (no invented contact details)
-- ---------------------------------------------------------------------------

create table if not exists public.site_settings (
  key text primary key check (key ~ '^[a-z0-9_]{2,50}$'),
  value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
revoke all on table public.site_settings from public, anon, authenticated;
grant select on table public.site_settings to anon, authenticated;
grant insert, update, delete on table public.site_settings to authenticated;

drop policy if exists "Public read public site settings" on public.site_settings;
create policy "Public read public site settings" on public.site_settings
  for select to anon, authenticated
  using (key in (
    'contact_email', 'contact_phone', 'whatsapp_number', 'support_hours',
    'business_address', 'instagram_url', 'facebook_url', 'x_url'
  ));

drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into public.site_settings (key, value)
values
  ('contact_email', ''),
  ('contact_phone', ''),
  ('whatsapp_number', ''),
  ('support_hours', ''),
  ('business_address', ''),
  ('instagram_url', ''),
  ('facebook_url', ''),
  ('x_url', '')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 6. Support messages can be submitted through customer_feedback
-- ---------------------------------------------------------------------------

alter table public.customer_feedback
  drop constraint if exists customer_feedback_feedback_type_check;
alter table public.customer_feedback
  add constraint customer_feedback_feedback_type_check
  check (feedback_type in ('review', 'price_report', 'support'));

alter table public.customer_feedback
  drop constraint if exists customer_feedback_shape;
alter table public.customer_feedback
  add constraint customer_feedback_shape check (
    (feedback_type = 'review' and rating is not null and rating between 1 and 5)
    or (feedback_type = 'price_report' and rating is null and product_id is not null)
    or (feedback_type = 'support' and rating is null and product_id is null)
  );

alter table public.customer_feedback
  add column if not exists contact_email text not null default '';

-- ---------------------------------------------------------------------------
-- 7. Seller catalogue RPCs
-- ---------------------------------------------------------------------------

create or replace function public.current_seller_is_active()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.seller_profiles
    where user_id = (select auth.uid())
      and status = 'active'
  );
$$;

revoke all on function public.current_seller_is_active() from public, anon;
grant execute on function public.current_seller_is_active() to authenticated;

create or replace function public.create_seller_product(
  p_name text,
  p_category_id text,
  p_description text,
  p_image text,
  p_visual text,
  p_price integer,
  p_stock_quantity integer,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.seller_profiles;
  v_name text := btrim(coalesce(p_name, ''));
  v_category text := btrim(coalesce(p_category_id, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_image text := btrim(coalesce(p_image, ''));
  v_visual text := btrim(coalesce(p_visual, 'rice'));
  v_note text := btrim(coalesce(p_note, ''));
  v_category_label text;
  v_product_id text;
  v_seller_id bigint;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to add products.';
  end if;

  select * into v_profile
  from public.seller_profiles
  where user_id = v_user_id;

  if not found then
    raise exception using errcode = '42501', message = 'Complete your seller setup before adding products.';
  end if;

  if v_profile.status in ('suspended', 'rejected') then
    raise exception using errcode = '42501', message = 'Your seller account is not able to publish products right now. Please contact support.';
  end if;

  if char_length(v_name) not between 2 and 160
    or char_length(v_description) > 2000
    or char_length(v_image) not between 1 and 1000
    or p_price is null or p_price <= 0 or p_price > 100000000
    or p_stock_quantity is null or p_stock_quantity < 0 or p_stock_quantity > 1000000
    or char_length(v_note) > 300 then
    raise exception using errcode = '22023', message = 'Please check the product name, image, price and stock quantity.';
  end if;

  select label into v_category_label from public.categories where id = v_category;
  if not found then
    raise exception using errcode = '22023', message = 'Choose a valid food category.';
  end if;

  v_product_id := 'sp-' || replace(gen_random_uuid()::text, '-', '');

  insert into public.products (
    id, name, category_id, description, visual, shop, location,
    image, tags, sort_order, created_by
  )
  values (
    v_product_id,
    v_name,
    v_category,
    v_description,
    v_visual,
    v_profile.business_name,
    v_profile.city,
    v_image,
    array[lower(v_name), lower(v_category_label)],
    900,
    v_user_id
  );

  insert into public.sellers (
    product_id, shop, location, note, price, seller_user_id,
    stock_quantity, is_active, sort_order
  )
  values (
    v_product_id,
    v_profile.business_name,
    v_profile.city,
    v_note,
    p_price,
    v_user_id,
    p_stock_quantity,
    v_profile.status = 'active',
    900
  )
  returning id into v_seller_id;

  return jsonb_build_object(
    'status', 'ok',
    'product_id', v_product_id,
    'seller_id', v_seller_id
  );
end;
$$;

revoke all on function public.create_seller_product(text, text, text, text, text, integer, integer, text) from public, anon;
grant execute on function public.create_seller_product(text, text, text, text, text, integer, integer, text) to authenticated;

create or replace function public.update_seller_listing(
  p_seller_id bigint,
  p_price integer,
  p_stock_quantity integer,
  p_note text,
  p_is_active boolean,
  p_name text,
  p_description text,
  p_image text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_listing public.sellers;
  v_product public.products;
  v_profile public.seller_profiles;
  v_name text := btrim(coalesce(p_name, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_image text := btrim(coalesce(p_image, ''));
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to manage products.';
  end if;

  select * into v_profile
  from public.seller_profiles
  where user_id = v_user_id;

  if not found then
    raise exception using errcode = '42501', message = 'Complete your seller setup before managing products.';
  end if;

  select * into v_listing
  from public.sellers
  where id = p_seller_id and seller_user_id = v_user_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'That product listing does not belong to your store.';
  end if;

  if p_price is null or p_price <= 0 or p_price > 100000000
    or p_stock_quantity is null or p_stock_quantity < 0 or p_stock_quantity > 1000000
    or char_length(btrim(coalesce(p_note, ''))) > 300 then
    raise exception using errcode = '22023', message = 'Please check the price and stock quantity.';
  end if;

  update public.sellers
  set price = p_price,
      stock_quantity = p_stock_quantity,
      note = btrim(coalesce(p_note, '')),
      is_active = coalesce(p_is_active, true) and v_profile.status = 'active'
  where id = p_seller_id;

  select * into v_product from public.products where id = v_listing.product_id for update;

  if v_product.created_by = v_user_id then
    if char_length(v_name) not between 2 and 160
      or char_length(v_description) > 2000
      or char_length(v_image) not between 1 and 1000 then
      raise exception using errcode = '22023', message = 'Please check the product name, image and description.';
    end if;

    update public.products
    set name = v_name,
        description = v_description,
        image = v_image
    where id = v_listing.product_id;
  end if;

  return jsonb_build_object('status', 'ok', 'seller_id', p_seller_id);
end;
$$;

revoke all on function public.update_seller_listing(bigint, integer, integer, text, boolean, text, text, text) from public, anon;
grant execute on function public.update_seller_listing(bigint, integer, integer, text, boolean, text, text, text) to authenticated;

create or replace function public.delete_seller_listing(p_seller_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_listing public.sellers;
  v_product public.products;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to manage products.';
  end if;

  select * into v_listing
  from public.sellers
  where id = p_seller_id and seller_user_id = v_user_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'That product listing does not belong to your store.';
  end if;

  -- Preserve order history: archive listings that have already been ordered.
  if exists (select 1 from public.order_items where seller_id = p_seller_id) then
    update public.sellers set is_active = false where id = p_seller_id;
    return jsonb_build_object('status', 'archived', 'message', 'This listing has orders and was archived instead of deleted.');
  end if;

  delete from public.sellers where id = p_seller_id;

  select * into v_product from public.products where id = v_listing.product_id;
  if v_product.created_by = v_user_id
    and not exists (select 1 from public.sellers where product_id = v_listing.product_id) then
    delete from public.products where id = v_listing.product_id;
  end if;

  return jsonb_build_object('status', 'deleted');
end;
$$;

revoke all on function public.delete_seller_listing(bigint) from public, anon;
grant execute on function public.delete_seller_listing(bigint) to authenticated;

create or replace function public.get_seller_listings()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'seller_id', s.id,
        'product_id', s.product_id,
        'name', p.name,
        'description', p.description,
        'image', p.image,
        'category_id', p.category_id,
        'category_label', c.label,
        'price', s.price,
        'stock_quantity', s.stock_quantity,
        'is_active', s.is_active,
        'note', s.note,
        'created_by_me', p.created_by = (select auth.uid())
      )
      order by p.name
    ),
    '[]'::jsonb
  )
  from public.sellers s
  join public.products p on p.id = s.product_id
  left join public.categories c on c.id = p.category_id
  where s.seller_user_id = (select auth.uid());
$$;

revoke all on function public.get_seller_listings() from public, anon;
grant execute on function public.get_seller_listings() to authenticated;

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
        'created_at', o.created_at,
        'customer_name', o.customer_name,
        'customer_phone', o.customer_phone,
        'customer_email', o.customer_email,
        'delivery_address', o.delivery_address,
        'items', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', oi.id,
              'product_name', oi.product_name,
              'product_image', oi.product_image,
              'quantity', oi.quantity,
              'unit_price', oi.unit_price,
              'line_total', oi.line_total,
              'seller_status', oi.seller_status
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

create or replace function public.seller_update_order_item_status(
  p_item_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'You must be signed in to manage orders.';
  end if;

  if p_status not in ('new', 'processing', 'ready', 'completed') then
    raise exception using errcode = '22023', message = 'Choose a valid fulfilment status.';
  end if;

  update public.order_items oi
  set seller_status = p_status
  where oi.id = p_item_id
    and exists (
      select 1
      from public.sellers s
      where s.id = oi.seller_id
        and s.seller_user_id = v_user_id
    );

  if not found then
    raise exception using errcode = '42501', message = 'That order item does not belong to your store.';
  end if;

  return jsonb_build_object('status', 'ok', 'seller_status', p_status);
end;
$$;

revoke all on function public.seller_update_order_item_status(uuid, text) from public, anon;
grant execute on function public.seller_update_order_item_status(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Administrator RPCs
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_sellers()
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
      'user_id', sp.user_id,
      'business_name', sp.business_name,
      'seller_full_name', sp.seller_full_name,
      'phone', sp.phone,
      'email', coalesce(u.email, sp.email),
      'state', sp.state,
      'city', sp.city,
      'market_address', sp.market_address,
      'food_categories', sp.food_categories,
      'business_description', sp.business_description,
      'status', sp.status,
      'created_at', sp.created_at,
      'product_count', (select count(*) from public.sellers s where s.seller_user_id = sp.user_id)
    ) order by sp.created_at desc), '[]'::jsonb)
    from public.seller_profiles sp
    left join auth.users u on u.id = sp.user_id
  );
end;
$$;

revoke all on function public.admin_list_sellers() from public, anon;
grant execute on function public.admin_list_sellers() to authenticated;

create or replace function public.admin_list_customers()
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
      'user_id', cp.user_id,
      'full_name', cp.full_name,
      'phone', cp.phone,
      'email', coalesce(u.email, ''),
      'created_at', cp.created_at,
      'order_count', (select count(*) from public.orders o where o.customer_id = cp.user_id)
    ) order by cp.created_at desc), '[]'::jsonb)
    from public.customer_profiles cp
    left join auth.users u on u.id = cp.user_id
  );
end;
$$;

revoke all on function public.admin_list_customers() from public, anon;
grant execute on function public.admin_list_customers() to authenticated;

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
      'delivery_address', o.delivery_address,
      'status', o.status,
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

revoke all on function public.admin_list_orders() from public, anon;
grant execute on function public.admin_list_orders() to authenticated;

create or replace function public.admin_set_seller_status(p_user_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  if p_status not in ('pending_verification', 'active', 'suspended', 'rejected') then
    raise exception using errcode = '22023', message = 'Choose a valid seller status.';
  end if;

  update public.seller_profiles
  set status = p_status
  where user_id = p_user_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Seller profile not found.';
  end if;

  if p_status <> 'active' then
    update public.sellers
    set is_active = false
    where seller_user_id = p_user_id;
  else
    update public.sellers
    set is_active = true
    where seller_user_id = p_user_id;
  end if;

  return jsonb_build_object('status', 'ok', 'seller_status', p_status);
end;
$$;

revoke all on function public.admin_set_seller_status(uuid, text) from public, anon;
grant execute on function public.admin_set_seller_status(uuid, text) to authenticated;

create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  if p_status not in ('pending', 'confirmed', 'fulfilled', 'cancelled') then
    raise exception using errcode = '22023', message = 'Choose a valid order status.';
  end if;

  update public.orders set status = p_status where id = p_order_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;

  return jsonb_build_object('status', 'ok', 'order_status', p_status);
end;
$$;

revoke all on function public.admin_set_order_status(uuid, text) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text) to authenticated;

create or replace function public.admin_list_feedback()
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
      'id', f.id,
      'feedback_type', f.feedback_type,
      'product_id', f.product_id,
      'display_name', f.display_name,
      'contact_email', f.contact_email,
      'rating', f.rating,
      'message', f.message,
      'status', f.status,
      'created_at', f.created_at
    ) order by f.created_at desc), '[]'::jsonb)
    from public.customer_feedback f
  );
end;
$$;

revoke all on function public.admin_list_feedback() from public, anon;
grant execute on function public.admin_list_feedback() to authenticated;

create or replace function public.admin_set_feedback_status(p_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception using errcode = '22023', message = 'Choose a valid feedback status.';
  end if;

  update public.customer_feedback set status = p_status where id = p_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Feedback item not found.';
  end if;

  return jsonb_build_object('status', 'ok', 'feedback_status', p_status);
end;
$$;

revoke all on function public.admin_set_feedback_status(uuid, text) from public, anon;
grant execute on function public.admin_set_feedback_status(uuid, text) to authenticated;

create or replace function public.admin_get_settings()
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
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    from public.site_settings
  );
end;
$$;

revoke all on function public.admin_get_settings() from public, anon;
grant execute on function public.admin_get_settings() to authenticated;

create or replace function public.admin_set_setting(p_key text, p_value text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_key text := btrim(coalesce(p_key, ''));
  v_value text := btrim(coalesce(p_value, ''));
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access required.';
  end if;

  if v_key !~ '^[a-z0-9_]{2,50}$'
    or v_key not in (
      'contact_email', 'contact_phone', 'whatsapp_number', 'support_hours',
      'business_address', 'instagram_url', 'facebook_url', 'x_url'
    )
    or char_length(v_value) > 500 then
    raise exception using errcode = '22023', message = 'That setting is not supported.';
  end if;

  insert into public.site_settings (key, value, updated_at)
  values (v_key, v_value, now())
  on conflict (key) do update
    set value = excluded.value,
        updated_at = now();

  return jsonb_build_object('status', 'ok', 'key', v_key);
end;
$$;

revoke all on function public.admin_set_setting(text, text) from public, anon;
grant execute on function public.admin_set_setting(text, text) to authenticated;

-- Admins may also manage food categories from the admin catalogue workspace.
drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories" on public.categories
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

grant insert, update, delete on table public.categories to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Product image storage
-- ---------------------------------------------------------------------------
-- Sellers upload product photos to a public bucket under their own user-id
-- folder. Public read is required because the catalogue images are public.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images" on storage.objects
  for select to public
  using (bucket_id = 'product-images');

drop policy if exists "Sellers upload own product images" on storage.objects;
create policy "Sellers upload own product images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Sellers update own product images" on storage.objects;
create policy "Sellers update own product images" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Sellers delete own product images" on storage.objects;
create policy "Sellers delete own product images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
