-- Naija Food Prices — admin authentication and catalogue write policies.
-- Run supabase/schema.sql and supabase/seed.sql first, then this file.

create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

drop policy if exists "Admins can read their own record" on public.admin_users;
create policy "Admins can read their own record" on public.admin_users
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

grant select on table public.admin_users to authenticated;
grant select, insert, update, delete on table public.products, public.sellers to authenticated;

-- Security definer function used by RLS policies. It is not callable by anon.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Products: admins may add, edit and remove sample catalogue items.
drop policy if exists "Admins insert products" on public.products;
create policy "Admins insert products" on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists "Admins update products" on public.products;
create policy "Admins update products" on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins delete products" on public.products;
create policy "Admins delete products" on public.products
  for delete to authenticated using (public.is_admin());

-- Sellers: admins may manage the comparison rows attached to products.
drop policy if exists "Admins insert sellers" on public.sellers;
create policy "Admins insert sellers" on public.sellers
  for insert to authenticated with check (public.is_admin());

drop policy if exists "Admins update sellers" on public.sellers;
create policy "Admins update sellers" on public.sellers
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins delete sellers" on public.sellers;
create policy "Admins delete sellers" on public.sellers
  for delete to authenticated using (public.is_admin());

-- After creating the Auth user in Supabase, allow their email here:
-- insert into public.admin_users (email) values ('admin@example.com');
