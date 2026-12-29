-- Manual bank transfer submissions and admin verification.
-- Run after orders.sql, payments.sql and admin.sql.

alter table public.payment_settings
  add column if not exists bank_transfer_enabled boolean not null default true,
  add column if not exists bank_transfer_instructions text not null default 'Transfer the exact amount shown on your order. Use your order reference as the transfer narration.',
  add column if not exists company_bank_name text not null default '';

create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  transfer_reference text not null default '' check (char_length(transfer_reference) <= 120),
  receipt_path text not null default '' check (char_length(receipt_path) <= 500),
  status text not null default 'submitted' check (status in ('submitted', 'verified', 'rejected')),
  review_note text not null default '' check (char_length(review_note) <= 1000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  verified_payment_reference text not null default '' check (char_length(verified_payment_reference) <= 120),
  created_at timestamptz not null default now()
);

create index if not exists payment_submissions_order_idx on public.payment_submissions (order_id, submitted_at desc);
create index if not exists payment_submissions_status_idx on public.payment_submissions (status, submitted_at desc);

alter table public.payment_submissions enable row level security;
revoke all on table public.payment_submissions from public, anon, authenticated;

drop policy if exists "Customers read own payment submissions" on public.payment_submissions;
create policy "Customers read own payment submissions" on public.payment_submissions
  for select to authenticated
  using ((select auth.uid()) = customer_id);

drop policy if exists "Customers create own payment submissions" on public.payment_submissions;
create policy "Customers create own payment submissions" on public.payment_submissions
  for insert to authenticated
  with check (
    (select auth.uid()) = customer_id
    and exists (
      select 1 from public.orders o
      where o.id = order_id and o.customer_id = (select auth.uid())
    )
  );

drop policy if exists "Admins read payment submissions" on public.payment_submissions;
create policy "Admins read payment submissions" on public.payment_submissions
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins update payment submissions" on public.payment_submissions;
create policy "Admins update payment submissions" on public.payment_submissions
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Private receipt storage bucket. Admins read via signed URLs/service role; customer reads own objects.
insert into storage.buckets (id, name, public)
values ('payment-receipts', 'payment-receipts', false)
on conflict (id) do nothing;

drop policy if exists "Customers upload own payment receipts" on storage.objects;
create policy "Customers upload own payment receipts" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Customers read own payment receipts" on storage.objects;
create policy "Customers read own payment receipts" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Admins read payment receipts" on storage.objects;
create policy "Admins read payment receipts" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-receipts' and public.is_admin());

create or replace function public.admin_update_bank_transfer_settings(
  p_enabled boolean,
  p_instructions text,
  p_bank_name text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
  v_settings_before public.payment_settings;
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can change bank transfer settings.';
  end if;

  select * into v_settings_before from public.payment_settings where id = true;

  update public.payment_settings
  set bank_transfer_enabled = coalesce(p_enabled, true),
      bank_transfer_instructions = left(coalesce(btrim(p_instructions), ''), 500),
      company_bank_name = case when btrim(coalesce(p_bank_name, '')) = '' then company_bank_name else left(btrim(p_bank_name), 120) end,
      updated_at = now(),
      updated_by = v_admin_id
  where id = true;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_admin_id,
    (select email from auth.users where id = v_admin_id),
    'platform',
    'bank_transfer_settings_updated',
    to_jsonb(v_settings_before),
    jsonb_build_object(
      'bank_transfer_enabled', coalesce(p_enabled, true),
      'instructions', left(coalesce(btrim(p_instructions), ''), 500),
      'bank_name', left(btrim(coalesce(p_bank_name, '')), 120)
    )
  );

  return (select to_jsonb(t) from public.payment_settings t where t.id);
end;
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

