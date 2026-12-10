-- =============================================================================
-- APPLY · circle friends-as-of (PR #36) — NÃO executar em produção sem o owner
-- =============================================================================
-- Pacote mobile-friendly: 3 arquivos (copie/cole UM bloco por vez, nesta ordem).
--   01 schema  → APPLY-PROD-circle-friends-as-of-01-schema.sql
--   02 helper  → APPLY-PROD-circle-friends-as-of-02-helper-rpc.sql
--   03 board   → APPLY-PROD-circle-friends-as-of-03-board-rpc.sql
-- Monolítico equivalente: APPLY-PROD-circle-friends-as-of.sql
--
-- Pré: DIAGNOSE-PROD-circle-friends-as-of-READ-ONLY.sql
-- Pós: VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql
-- Rollback: ROLLBACK-PROD-circle-friends-as-of.sql
--
-- Anti-hang: lock_timeout + statement_timeout em cada bloco.
-- Idempotente: IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS.
-- Sem data loss: soft-delete; arestas hard-deleted pré-APPLY irrecuperáveis.
-- =============================================================================

-- >>> BLOCO 2 / 3 — Helper as_of + mutators (accept/remove/search active-only)
-- Arquivo: APPLY-PROD-circle-friends-as-of-02-helper-rpc.sql

-- ############################################################################
-- BLOCO 2 / 3 — Helper + mutators (accept / remove / search)
-- ############################################################################
begin;
set local lock_timeout = '8s';
set local statement_timeout = '60s';

do $pre2$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
  ) then
    raise exception 'FRIENDS_AS_OF BLOCKED: rode BLOCO 1 antes (revoked_at ausente)';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'edge_id'
  ) then
    raise exception 'FRIENDS_AS_OF BLOCKED: rode BLOCO 1 antes (edge_id ausente)';
  end if;
end;
$pre2$;

