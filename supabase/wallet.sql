-- Seller earnings wallet and withdrawal requests.
-- Run after payments.sql, orders.sql, admin.sql and bank-transfer.sql.

create table if not exists public.seller_wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  seller_user_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  withdrawal_request_id uuid,
  type text not null check (type in ('earning', 'withdrawal', 'adjustment')),
  amount numeric(14,2) not null check (amount <> 0),
  status text not null check (status in ('pending', 'available', 'paid', 'rejected')),
  reference text not null default '' check (char_length(reference) <= 160),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.seller_withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  seller_user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(14,2) not null check (amount >= 1000),
  bank_code text not null check (char_length(btrim(bank_code)) between 2 and 20),
  account_number text not null check (char_length(btrim(account_number)) between 8 and 20),
  account_name text not null check (char_length(btrim(account_name)) between 2 and 160),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '' check (char_length(admin_note) <= 1000),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.seller_wallet_transactions
  add column if not exists withdrawal_request_id uuid references public.seller_withdrawal_requests (id) on delete set null;

create unique index if not exists seller_wallet_order_earning_unique
  on public.seller_wallet_transactions (order_id, seller_user_id)
  where type = 'earning';
create unique index if not exists seller_wallet_withdrawal_unique
  on public.seller_wallet_transactions (withdrawal_request_id)
  where type = 'withdrawal';
create index if not exists seller_wallet_user_created_idx
  on public.seller_wallet_transactions (seller_user_id, created_at desc);
create index if not exists seller_withdrawal_user_created_idx
  on public.seller_withdrawal_requests (seller_user_id, created_at desc);
create index if not exists seller_withdrawal_status_idx
  on public.seller_withdrawal_requests (status, created_at desc);

alter table public.seller_wallet_transactions enable row level security;
alter table public.seller_withdrawal_requests enable row level security;
revoke all on public.seller_wallet_transactions, public.seller_withdrawal_requests from public, anon, authenticated;

drop policy if exists "Sellers read own wallet transactions" on public.seller_wallet_transactions;
create policy "Sellers read own wallet transactions" on public.seller_wallet_transactions
  for select to authenticated
  using ((select auth.uid()) = seller_user_id);

drop policy if exists "Admins read wallet transactions" on public.seller_wallet_transactions;
create policy "Admins read wallet transactions" on public.seller_wallet_transactions
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Sellers read own withdrawal requests" on public.seller_withdrawal_requests;
create policy "Sellers read own withdrawal requests" on public.seller_withdrawal_requests
  for select to authenticated
  using ((select auth.uid()) = seller_user_id);

drop policy if exists "Admins read withdrawal requests" on public.seller_withdrawal_requests;
create policy "Admins read withdrawal requests" on public.seller_withdrawal_requests
  for select to authenticated
  using (public.is_admin());

