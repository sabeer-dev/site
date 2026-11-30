-- Naija Food Prices — Supabase schema for the sample/demo catalogue.
-- Run this in the Supabase SQL Editor before supabase/seed.sql.

create table if not exists public.categories (
  id text primary key,
  label text not null,
  description text not null default '',
  icon text not null default 'rice',
  sort_order integer not null default 0
);

create table if not exists public.products (
  id text primary key,
  name text not null,
  category_id text not null references public.categories (id) on delete cascade,
  visual text not null default 'rice',
  shop text not null default '',
  location text not null default '',
  was integer not null default 0,
  image text not null default '',
  tags text[] not null default '{}',
  sort_order integer not null default 0
);

create table if not exists public.sellers (
  id bigint generated always as identity primary key,
  product_id text not null references public.products (id) on delete cascade,
  shop text not null,
  location text not null,
  note text not null default '',
  price integer not null,
  sort_order integer not null default 0
);

create table if not exists public.testimonials (
  id text primary key,
  initials text not null,
  name text not null,
  location text not null,
  quote text not null,
  sort_order integer not null default 0
);

create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_sort_order_idx on public.products (sort_order);
create index if not exists sellers_product_id_idx on public.sellers (product_id);
create index if not exists sellers_sort_order_idx on public.sellers (sort_order);
create index if not exists testimonials_sort_order_idx on public.testimonials (sort_order);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.sellers enable row level security;
alter table public.testimonials enable row level security;

-- The site only reads public sample data. No write policies are granted.
drop policy if exists "Public read categories" on public.categories;
create policy "Public read categories" on public.categories for select using (true);

drop policy if exists "Public read products" on public.products;
create policy "Public read products" on public.products for select using (true);

drop policy if exists "Public read sellers" on public.sellers;
create policy "Public read sellers" on public.sellers for select using (true);

drop policy if exists "Public read testimonials" on public.testimonials;
create policy "Public read testimonials" on public.testimonials for select using (true);

-- RLS policies alone are not enough: the anon/authenticated roles also need table grants.
grant usage on schema public to anon, authenticated;
grant select on table public.categories, public.products, public.sellers, public.testimonials to anon, authenticated;