-- Instantâneo: mutual friendship ativa em as_of (inclusive).
create or replace function public.circle_are_friends_as_of(
  viewer uuid,
  peer uuid,
  as_of timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    viewer is not null
    and peer is not null
    and viewer <> peer
    and as_of is not null
    and exists (
      select 1
      from public.circle_friends forward
      where forward.owner_id = viewer
        and forward.friend_id = peer
        and forward.created_at <= as_of
        and (forward.revoked_at is null or forward.revoked_at > as_of)
    )
    and exists (
      select 1
      from public.circle_friends back
      where back.owner_id = peer
        and back.friend_id = viewer
        and back.created_at <= as_of
        and (back.revoked_at is null or back.revoked_at > as_of)
    );
$$;

-- Overload por dia civil (fim do dia America/Sao_Paulo).
create or replace function public.circle_are_friends_as_of(
  viewer uuid,
  peer uuid,
  as_of_day date
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.circle_are_friends_as_of(
    viewer,
    peer,
    (((as_of_day + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') - interval '1 microsecond')
  );
$$;

revoke all on function public.circle_are_friends_as_of(uuid, uuid, timestamptz) from public, anon;
revoke all on function public.circle_are_friends_as_of(uuid, uuid, date) from public, anon;
-- M3-C: helpers sem EXECUTE cliente (board/search DEFINER).
revoke all on function public.circle_are_friends_as_of(uuid, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.circle_are_friends_as_of(uuid, uuid, date) from public, anon, authenticated;

-- Aceite: cria NOVO intervalo se não houver aresta ativa (preserva intervalos revogados).
create or replace function public.circle_accept_friend(friend_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  sender uuid := circle_accept_friend.friend_id;
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  if sender is null or sender = uid then
    raise exception 'invalid friend';
  end if;
  if not exists (
    select 1
    from public.circle_friend_requests request
    where request.from_id = sender
      and request.to_id = uid
  ) then
    raise exception 'friend request missing';
  end if;

  insert into public.circle_friends (owner_id, friend_id)
  select uid, sender
  where not exists (
    select 1 from public.circle_friends active
    where active.owner_id = uid
      and active.friend_id = sender
      and active.revoked_at is null
  );

  insert into public.circle_friends (owner_id, friend_id)
  select sender, uid
  where not exists (
    select 1 from public.circle_friends active
    where active.owner_id = sender
      and active.friend_id = uid
      and active.revoked_at is null
  );

  delete from public.circle_friend_requests request
  where (request.from_id = sender and request.to_id = uid)
     or (request.from_id = uid and request.to_id = sender);
end;
$$;

-- Remoção / bloqueio: soft-delete (não apaga histórico de intervalos).
create or replace function public.circle_remove_friend(friend_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  other uuid := circle_remove_friend.friend_id;
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  if other is null or other = uid then
    raise exception 'invalid friend';
  end if;

  update public.circle_friends friend
  set revoked_at = pg_catalog.now()
  where friend.revoked_at is null
    and (
      (friend.owner_id = uid and friend.friend_id = other)
      or (friend.owner_id = other and friend.friend_id = uid)
    );

  delete from public.circle_friend_requests request
  where (request.from_id = uid and request.to_id = other)
     or (request.from_id = other and request.to_id = uid);
end;
$$;

-- circle_add_friend: checagens de amizade viva = revoked_at is null
create or replace function public.circle_add_friend(friend_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  target uuid := circle_add_friend.friend_id;
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  if not exists (
    select 1
    from public.circle_memberships membership
    where membership.user_id = uid
      and membership.left_at is null
  ) then
    raise exception 'circle enrollment required';
  end if;
  if target is null or target = uid then
    raise exception 'invalid friend';
  end if;
  if not exists (
    select 1
    from public.circle_memberships membership
    where membership.user_id = target
      and membership.left_at is null
  ) then
    raise exception 'friend unavailable';
  end if;
  if exists (
    select 1 from public.circle_friends friend
    where friend.owner_id = uid and friend.friend_id = target and friend.revoked_at is null
  ) and exists (
    select 1 from public.circle_friends friend
    where friend.owner_id = target and friend.friend_id = uid and friend.revoked_at is null
  ) then
    return;
  end if;
  if exists (
    select 1 from public.circle_friend_requests request
    where request.from_id = target and request.to_id = uid
  ) then
    perform public.circle_accept_friend(target);
    return;
  end if;
  insert into public.circle_friend_requests as request (from_id, to_id)
  values (uid, target)
  on conflict on constraint circle_friend_requests_pkey do nothing;
end;
$$;

-- Busca: relação "friend"/"added" só com aresta ATIVA (não intervalo revogado).
create or replace function public.circle_search(query text)
returns table (
  user_id uuid,
  display_name text,
  handle text,
  added boolean,
  relation text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  term text := btrim(coalesce(query, ''));
  handle_term text;
  found uuid;
  used integer;
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  if not exists (
    select 1
    from public.circle_memberships membership
    where membership.user_id = uid
      and membership.left_at is null
  ) then
    raise exception 'circle enrollment required';
  end if;
  if term ~ '^@[a-zA-Z0-9][a-zA-Z0-9._]{1,18}[a-zA-Z0-9]$' then
    handle_term := lower(substring(term from 2));
  elsif term ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    handle_term := null;
  else
    return;
  end if;

  insert into public.circle_lookup_guard as guard (user_id, window_start, attempts)
  values (uid, pg_catalog.now(), 1)
  on conflict (user_id) do update
  set
    window_start = case
      when guard.window_start < pg_catalog.now() - interval '10 minutes' then pg_catalog.now()
      else guard.window_start
    end,
    attempts = case
      when guard.window_start < pg_catalog.now() - interval '10 minutes' then 1
      else guard.attempts + 1
    end
  returning attempts into used;
  if used > 30 then
    raise exception 'lookup limited';
  end if;

  if handle_term is not null then
    select profile.user_id
    into found
    from public.profiles profile
    where lower(profile.public_handle) = handle_term
      and profile.user_id <> uid
    limit 1;
  else
    select account.id
    into found
    from auth.users account
    where lower(account.email) = lower(term)
      and account.id <> uid
    limit 1;
  end if;
  if found is null then
    if handle_term is not null and exists (
      select 1
      from public.profiles profile
      where profile.user_id = uid
        and lower(profile.public_handle) = handle_term
    ) then
      raise exception 'self lookup';
    end if;
    if handle_term is null and exists (
      select 1
      from auth.users account
      where account.id = uid
        and lower(account.email) = lower(term)
    ) then
      raise exception 'self lookup';
    end if;
    return;
  end if;

  return query
  select
    profile.user_id,
    coalesce(nullif(btrim(profile.first_name), ''), 'Sem nome') as display_name,
    coalesce(profile.public_handle, '') as handle,
    public.circle_are_friends_as_of(uid, profile.user_id, pg_catalog.now()) as added,
    case
      when public.circle_are_friends_as_of(uid, profile.user_id, pg_catalog.now()) then 'friend'
      when exists (
        select 1
        from public.circle_friend_requests request
        where request.from_id = uid
          and request.to_id = profile.user_id
      ) then 'sent'
      when exists (
        select 1
        from public.circle_friend_requests request
        where request.from_id = profile.user_id
          and request.to_id = uid
      ) then 'received'
      else 'none'
    end as relation
  from public.profiles profile
  where profile.user_id = found;
end;
$$;

revoke all on function public.circle_accept_friend(uuid) from public, anon;
revoke all on function public.circle_remove_friend(uuid) from public, anon;
revoke all on function public.circle_add_friend(uuid) from public, anon;
revoke all on function public.circle_search(text) from public, anon;
grant execute on function public.circle_accept_friend(uuid) to authenticated;
grant execute on function public.circle_remove_friend(uuid) to authenticated;
grant execute on function public.circle_add_friend(uuid) to authenticated;
grant execute on function public.circle_search(text) to authenticated;

commit;

select 'APPLY-PROD-circle-friends-as-of BLOCO 2/3 OK (se executado)' as status;
