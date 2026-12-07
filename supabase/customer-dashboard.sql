-- Customer dashboard data and owner-scoped order access.
-- Run after schema.sql, customer-auth.sql and orders.sql.

alter table public.orders
  add column if not exists customer_id uuid references auth.users (id) on delete set null default auth.uid();
alter table public.orders
  alter column customer_id set default auth.uid();

create index if not exists orders_customer_created_at_idx
  on public.orders (customer_id, created_at desc);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

grant select on table public.orders, public.order_items to authenticated;

drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders" on public.orders
  for select to authenticated
  using (customer_id = (select auth.uid()));

drop policy if exists "Customers and admins read order items" on public.order_items;
drop policy if exists "Customers read own order items" on public.order_items;
create policy "Customers read own order items" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_id
        and o.customer_id = (select auth.uid())
    )
  );

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 2 and 50),
  recipient_name text not null check (char_length(btrim(recipient_name)) between 2 and 120),
  phone text not null check (
    char_length(btrim(phone)) between 7 and 25
    and btrim(phone) ~ '^[0-9+() .-]+$'
  ),
  address_line text not null check (char_length(btrim(address_line)) between 8 and 500),
  city text not null check (char_length(btrim(city)) between 2 and 100),
  state text not null check (char_length(btrim(state)) between 2 and 100),
  postal_code text not null default '' check (char_length(postal_code) <= 20),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_addresses_user_idx
  on public.customer_addresses (user_id, created_at desc);
create unique index if not exists customer_addresses_one_default_idx
  on public.customer_addresses (user_id) where is_default;

alter table public.customer_addresses enable row level security;
revoke all on table public.customer_addresses from public, anon, authenticated;
grant select, insert, update, delete on table public.customer_addresses to authenticated;

drop policy if exists "Customers manage own delivery addresses" on public.customer_addresses;
create policy "Customers manage own delivery addresses" on public.customer_addresses
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.set_customer_address_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_customer_address_updated_at() from public, anon, authenticated;

drop trigger if exists set_customer_address_updated_at on public.customer_addresses;
create trigger set_customer_address_updated_at
  before update on public.customer_addresses
  for each row execute function public.set_customer_address_updated_at();

create table if not exists public.customer_wishlist (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index if not exists customer_wishlist_product_idx
  on public.customer_wishlist (product_id);

alter table public.customer_wishlist enable row level security;
revoke all on table public.customer_wishlist from public, anon, authenticated;
grant select, insert, delete on table public.customer_wishlist to authenticated;

drop policy if exists "Customers manage own wishlist" on public.customer_wishlist;
create policy "Customers manage own wishlist" on public.customer_wishlist
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.set_customer_default_address(p_address_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'You must be signed in to manage delivery addresses.';
  end if;

  update public.customer_addresses
  set is_default = false, updated_at = now()
  where user_id = auth.uid() and is_default;

  update public.customer_addresses
  set is_default = true, updated_at = now()
  where id = p_address_id and user_id = auth.uid();

  if not found then
    raise exception using errcode = '42501', message = 'That delivery address does not belong to your account.';
  end if;
end;
$$;

revoke all on function public.set_customer_default_address(uuid) from public, anon;
grant execute on function public.set_customer_default_address(uuid) to authenticated;
