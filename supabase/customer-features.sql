-- Customer feedback and verified price history.
-- Run after supabase/schema.sql, supabase/seed.sql and supabase/admin.sql.
-- Price changes are captured as pending; administrators must verify them before
-- they are visible to customers.

alter table public.sellers
  add column if not exists price_updated_at timestamptz;

create table if not exists public.price_observations (
  id bigint generated always as identity primary key,
  seller_id bigint not null references public.sellers (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  shop text not null,
  location text not null,
  price integer not null check (price > 0),
  observed_at timestamptz not null default now(),
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected'))
);

create index if not exists price_observations_product_date_idx
  on public.price_observations (product_id, observed_at desc);
create index if not exists price_observations_seller_date_idx
  on public.price_observations (seller_id, observed_at desc);

alter table public.price_observations enable row level security;

drop policy if exists "Public read verified price observations" on public.price_observations;
create policy "Public read verified price observations" on public.price_observations
  for select to anon, authenticated
  using (verification_status = 'verified');

drop policy if exists "Admins manage price observations" on public.price_observations;
create policy "Admins manage price observations" on public.price_observations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on table public.price_observations to anon, authenticated;
grant insert, update, delete on table public.price_observations to authenticated;
grant usage, select on sequence public.price_observations_id_seq to authenticated;

create or replace function public.update_seller_price_timestamp()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    new.price_updated_at := coalesce(new.price_updated_at, now());
  elsif new.price is distinct from old.price then
    new.price_updated_at := now();
  end if;
  return new;
end;
$$;

create or replace function public.capture_seller_price_observation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' and new.price is not distinct from old.price then
    return new;
  end if;

  if new.price > 0 then
    insert into public.price_observations (seller_id, product_id, shop, location, price)
    values (new.id, new.product_id, new.shop, new.location, new.price);
  end if;
  return new;
end;
$$;

revoke all on function public.update_seller_price_timestamp() from public;
revoke all on function public.capture_seller_price_observation() from public;

drop trigger if exists set_seller_price_timestamp on public.sellers;
create trigger set_seller_price_timestamp
  before insert or update on public.sellers
  for each row execute function public.update_seller_price_timestamp();

drop trigger if exists record_seller_price_observation on public.sellers;
create trigger record_seller_price_observation
  after insert or update on public.sellers
  for each row execute function public.capture_seller_price_observation();

create table if not exists public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  feedback_type text not null check (feedback_type in ('review', 'price_report')),
  product_id text references public.products (id) on delete set null,
  display_name text not null default '' check (char_length(display_name) <= 80),
  rating smallint check (rating between 1 and 5),
  message text not null check (char_length(btrim(message)) between 10 and 1500),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  constraint customer_feedback_shape check (
    (feedback_type = 'review' and rating is not null and rating between 1 and 5)
    or (feedback_type = 'price_report' and rating is null and product_id is not null)
  )
);

create index if not exists customer_feedback_status_date_idx
  on public.customer_feedback (feedback_type, status, created_at desc);
alter table public.customer_feedback enable row level security;

drop policy if exists "Public read approved reviews" on public.customer_feedback;
create policy "Public read approved reviews" on public.customer_feedback
  for select to anon, authenticated
  using (feedback_type = 'review' and status = 'approved');

drop policy if exists "Public submit pending feedback" on public.customer_feedback;
create policy "Public submit pending feedback" on public.customer_feedback
  for insert to anon, authenticated
  with check (status = 'pending');

drop policy if exists "Admins manage customer feedback" on public.customer_feedback;
create policy "Admins manage customer feedback" on public.customer_feedback
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert on table public.customer_feedback to anon;
grant select, insert, update, delete on table public.customer_feedback to authenticated;