-- Credit each seller's net payout once an order is verified as paid.
create or replace function public.seller_credit_payout(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_commission_percent numeric;
  v_order public.orders;
  v_confirmation record;
  v_seller_user_id uuid;
  v_commission bigint;
  v_payout bigint;
  v_outstanding boolean;
  v_credited integer := 0;
begin
  select * into v_order from public.orders where id = p_order_id and payment_status = 'paid';
  if not found then
    return jsonb_build_object('status', 'skipped', 'reason', 'order_not_paid');
  end if;

  select seller_commission_percent into v_commission_percent from public.payment_settings where id = true;
  v_commission_percent := coalesce(v_commission_percent, 5);

  for v_confirmation in
    select c.*, s.seller_user_id
    from public.seller_order_confirmations c
    join public.sellers s on s.id = c.seller_id
    where c.order_id = p_order_id and c.status = 'confirmed' and s.seller_user_id is not null
  loop
    v_commission := floor(v_confirmation.items_subtotal * v_commission_percent / 100)::bigint;
    v_payout := greatest(0, v_confirmation.items_subtotal - v_commission + v_confirmation.delivery_fee);
    if v_payout <= 0 then continue; end if;

    select exists (
      select 1 from public.order_items oi
      where oi.order_id = p_order_id and oi.seller_id = v_confirmation.seller_id
        and coalesce(oi.seller_status, 'new') <> 'completed'
    ) into v_outstanding;

    insert into public.seller_wallet_transactions (
      seller_user_id, order_id, type, amount, status, reference, note
    ) values (
      v_confirmation.seller_user_id,
      p_order_id,
      'earning',
      v_payout,
      case when v_outstanding then 'pending' else 'available' end,
      v_order.order_number,
      'Seller payout for ' || v_order.order_number || ' (commission ' || v_commission || ')'
    )
    on conflict (order_id, seller_user_id) where type = 'earning' do nothing;

    if found then v_credited := v_credited + 1; end if;
  end loop;

  return jsonb_build_object('status', 'ok', 'credited', v_credited);
end;
$$;

-- Move pending earnings to available once all of a seller's items in the order are completed.
create or replace function public.seller_release_completed_earnings()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_seller_user_id uuid;
begin
  if new.seller_status is distinct from 'completed' or new.order_id is null then
    return new;
  end if;

  select s.seller_user_id into v_seller_user_id
  from public.sellers s where s.id = new.seller_id;

  if v_seller_user_id is null then return new; end if;

  if not exists (
    select 1 from public.order_items oi
    where oi.order_id = new.order_id and oi.seller_id = new.seller_id
      and coalesce(oi.seller_status, 'new') <> 'completed'
  ) then
    update public.seller_wallet_transactions
    set status = 'available', updated_at = now()
    where order_id = new.order_id
      and seller_user_id = v_seller_user_id
      and type = 'earning'
      and status = 'pending';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_seller_release_completed_earnings on public.order_items;
create trigger trg_seller_release_completed_earnings
  after update of seller_status on public.order_items
  for each row
  execute function public.seller_release_completed_earnings();

create or replace function public.get_seller_wallet()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_seller_id bigint;
  v_available numeric(14,2);
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to view your wallet.';
  end if;

  select s.id into v_seller_id from public.sellers s where s.seller_user_id = v_user_id limit 1;

  select coalesce(sum(case when type = 'earning' then amount else 0 end), 0) into v_available
  from public.seller_wallet_transactions
  where seller_user_id = v_user_id and type = 'earning' and status = 'available';

  v_available := v_available - coalesce((
    select sum(abs(amount))
    from public.seller_wallet_transactions
    where seller_user_id = v_user_id and type = 'withdrawal' and status in ('pending', 'paid')
  ), 0);

  return jsonb_build_object(
    'total_earnings', coalesce((
      select sum(amount) from public.seller_wallet_transactions
      where seller_user_id = v_user_id and type = 'earning' and status in ('pending', 'available', 'paid')
    ), 0),
    'pending_earnings', coalesce((
      select sum(amount) from public.seller_wallet_transactions
      where seller_user_id = v_user_id and type = 'earning' and status = 'pending'
    ), 0),
    'available_earnings', greatest(0, v_available),
    'completed_withdrawals', coalesce((
      select sum(abs(amount)) from public.seller_wallet_transactions
      where seller_user_id = v_user_id and type = 'withdrawal' and status = 'paid'
    ), 0),
    'total_commission', coalesce((
      select sum(oi.seller_commission) from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where oi.seller_id = v_seller_id and o.payment_status = 'paid'
    ), 0),
    'transactions', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.created_at desc)
      from (
        select id, order_id, type, amount, status, reference, note, created_at
        from public.seller_wallet_transactions
        where seller_user_id = v_user_id
        order by created_at desc
        limit 100
      ) t
    ), '[]'::jsonb),
    'withdrawals', coalesce((
      select jsonb_agg(to_jsonb(w) order by w.created_at desc)
      from (
        select id, amount, bank_code, account_number, account_name, status, admin_note, created_at, reviewed_at
        from public.seller_withdrawal_requests
        where seller_user_id = v_user_id
        order by created_at desc
        limit 100
      ) w
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.request_seller_withdrawal(
  p_amount numeric,
  p_bank_code text,
  p_account_number text,
  p_account_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.seller_profiles;
  v_amount numeric(14,2) := round(coalesce(p_amount, 0), 2);
  v_bank_code text := btrim(coalesce(p_bank_code, ''));
  v_account_number text := btrim(coalesce(p_account_number, ''));
  v_account_name text := upper(btrim(coalesce(p_account_name, '')));
  v_available numeric(14,2);
  v_request public.seller_withdrawal_requests;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to request a withdrawal.';
  end if;

  select * into v_profile from public.seller_profiles where user_id = v_user_id;
  if not found or v_profile.status <> 'active' then
    raise exception using errcode = '42501', message = 'Only an approved seller can request a withdrawal.';
  end if;

  if v_amount < 1000 then
    raise exception using errcode = '22023', message = 'Minimum withdrawal is ₦1,000.';
  end if;
  if not (v_account_number ~ '^[0-9]{8,20}$') then
    raise exception using errcode = '22023', message = 'Enter a valid 8–20 digit Nigerian bank account number.';
  end if;
  if char_length(v_bank_code) < 2 or char_length(v_account_name) < 2 then
    raise exception using errcode = '22023', message = 'Provide the bank, account number and account name.';
  end if;

  perform pg_advisory_xact_lock(hashtext('hb_withdrawal:' || v_user_id::text));

  select (public.get_seller_wallet()->>'available_earnings')::numeric into v_available;
  if v_amount > v_available then
    raise exception using errcode = '22023', message = 'Amount exceeds your available balance.';
  end if;

  insert into public.seller_withdrawal_requests (
    seller_user_id, amount, bank_code, account_number, account_name
  ) values (
    v_user_id, v_amount, v_bank_code, v_account_number, v_account_name
  ) returning * into v_request;

  insert into public.seller_wallet_transactions (
    seller_user_id, withdrawal_request_id, type, amount, status, reference, note
  ) values (
    v_user_id, v_request.id, 'withdrawal', -v_amount, 'pending',
    v_request.id::text, 'Withdrawal request to ' || v_account_name || ' (' || v_bank_code || '/' || v_account_number || ')'
  );

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_user_id,
    (select email from auth.users where id = v_user_id),
    'seller',
    'withdrawal_requested',
    jsonb_build_object('available_before', v_available),
    jsonb_build_object('request_id', v_request.id, 'amount', v_amount)
  );

  return jsonb_build_object('status', 'pending', 'request_id', v_request.id);
end;
$$;

create or replace function public.admin_list_withdrawals()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare v_admin_id uuid := auth.uid();
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can view withdrawal requests.';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc)
    from (
      select w.*,
        coalesce(u.email, '') as seller_email,
        coalesce(sp.business_name, '') as business_name,
        coalesce(ph.phone, '') as phone
      from public.seller_withdrawal_requests w
      left join auth.users u on u.id = w.seller_user_id
      left join public.seller_profiles sp on sp.user_id = w.seller_user_id
      left join public.customer_profiles ph on ph.user_id = w.seller_user_id
      order by w.created_at desc
      limit 200
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_review_withdrawal(
  p_request_id uuid,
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
  v_request public.seller_withdrawal_requests;
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_note text := left(btrim(coalesce(p_note, '')), 1000);
  v_available numeric(14,2);
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can review withdrawals.';
  end if;
  if v_action not in ('approve', 'reject') then
    raise exception using errcode = '22023', message = 'Invalid review action.';
  end if;

  select * into v_request from public.seller_withdrawal_requests where id = p_request_id for update;
  if not found then
    raise exception using errcode = '22023', message = 'Withdrawal request not found.';
  end if;
  if v_request.status <> 'pending' then
    raise exception using errcode = '22023', message = 'This withdrawal has already been reviewed.';
  end if;

  perform pg_advisory_xact_lock(hashtext('hb_withdrawal:' || v_request.seller_user_id::text));

  if v_action = 'approve' then
    select
      coalesce((select sum(amount) from public.seller_wallet_transactions
                where seller_user_id = v_request.seller_user_id and type = 'earning' and status = 'available'), 0)
      - coalesce((select sum(abs(amount)) from public.seller_wallet_transactions
                  where seller_user_id = v_request.seller_user_id and type = 'withdrawal'
                    and status in ('pending', 'paid') and withdrawal_request_id <> p_request_id), 0)
      into v_available;
    if v_request.amount > v_available then
      raise exception using errcode = '22023', message = 'Seller available balance is insufficient for this withdrawal.';
    end if;

    update public.seller_withdrawal_requests
    set status = 'approved', admin_note = v_note, reviewed_by = v_admin_id, reviewed_at = now()
    where id = p_request_id;

    update public.seller_wallet_transactions
    set status = 'paid', updated_at = now()
    where withdrawal_request_id = p_request_id and type = 'withdrawal';
  else
    if v_note = '' then
      raise exception using errcode = '22023', message = 'Provide a reason for rejecting this withdrawal.';
    end if;

    update public.seller_withdrawal_requests
    set status = 'rejected', admin_note = v_note, reviewed_by = v_admin_id, reviewed_at = now()
    where id = p_request_id;

    update public.seller_wallet_transactions
    set status = 'rejected', updated_at = now()
    where withdrawal_request_id = p_request_id and type = 'withdrawal';
  end if;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_admin_id,
    (select email from auth.users where id = v_admin_id),
    'platform',
    'withdrawal_' || v_action || 'd',
    jsonb_build_object('request_id', p_request_id, 'status', 'pending'),
    jsonb_build_object('request_id', p_request_id, 'status', case when v_action = 'approve' then 'approved' else 'rejected' end, 'note', v_note)
  );

  insert into public.notifications (user_id, type, title, body)
  values (
    v_request.seller_user_id,
    'seller',
    case when v_action = 'approve' then 'Withdrawal approved' else 'Withdrawal rejected' end,
    case when v_action = 'approve'
      then 'Your withdrawal of ₦' || v_request.amount || ' was approved and recorded as paid.'
      else 'Your withdrawal of ₦' || v_request.amount || ' was rejected. Reason: ' || v_note
    end
  );

  return jsonb_build_object('status', case when v_action = 'approve' then 'approved' else 'rejected' end, 'request_id', p_request_id);
end;
$$;

revoke all on function public.seller_credit_payout(uuid) from public, anon, authenticated;
revoke all on function public.request_seller_withdrawal(numeric, text, text, text) from public, anon;
revoke all on function public.admin_list_withdrawals() from public, anon;
revoke all on function public.admin_review_withdrawal(uuid, text, text) from public, anon;
grant execute on function public.get_seller_wallet() to authenticated;
grant execute on function public.request_seller_withdrawal(numeric, text, text, text) to authenticated;
grant execute on function public.admin_list_withdrawals() to authenticated;
grant execute on function public.admin_review_withdrawal(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
