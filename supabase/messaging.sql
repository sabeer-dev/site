-- Private customer-to-seller conversations.
-- Run after schema.sql, customer-auth.sql, account-roles.sql,
-- marketplace-upgrade.sql and orders.sql.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  seller_user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null references public.products (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, seller_user_id, product_id),
  check (customer_id <> seller_user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists conversations_customer_updated_idx
  on public.conversations (customer_id, updated_at desc);
create index if not exists conversations_seller_updated_idx
  on public.conversations (seller_user_id, updated_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at desc);
create index if not exists messages_unread_idx
  on public.messages (conversation_id, read_at) where read_at is null;

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

revoke all on public.conversations, public.messages from public, anon, authenticated;
grant select on public.conversations, public.messages to authenticated;

drop policy if exists "Conversation participants read conversations" on public.conversations;
create policy "Conversation participants read conversations" on public.conversations
  for select to authenticated
  using ((select auth.uid()) = customer_id or (select auth.uid()) = seller_user_id);

drop policy if exists "Conversation participants read messages" on public.messages;
create policy "Conversation participants read messages" on public.messages
  for select to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and ((select auth.uid()) = c.customer_id or (select auth.uid()) = c.seller_user_id)
    )
  );

create or replace function public.start_seller_conversation(
  p_product_id text,
  p_seller_id bigint
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer_id uuid := auth.uid();
  v_role text;
  v_seller_user_id uuid;
  v_conversation_id uuid;
begin
  if v_customer_id is null then
    raise exception using errcode = '42501', message = 'Sign in as a customer to message a seller.';
  end if;

  select role into v_role
  from public.account_roles
  where user_id = v_customer_id;
  if v_role is distinct from 'customer' then
    raise exception using errcode = '42501', message = 'Only customer accounts can start a seller conversation.';
  end if;

  select sp.user_id into v_seller_user_id
  from public.sellers s
  join public.seller_profiles sp on sp.user_id = s.seller_user_id
  where s.id = p_seller_id
    and s.product_id = p_product_id
    and s.is_active
    and sp.status = 'active';

  if v_seller_user_id is null or v_seller_user_id = v_customer_id then
    raise exception using errcode = '22023', message = 'This seller listing is not available for messaging.';
  end if;

  insert into public.conversations (customer_id, seller_user_id, product_id)
  values (v_customer_id, v_seller_user_id, p_product_id)
  on conflict (customer_id, seller_user_id, product_id)
  do update set updated_at = now()
  returning id into v_conversation_id;

  return v_conversation_id;
end;
$$;

create or replace function public.send_marketplace_message(
  p_conversation_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_conversation public.conversations;
  v_message public.messages;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to send a message.';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 3000 then
    raise exception using errcode = '22023', message = 'Messages must contain between 1 and 3000 characters.';
  end if;

  select * into v_conversation
  from public.conversations
  where id = p_conversation_id
    and (customer_id = v_user_id or seller_user_id = v_user_id)
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'Conversation not found or access denied.';
  end if;

  insert into public.messages (conversation_id, sender_id, body)
  values (p_conversation_id, v_user_id, btrim(p_body))
  returning * into v_message;

  update public.conversations
  set updated_at = v_message.created_at
  where id = p_conversation_id;

  return jsonb_build_object(
    'id', v_message.id,
    'conversation_id', v_message.conversation_id,
    'sender_id', v_message.sender_id,
    'body', v_message.body,
    'created_at', v_message.created_at,
    'read_at', v_message.read_at
  );
end;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_conversation public.conversations;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to read messages.';
  end if;

  select * into v_conversation
  from public.conversations
  where id = p_conversation_id
    and (customer_id = v_user_id or seller_user_id = v_user_id);
  if not found then
    raise exception using errcode = '42501', message = 'Conversation not found or access denied.';
  end if;

  update public.messages
  set read_at = now()
  where conversation_id = p_conversation_id
    and sender_id <> v_user_id
    and read_at is null;

  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function public.list_my_conversations()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in to view conversations.';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'product_id', c.product_id,
        'product_name', p.name,
        'other_party_name', case
          when c.customer_id = v_user_id then coalesce(sp.business_name, 'Seller')
          else coalesce(cp.full_name, 'Customer')
        end,
        'last_message', latest.body,
        'updated_at', c.updated_at,
        'unread_count', (
          select count(*)::integer
          from public.messages m
          where m.conversation_id = c.id
            and m.sender_id <> v_user_id
            and m.read_at is null
        )
      )
      order by c.updated_at desc
    )
    from public.conversations c
    join public.products p on p.id = c.product_id
    left join public.seller_profiles sp on sp.user_id = c.seller_user_id
    left join public.customer_profiles cp on cp.user_id = c.customer_id
    left join lateral (
      select m.body
      from public.messages m
      where m.conversation_id = c.id
      order by m.created_at desc
      limit 1
    ) latest on true
    where c.customer_id = v_user_id or c.seller_user_id = v_user_id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_conversation_messages(p_conversation_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and (c.customer_id = v_user_id or c.seller_user_id = v_user_id)
  ) then
    raise exception using errcode = '42501', message = 'Conversation not found or access denied.';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(recent) order by recent.created_at)
    from (
      select m.id, m.sender_id, m.body, m.created_at, m.read_at
      from public.messages m
      where m.conversation_id = p_conversation_id
      order by m.created_at desc
      limit 200
    ) recent
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.start_seller_conversation(text, bigint) from public, anon;
revoke all on function public.send_marketplace_message(uuid, text) from public, anon;
revoke all on function public.mark_conversation_read(uuid) from public, anon;
revoke all on function public.list_my_conversations() from public, anon;
revoke all on function public.get_conversation_messages(uuid) from public, anon;
grant execute on function public.start_seller_conversation(text, bigint) to authenticated;
grant execute on function public.send_marketplace_message(uuid, text) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.list_my_conversations() to authenticated;
grant execute on function public.get_conversation_messages(uuid) to authenticated;
