-- Customer/seller support conversations with administrators.
-- Run after schema.sql, customer-auth.sql, account-roles.sql, messaging.sql and admin.sql.

create table if not exists public.support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_role text not null check (user_role in ('customer', 'seller')),
  subject text not null check (char_length(btrim(subject)) between 1 and 160),
  order_id uuid references public.orders (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.support_threads (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'seller', 'admin')),
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  admin_read_at timestamptz
);

create index if not exists support_threads_user_idx on public.support_threads (user_id, updated_at desc);
create index if not exists support_threads_status_idx on public.support_threads (status, updated_at desc);
create index if not exists support_messages_thread_idx on public.support_messages (thread_id, created_at desc);

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_threads, public.support_messages from public, anon, authenticated;

drop policy if exists "Users read own support threads" on public.support_threads;
create policy "Users read own support threads" on public.support_threads
  for select to authenticated
  using ((select auth.uid()) = user_id or public.is_admin());

drop policy if exists "Admins update support threads" on public.support_threads;
create policy "Admins update support threads" on public.support_threads
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Participants read support messages" on public.support_messages;
create policy "Participants read support messages" on public.support_messages
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.support_threads t
      where t.id = thread_id and t.user_id = (select auth.uid())
    )
  );

create or replace function public.start_support_thread(
  p_subject text,
  p_order_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_subject text := left(btrim(coalesce(p_subject, '')), 160);
  v_thread_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to contact support.';
  end if;
  if char_length(v_subject) < 3 then
    raise exception using errcode = '22023', message = 'Enter a short subject for your support message.';
  end if;

  select role into v_role from public.account_roles where user_id = v_user_id;
  if v_role not in ('customer', 'seller') then
    raise exception using errcode = '42501', message = 'Only customer and seller accounts can start a support thread.';
  end if;

  if p_order_id is not null and not exists (
    select 1 from public.orders o
    where o.id = p_order_id and (o.customer_id = v_user_id or o.payment_status = 'paid')
  ) then
    raise exception using errcode = '42501', message = 'Order not found or access denied.';
  end if;

  insert into public.support_threads (user_id, user_role, subject, order_id)
  values (v_user_id, v_role, v_subject, p_order_id)
  returning id into v_thread_id;

  return v_thread_id;
end;
$$;

create or replace function public.send_support_message(
  p_thread_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_thread public.support_threads;
  v_body text := btrim(coalesce(p_body, ''));
  v_role text;
  v_message public.support_messages;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to send a support message.';
  end if;
  if char_length(v_body) not between 1 and 3000 then
    raise exception using errcode = '22023', message = 'Messages must contain between 1 and 3000 characters.';
  end if;

  select * into v_thread from public.support_threads where id = p_thread_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'Support thread not found.';
  end if;

  if public.is_admin() then
    v_role := 'admin';
  elsif v_thread.user_id = v_user_id then
    v_role := v_thread.user_role;
  else
    raise exception using errcode = '42501', message = 'You cannot reply to this support thread.';
  end if;

  if v_thread.status = 'closed' and v_role <> 'admin' then
    raise exception using errcode = '22023', message = 'This support thread has been closed. Start a new one if you need more help.';
  end if;

  insert into public.support_messages (thread_id, sender_id, sender_role, body)
  values (p_thread_id, v_user_id, v_role, v_body)
  returning * into v_message;

  update public.support_threads set updated_at = v_message.created_at where id = p_thread_id;

  if v_role = 'admin' then
    insert into public.notifications (user_id, type, title, body)
    values (v_thread.user_id, 'support', 'Support replied', 'An administrator replied to: ' || v_thread.subject);
  else
    insert into public.notifications (user_id, type, title, body)
    select au.id, 'support', 'New support message', 'New message on "' || v_thread.subject || '"'
    from public.admin_users adm
    join auth.users au on lower(au.email) = lower(adm.email);
  end if;

  return jsonb_build_object(
    'id', v_message.id,
    'thread_id', v_message.thread_id,
    'sender_role', v_message.sender_role,
    'body', v_message.body,
    'created_at', v_message.created_at
  );
end;
$$;

create or replace function public.mark_support_thread_read(p_thread_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_thread public.support_threads;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to read support messages.';
  end if;

  select * into v_thread from public.support_threads where id = p_thread_id;
  if not found then
    raise exception using errcode = '42501', message = 'Support thread not found.';
  end if;

  if public.is_admin() then
    update public.support_messages
    set admin_read_at = now()
    where thread_id = p_thread_id and sender_role <> 'admin' and admin_read_at is null;
  elsif v_thread.user_id = v_user_id then
    update public.support_messages
    set read_at = now()
    where thread_id = p_thread_id and sender_role = 'admin' and read_at is null;
  else
    raise exception using errcode = '42501', message = 'Access denied.';
  end if;

  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function public.list_my_support_threads()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to view support threads.';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.updated_at desc)
    from (
      select t.id, t.subject, t.order_id, t.status, t.user_role, t.created_at, t.updated_at,
        latest.body as last_message,
        (select count(*)::integer from public.support_messages m
         where m.thread_id = t.id and m.sender_role = 'admin' and m.read_at is null) as unread_count
      from public.support_threads t
      left join lateral (
        select m.body from public.support_messages m
        where m.thread_id = t.id order by m.created_at desc limit 1
      ) latest on true
      where t.user_id = v_user_id
      order by t.updated_at desc
      limit 100
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_support_thread_messages(p_thread_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not (
    public.is_admin()
    or exists (select 1 from public.support_threads t where t.id = p_thread_id and t.user_id = v_user_id)
  ) then
    raise exception using errcode = '42501', message = 'Support thread not found or access denied.';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(recent) order by recent.created_at)
    from (
      select id, thread_id, sender_id, sender_role, body, created_at, read_at, admin_read_at
      from public.support_messages
      where thread_id = p_thread_id
      order by created_at desc
      limit 200
    ) recent
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_list_support_threads()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare v_admin_id uuid := auth.uid();
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can view the support inbox.';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.updated_at desc)
    from (
      select t.id, t.subject, t.order_id, t.status, t.user_role, t.user_id,
        coalesce(cp.full_name, sp.business_name, u.email, 'User') as user_name,
        coalesce(u.email, '') as user_email,
        t.created_at, t.updated_at,
        latest.body as last_message,
        (select count(*)::integer from public.support_messages m
         where m.thread_id = t.id and m.sender_role <> 'admin' and m.admin_read_at is null) as unread_count
      from public.support_threads t
      left join auth.users u on u.id = t.user_id
      left join public.customer_profiles cp on cp.user_id = t.user_id
      left join public.seller_profiles sp on sp.user_id = t.user_id
      left join lateral (
        select m.body from public.support_messages m
        where m.thread_id = t.id order by m.created_at desc limit 1
      ) latest on true
      order by t.updated_at desc
      limit 200
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_set_support_thread_status(
  p_thread_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
  v_status text := lower(btrim(coalesce(p_status, '')));
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Only an administrator can update support threads.';
  end if;
  if v_status not in ('open', 'closed') then
    raise exception using errcode = '22023', message = 'Invalid support thread status.';
  end if;

  update public.support_threads set status = v_status, updated_at = now() where id = p_thread_id;
  if not found then
    raise exception using errcode = '22023', message = 'Support thread not found.';
  end if;

  return jsonb_build_object('status', v_status);
end;
$$;

revoke all on function public.start_support_thread(text, uuid) from public, anon;
revoke all on function public.send_support_message(uuid, text) from public, anon;
revoke all on function public.mark_support_thread_read(uuid) from public, anon;
revoke all on function public.admin_list_support_threads() from public, anon;
revoke all on function public.admin_set_support_thread_status(uuid, text) from public, anon;
grant execute on function public.start_support_thread(text, uuid) to authenticated;
grant execute on function public.send_support_message(uuid, text) to authenticated;
grant execute on function public.mark_support_thread_read(uuid) to authenticated;
grant execute on function public.list_my_support_threads() to authenticated;
grant execute on function public.get_support_thread_messages(uuid) to authenticated;
grant execute on function public.admin_list_support_threads() to authenticated;
grant execute on function public.admin_set_support_thread_status(uuid, text) to authenticated;

notify pgrst, 'reload schema';