create or replace function public.submit_bank_transfer_payment(
  p_order_id uuid,
  p_transfer_reference text,
  p_receipt_path text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_amount numeric(14,2);
  v_submission public.payment_submissions;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Please sign in to submit payment.';
  end if;
  if char_length(btrim(coalesce(p_transfer_reference, ''))) < 4 then
    raise exception using errcode = '22023', message = 'Enter the transfer reference from your bank transfer.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and customer_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'Order not found or access denied.';
  end if;
  if v_order.payment_status = 'paid' then
    raise exception using errcode = '22023', message = 'This order is already marked as paid.';
  end if;
  if v_order.payment_status = 'refunded' then
    raise exception using errcode = '22023', message = 'This order has already been refunded.';
  end if;
  if v_order.status = 'cancelled' then
    raise exception using errcode = '22023', message = 'This order has been cancelled.';
  end if;

  v_amount := coalesce(v_order.total_amount, 0);
  if v_amount <= 0 then
    raise exception using errcode = '22023', message = 'Order total is not ready yet. Please wait for seller confirmation.';
  end if;

  insert into public.payment_submissions (
    order_id, customer_id, amount, transfer_reference, receipt_path, status
  ) values (
    p_order_id, v_user_id, v_amount, btrim(p_transfer_reference), coalesce(btrim(p_receipt_path), ''), 'submitted'
  ) returning * into v_submission;

  update public.orders
  set payment_status = 'pending_verification',
      payment_channel = 'bank_transfer',
      paystack_reference = coalesce(nullif(paystack_reference, ''), v_order.order_number)
  where id = p_order_id;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_user_id,
    (select email from auth.users where id = v_user_id),
    'platform',
    'bank_transfer_submitted',
    jsonb_build_object('order_number', v_order.order_number, 'payment_status', v_order.payment_status),
    jsonb_build_object(
      'order_number', v_order.order_number,
      'amount', v_amount,
      'transfer_reference', btrim(p_transfer_reference),
      'receipt_path', coalesce(btrim(p_receipt_path), '')
    )
  );

  return jsonb_build_object(
    'status', 'submitted',
    'submission_id', v_submission.id,
    'order_id', v_order.id,
    'payment_status', 'pending_verification'
  );
end;
$$;

create or replace function public.admin_review_bank_transfer(
  p_submission_id uuid,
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
  v_submission public.payment_submissions;
  v_order public.orders;
  v_final_amount numeric(14,2);
  v_action text := lower(btrim(coalesce(p_action, '')));
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can verify bank transfers.';
  end if;
  if v_action not in ('verify', 'reject') then
    raise exception using errcode = '22023', message = 'Invalid review action.';
  end if;

  select * into v_submission from public.payment_submissions where id = p_submission_id for update;
  if not found then
    raise exception using errcode = '22023', message = 'Payment submission not found.';
  end if;
  if v_submission.status <> 'submitted' then
    raise exception using errcode = '22023', message = 'This payment submission has already been reviewed.';
  end if;

  select * into v_order from public.orders where id = v_submission.order_id for update;
  if not found then
    raise exception using errcode = '22023', message = 'Order not found for this submission.';
  end if;

  if v_action = 'verify' then
    if v_order.payment_status = 'paid' then
      raise exception using errcode = '22023', message = 'This order is already paid.';
    end if;

    update public.payment_submissions
    set status = 'verified',
        reviewed_at = now(),
        reviewed_by = v_admin_id,
        review_note = coalesce(btrim(p_note), ''),
        verified_payment_reference = v_submission.transfer_reference
    where id = p_submission_id;

    -- Reuse the standard payment finalization so commission, delivery, service fee and seller payouts match Paystack orders.
    update public.orders set payment_status = 'ready_to_pay' where id = v_order.id;
    perform public.finalize_order_payment(v_order.id, v_submission.transfer_reference, 'bank_transfer', 0);
    perform public.seller_credit_payout(v_order.id);

    select total_amount into v_final_amount from public.orders where id = v_order.id;
    if v_final_amount <> v_submission.amount then
      raise exception using errcode = '22023', message = 'Order total changed after payment submission. Reject this submission and ask the customer to submit the new amount.';
    end if;

    insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
    values (
      v_admin_id,
      (select email from auth.users where id = v_admin_id),
      'platform',
      'bank_transfer_verified',
      jsonb_build_object('order_number', v_order.order_number, 'payment_status', v_order.payment_status),
      jsonb_build_object(
        'submission_id', v_submission.id,
        'order_number', v_order.order_number,
        'amount', v_submission.amount,
        'transfer_reference', v_submission.transfer_reference,
        'note', coalesce(btrim(p_note), '')
      )
    );

    -- Notify customer and sellers.
    insert into public.notifications (user_id, type, title, body)
    values (
      v_order.customer_id,
      'order',
      'Payment verified',
      'Your bank transfer for order ' || v_order.order_number || ' was verified. Your order is now confirmed.'
    )
    on conflict do nothing;

    insert into public.notifications (user_id, type, title, body)
    select distinct s.seller_user_id, 'order', 'Payment verified for an order',
      'Payment for order ' || v_order.order_number || ' was verified by admin. Please prepare the item(s).'
    from public.order_items oi
    join public.sellers s on s.id = oi.seller_id
    where oi.order_id = v_order.id and s.seller_user_id is not null;

    return jsonb_build_object('status', 'verified', 'order_id', v_order.id);
  end if;

  update public.payment_submissions
  set status = 'rejected',
      reviewed_at = now(),
      reviewed_by = v_admin_id,
      review_note = coalesce(btrim(p_note), '')
  where id = p_submission_id;

  update public.orders
  set payment_status = case when payment_status = 'paid' then payment_status else 'failed' end
  where id = v_order.id;

  insert into public.payment_audit_log (actor_id, actor_email, scope, action, previous_value, new_value)
  values (
    v_admin_id,
    (select email from auth.users where id = v_admin_id),
    'platform',
    'bank_transfer_rejected',
    jsonb_build_object('order_number', v_order.order_number, 'payment_status', v_order.payment_status),
    jsonb_build_object(
      'submission_id', v_submission.id,
      'order_number', v_order.order_number,
      'amount', v_submission.amount,
      'transfer_reference', v_submission.transfer_reference,
      'note', coalesce(btrim(p_note), '')
    )
  );

  insert into public.notifications (user_id, type, title, body)
  values (
    v_order.customer_id,
    'order',
    'Payment could not be verified',
    'Your bank transfer submission for order ' || v_order.order_number || ' could not be verified. ' ||
    case when btrim(coalesce(p_note, '')) = '' then 'Please contact support.' else 'Reason: ' || btrim(p_note) end
  )
  on conflict do nothing;

  return jsonb_build_object('status', 'rejected', 'order_id', v_order.id);
end;
$$;

create or replace function public.admin_list_bank_transfer_submissions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can view payment submissions.';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.submitted_at desc)
    from (
      select
        ps.id,
        ps.order_id,
        o.order_number,
        o.total_amount,
        o.payment_status as order_payment_status,
        o.status as order_status,
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        ps.amount,
        ps.transfer_reference,
        ps.receipt_path,
        ps.status,
        ps.review_note,
        ps.submitted_at,
        ps.reviewed_at,
        coalesce(string_agg(distinct coalesce(sp.business_name, oi.seller_name), ', '), '') as sellers
      from public.payment_submissions ps
      join public.orders o on o.id = ps.order_id
      left join public.order_items oi on oi.order_id = o.id
      left join public.sellers s on s.id = oi.seller_id
      left join public.seller_profiles sp on sp.user_id = s.seller_user_id
      group by ps.id, o.id
      limit 200
    ) x
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_update_bank_transfer_settings(boolean, text, text) from public, anon, authenticated;
grant execute on function public.admin_update_bank_transfer_settings(boolean, text, text) to authenticated;

revoke all on function public.get_bank_transfer_checkout(uuid) from public, anon;
revoke all on function public.submit_bank_transfer_payment(uuid, text, text) from public, anon;
revoke all on function public.admin_review_bank_transfer(uuid, text, text) from public, anon;
revoke all on function public.admin_list_bank_transfer_submissions() from public, anon;
grant execute on function public.get_bank_transfer_checkout(uuid) to authenticated;
grant execute on function public.submit_bank_transfer_payment(uuid, text, text) to authenticated;
grant execute on function public.admin_review_bank_transfer(uuid, text, text) to authenticated;
grant execute on function public.admin_list_bank_transfer_submissions() to authenticated;

-- Allow the new pending_verification status in app logic by widening no existing check constraint
-- on orders.payment_status if present (payments.sql used a check). Make it safe.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%payment_status%'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.orders
  add constraint orders_payment_status_check
  check (payment_status in ('unpaid','awaiting_seller','ready_to_pay','pending_verification','paid','refunded','failed'));

notify pgrst, 'reload schema';
