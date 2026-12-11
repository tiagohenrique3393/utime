-- =============================================================================
-- APPLY CONSOLIDADO · circle friends-as-of (PR #36) — UMA transação
-- =============================================================================
-- Para o owner no Supabase SQL Editor (desktop): cole ESTE arquivo inteiro UMA vez.
-- NÃO executar em produção sem o owner. Cloud Agent NÃO aplica em prod.
--
-- Substitui a necessidade de colar 01 → 02 → 03 em sequência quando o Editor
-- mobile/fragmentação fez com que só o BLOCO 1 (schema) entrasse em prod.
--
-- Conteúdo (= união idempotente de):
--   APPLY-PROD-circle-friends-as-of-01-schema.sql
--   APPLY-PROD-circle-friends-as-of-02-helper-rpc.sql
--   APPLY-PROD-circle-friends-as-of-03-board-rpc.sql
--
-- Comportamento:
--   • Uma única BEGIN…COMMIT (falha → ROLLBACK total; sem commit parcial)
--   • Schema (bloco 1) IDEMPOTENTE: ADD COLUMN IF NOT EXISTS / índices IF NOT
--     EXISTS / PK só se ainda for (owner_id, friend_id). Seguro se bloco 1
--     já estiver em prod (caso atual: revoked_at/edge_id presentes).
--   • Helpers circle_are_friends_as_of(timestamptz) + (date) (fim do dia SP)
--   • Soft-delete em circle_remove_friend; accept/add sem duplicar aresta ativa
--   • Wire as_of em circle_rank_as_of / circle_board / circle_trajectory
--   • Preserva: pódios/frozen, day_scores single-pass, LIMIT 200 + nearby,
--     Premium/RLS, close_limit em close_elapsed, Sao_Paulo, ties/scoring
--   • NÃO cria circle_daily_ranks
--   • Post-checks internos espelham VERIFY; RAISE → rollback se falhar
--
-- Pré opcional: DIAGNOSE-PROD-circle-friends-as-of-STATE-READ-ONLY.sql
-- Pós obrigatório: VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql → PASS
-- Rollback: ROLLBACK-PROD-circle-friends-as-of.sql
-- =============================================================================

begin;
set local lock_timeout = '8s';
set local statement_timeout = '180s';

-- ############################################################################
-- ETAPA A — Schema temporal (idempotente; no-op se bloco 1 já em prod)
-- ############################################################################
do $pre$
begin
  if to_regclass('public.circle_friends') is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: circle_friends ausente';
  end if;
  if to_regprocedure('public.circle_today()') is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: circle_today ausente';
  end if;
end;
$pre$;

-- Soft-delete temporal (coluna antes de qualquer índice/função que a cite)
alter table public.circle_friends
  add column if not exists revoked_at timestamptz null;

-- Multi-edge: permite intervalos sucessivos (unfriend → re-friend)
-- sem perder o intervalo anterior.
alter table public.circle_friends
  add column if not exists edge_id uuid;

-- Backfill + NOT NULL só depois do ADD (catálogo já vê edge_id neste TX)
update public.circle_friends
set edge_id = gen_random_uuid()
where edge_id is null;

alter table public.circle_friends
  alter column edge_id set default gen_random_uuid();

alter table public.circle_friends
  alter column edge_id set not null;

do $pk$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.circle_friends'::regclass
      and conname = 'circle_friends_pkey'
      and pg_get_constraintdef(oid) ilike '%owner_id%'
  ) then
    alter table public.circle_friends drop constraint circle_friends_pkey;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.circle_friends'::regclass
      and conname = 'circle_friends_pkey'
  ) then
    alter table public.circle_friends add constraint circle_friends_pkey primary key (edge_id);
  end if;
end;
$pk$;

-- No máximo UMA aresta ativa por par direcionado
create unique index if not exists circle_friends_active_uq
  on public.circle_friends (owner_id, friend_id)
  where revoked_at is null;

create index if not exists circle_friends_as_of_idx
  on public.circle_friends (owner_id, friend_id, created_at);

create index if not exists circle_friends_peer_as_of_idx
  on public.circle_friends (friend_id, owner_id, created_at);

-- Live list: só arestas ativas
create index if not exists circle_friends_owner_active_idx
  on public.circle_friends (owner_id, friend_id)
  where revoked_at is null;

-- RLS: SELECT próprio (histórico incluso para o dono); sem DELETE/UPDATE direto
drop policy if exists circle_friends_delete_own on public.circle_friends;
drop policy if exists circle_friends_update_own on public.circle_friends;

revoke delete on table public.circle_friends from authenticated;
revoke update on table public.circle_friends from authenticated;
revoke insert on table public.circle_friends from authenticated;
grant select on table public.circle_friends to authenticated;

-- SELECT policy já cobre owner_id = auth.uid(); mantém.


-- ############################################################################
-- ETAPA B — Helper as_of + mutators (accept/remove/add/search)
-- ############################################################################
do $pre2$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
  ) then
    raise exception 'FRIENDS_AS_OF BLOCKED: revoked_at ausente após etapa schema';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'edge_id'
  ) then
    raise exception 'FRIENDS_AS_OF BLOCKED: edge_id ausente após etapa schema';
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


-- ############################################################################
-- ETAPA C — RPCs circle_rank_as_of / circle_board / circle_trajectory
-- ############################################################################
do $pre3$
declare
  close_oid oid;
  close_def text;
begin
  if to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: helper circle_are_friends_as_of(date) ausente';
  end if;
  if to_regprocedure('public.utime_require_premium()') is null
     and to_regprocedure('public.challenge_is_premium(uuid)') is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: premium gate ausente';
  end if;
  if to_regprocedure('public.utime_require_premium()') is null then
    -- Cria wrapper mínimo se EDITOR ranking ainda não rodou.
    execute $fn$
      create or replace function public.utime_require_premium()
      returns void
      language plpgsql
      security definer
      set search_path = ''
      as $body$
      begin
        if auth.uid() is null or not public.challenge_is_premium(auth.uid()) then
          raise exception 'O UTime Circle é uma função Premium.';
        end if;
      end;
      $body$;
    $fn$;
    execute 'revoke all on function public.utime_require_premium() from public, anon, authenticated';
  end if;
  close_oid := to_regprocedure('public.circle_close_elapsed()');
  if close_oid is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: circle_close_elapsed ausente';
  end if;
  close_def := pg_get_functiondef(close_oid);
  if close_def not ilike '%utime.close_limit%' or close_def not ilike '%closed_count%' then
    raise exception 'FRIENDS_AS_OF BLOCKED: circle_close_elapsed sem close_limit/closed_count';
  end if;
  if to_regprocedure('public.circle_period_start(text, date)') is null
     or to_regprocedure('public.circle_period_end(text, date)') is null
     or to_regprocedure('public.circle_day_points(integer, integer, integer)') is null then
    raise exception 'FRIENDS_AS_OF BLOCKED: helpers circle_* ausentes';
  end if;
end;
$pre3$;

-- Helper: rank oficial do caller até as_of (amigos = grafo no cutoff).
create or replace function public.circle_rank_as_of(
  period_kind text,
  period_start date,
  as_of date,
  scope text default 'todos'
)
returns table (
  rank_position integer,
  score numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  today date := public.circle_today();
  kind text := period_kind;
  requested date := period_start;
  current_start date;
  period_finish date;
  cutoff date := as_of;
  period_closed boolean;
  use_frozen boolean;
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  perform public.utime_require_premium();
  if kind not in ('semana', 'mes', 'ano') or scope not in ('todos', 'amigos') then
    raise exception 'invalid circle query';
  end if;
  if not exists (
    select 1 from public.circle_memberships membership where membership.user_id = uid
  ) then
    return;
  end if;

  current_start := public.circle_period_start(kind, today);
  if requested <> public.circle_period_start(kind, requested) or requested > current_start then
    raise exception 'invalid period';
  end if;
  period_finish := public.circle_period_end(kind, requested);
  if cutoff < requested then
    return;
  end if;
  if cutoff >= period_finish then
    cutoff := period_finish - 1;
  end if;
  if cutoff > today then
    cutoff := today;
  end if;

  period_closed := requested < current_start;
  use_frozen := period_closed and cutoff >= (period_finish - 1);

  if use_frozen then
    return query
    with visible as (
      select result.user_id, result.score::numeric as score
      from public.circle_results result
      where result.period_kind = kind
        and result.period_start = requested
        and (
          scope = 'todos'
          or result.user_id = uid
          or public.circle_are_friends_as_of(uid, result.user_id, cutoff)
        )
    ),
    ranked as (
      select
        visible.user_id,
        visible.score,
        rank() over (order by visible.score desc)::integer as rk
      from visible
    )
    select ranked.rk, ranked.score
    from ranked
    where ranked.user_id = uid;
    return;
  end if;

  return query
  with members as (
    select membership.user_id
    from public.circle_memberships membership
    where requested = current_start
      and membership.left_at is null
    union
    select result.user_id
    from public.circle_results result
    where requested < current_start
      and result.period_kind = kind
      and result.period_start = requested
  ),
  points as (
    select scored.user_id, sum(scored.day_points)::numeric as score
    from (
      select
        event.user_id,
        public.circle_day_points(
          (count(*) filter (where event.relevance = 'alta'))::integer,
          (count(*) filter (where event.relevance = 'media'))::integer,
          (count(*) filter (where event.relevance = 'baixa'))::integer
        ) as day_points
      from public.circle_events event
      where event.occurred_on >= requested
        and event.occurred_on <= cutoff
        and exists (
          select 1
          from public.circle_memberships cycle
          where cycle.user_id = event.user_id
            and cycle.joined_at <= event.recorded_at
            and (cycle.left_at is null or event.recorded_at < cycle.left_at)
        )
      group by event.user_id, event.occurred_on
    ) scored
    group by scored.user_id
  ),
  visible as (
    select members.user_id, coalesce(points.score, 0)::numeric as score
    from members
    left join points on points.user_id = members.user_id
    where scope = 'todos'
      or members.user_id = uid
      or public.circle_are_friends_as_of(uid, members.user_id, cutoff)
  ),
  ranked as (
    select
      visible.user_id,
      visible.score,
      rank() over (order by visible.score desc)::integer as rk
    from visible
  )
  select ranked.rk, ranked.score
  from ranked
  where ranked.user_id = uid;
end;
$$;

revoke all on function public.circle_rank_as_of(text, date, date, text) from public, anon;
grant execute on function public.circle_rank_as_of(text, date, date, text) to authenticated;

drop function if exists public.circle_board(text, date, text);

create or replace function public.circle_board(
  period_kind text,
  period_start date default null,
  scope text default 'todos'
)
returns table (
  user_id uuid,
  display_name text,
  handle text,
  score numeric,
  rank_position integer,
  podium_count integer,
  first_count integer,
  second_count integer,
  third_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  today date := public.circle_today();
  kind text := period_kind;
  requested date := period_start;
  current_start date;
  period_finish date;
  friends_day date;
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  perform public.utime_require_premium();
  if kind not in ('semana', 'mes', 'ano') or scope not in ('todos', 'amigos') then
    raise exception 'invalid circle query';
  end if;
  if not exists (
    select 1 from public.circle_memberships membership where membership.user_id = uid
  ) then
    return;
  end if;
  current_start := public.circle_period_start(kind, today);
  if requested is null then
    requested := current_start;
  end if;
  if requested <> public.circle_period_start(kind, requested) or requested > current_start then
    raise exception 'invalid period';
  end if;
  perform set_config('utime.close_limit', '2', true);
  perform public.circle_close_elapsed();
  period_finish := public.circle_period_end(kind, requested);
  -- Período fechado: amigos no fim oficial; aberto: amigos "hoje".
  friends_day := case
    when requested < current_start then period_finish - 1
    else least(today, period_finish - 1)
  end;

  return query
  with members as (
    select membership.user_id, null::numeric as stored_score
    from public.circle_memberships membership
    where requested = current_start
      and membership.left_at is null
    union all
    select result.user_id, result.score
    from public.circle_results result
    where requested < current_start
      and result.period_kind = kind
      and result.period_start = requested
  ),
  points as (
    select scored.user_id, sum(scored.day_points)::numeric as score
    from (
      select
        event.user_id,
        public.circle_day_points(
          (count(*) filter (where event.relevance = 'alta'))::integer,
          (count(*) filter (where event.relevance = 'media'))::integer,
          (count(*) filter (where event.relevance = 'baixa'))::integer
        ) as day_points
      from public.circle_events event
      where requested = current_start
        and event.occurred_on >= requested
        and event.occurred_on < period_finish
        and exists (
          select 1
          from public.circle_memberships cycle
          where cycle.user_id = event.user_id
            and cycle.joined_at <= event.recorded_at
            and (cycle.left_at is null or event.recorded_at < cycle.left_at)
        )
      group by event.user_id, event.occurred_on
    ) scored
    group by scored.user_id
  ),
  visible as (
    select
      members.user_id,
      coalesce(members.stored_score, points.score, 0)::numeric as score
    from members
    left join points on points.user_id = members.user_id
    where scope = 'todos'
      or members.user_id = uid
      or public.circle_are_friends_as_of(uid, members.user_id, friends_day)
  ),
  ranked as (
    select
      visible.user_id,
      visible.score,
      rank() over (order by visible.score desc)::integer as rank_position
    from visible
  ),
  me as (
    select ranked.rank_position as my_rank
    from ranked
    where ranked.user_id = uid
  ),
  kept as (
    (select top.user_id from ranked top order by top.rank_position, top.user_id limit 200)
    union select uid
    union
    select neighbor.user_id from ranked neighbor cross join me
    where neighbor.rank_position between greatest(1, me.my_rank - 5) and (me.my_rank + 5)
  )
  select
    ranked.user_id,
    coalesce(nullif(btrim(profile.first_name), ''), 'Sem nome') as display_name,
    coalesce(profile.public_handle, '') as handle,
    ranked.score,
    ranked.rank_position,
    coalesce(honors.podium_count, 0)::integer as podium_count,
    coalesce(honors.first_count, 0)::integer as first_count,
    coalesce(honors.second_count, 0)::integer as second_count,
    coalesce(honors.third_count, 0)::integer as third_count
  from ranked
  join kept on kept.user_id = ranked.user_id
  left join public.profiles profile on profile.user_id = ranked.user_id
  left join (
    select
      result.user_id,
      count(*) filter (where result.rank_position <= 3 and result.score > 0)::integer as podium_count,
      count(*) filter (where result.rank_position = 1 and result.score > 0)::integer as first_count,
      count(*) filter (where result.rank_position = 2 and result.score > 0)::integer as second_count,
      count(*) filter (where result.rank_position = 3 and result.score > 0)::integer as third_count
    from public.circle_results result
    where result.period_kind = kind
    group by result.user_id
  ) honors on honors.user_id = ranked.user_id
  order by ranked.rank_position, display_name, ranked.user_id;
end;
$$;

revoke all on function public.circle_board(text, date, text) from public, anon;
grant execute on function public.circle_board(text, date, text) to authenticated;

create or replace function public.circle_trajectory(
  period_kind text,
  period_start date,
  scope text default 'todos'
)
returns table (
  bucket_key text,
  bucket_label text,
  as_of date,
  rank_position integer,
  score numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  today date := public.circle_today();
  kind text := period_kind;
  requested date := period_start;
  current_start date;
  period_finish date;
  period_closed boolean;
  cursor_day date;
  bucket_end date;
  last_day integer;
  year_i integer;
  month_i integer;
  range_start integer;
  range_end integer;
  i integer;
  label text;
  key text;
  month_start date;
  month_finish date;
  frozen_rank integer;
  frozen_score numeric;
  keys text[] := array[]::text[];
  labels text[] := array[]::text[];
  ends date[] := array[]::date[];
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  perform public.utime_require_premium();
  if kind not in ('semana', 'mes', 'ano') or scope not in ('todos', 'amigos') then
    raise exception 'invalid circle query';
  end if;
  if not exists (
    select 1 from public.circle_memberships membership where membership.user_id = uid
  ) then
    return;
  end if;

  current_start := public.circle_period_start(kind, today);
  if requested <> public.circle_period_start(kind, requested) or requested > current_start then
    raise exception 'invalid period';
  end if;
  perform set_config('utime.close_limit', '2', true);
  perform public.circle_close_elapsed();
  period_finish := public.circle_period_end(kind, requested);
  period_closed := requested < current_start;

  if kind = 'semana' then
    cursor_day := requested;
    while cursor_day < period_finish and cursor_day <= today loop
      label := case extract(isodow from cursor_day)::integer
        when 1 then 'SEG' when 2 then 'TER' when 3 then 'QUA' when 4 then 'QUI'
        when 5 then 'SEX' when 6 then 'SÁB' else 'DOM' end;
      keys := array_append(keys, cursor_day::text);
      labels := array_append(labels, label);
      ends := array_append(ends, cursor_day);
      cursor_day := cursor_day + 1;
    end loop;
  elsif kind = 'mes' then
    year_i := extract(year from requested)::integer;
    month_i := extract(month from requested)::integer;
    last_day := extract(day from (period_finish - 1))::integer;
    for i in 1..4 loop
      range_start := case i when 1 then 1 when 2 then 8 when 3 then 15 else 22 end;
      range_end := case i when 1 then 7 when 2 then 14 when 3 then 21 else last_day end;
      if range_start > last_day then
        continue;
      end if;
      range_end := least(range_end, last_day);
      bucket_end := make_date(year_i, month_i, range_end);
      if bucket_end < requested then
        continue;
      end if;
      if bucket_end > today then
        if extract(day from today)::integer >= range_start
           and today >= requested
           and today < period_finish then
          bucket_end := today;
        else
          exit;
        end if;
      end if;
      label := case i when 1 then '1ª SEM' when 2 then '2ª SEM' when 3 then '3ª SEM' else '4ª SEM' end;
      key := to_char(requested, 'YYYY-MM') || '-w' || range_start::text;
      keys := array_append(keys, key);
      labels := array_append(labels, label);
      ends := array_append(ends, bucket_end);
    end loop;
  else
    year_i := extract(year from requested)::integer;
    for month_i in 1..12 loop
      month_start := make_date(year_i, month_i, 1);
      if month_start > today then
        exit;
      end if;
      month_finish := public.circle_period_end('mes', month_start);
      bucket_end := least(month_finish - 1, today);
      label := case month_i
        when 1 then 'JAN' when 2 then 'FEV' when 3 then 'MAR' when 4 then 'ABR'
        when 5 then 'MAI' when 6 then 'JUN' when 7 then 'JUL' when 8 then 'AGO'
        when 9 then 'SET' when 10 then 'OUT' when 11 then 'NOV' else 'DEZ' end;
      keys := array_append(keys, month_start::text);
      labels := array_append(labels, label);
      ends := array_append(ends, bucket_end);
    end loop;
  end if;

  if coalesce(array_length(ends, 1), 0) = 0 then
    return;
  end if;

  frozen_rank := null;
  frozen_score := null;
  if period_closed then
    select r.rank_position, r.score into frozen_rank, frozen_score
    from public.circle_rank_as_of(kind, requested, period_finish - 1, scope) r
    limit 1;
  end if;

  return query
  with bucket as (
    select
      t.ordinality::integer as ord,
      t.key as b_key,
      t.label as b_label,
      t.as_of as b_as_of
    from unnest(keys, labels, ends) with ordinality as t(key, label, as_of, ordinality)
  ),
  members as (
    select membership.user_id
    from public.circle_memberships membership
    where requested = current_start
      and membership.left_at is null
    union
    select result.user_id
    from public.circle_results result
    where requested < current_start
      and result.period_kind = kind
      and result.period_start = requested
  ),
  day_scores as (
    select
      event.user_id,
      event.occurred_on,
      public.circle_day_points(
        (count(*) filter (where event.relevance = 'alta'))::integer,
        (count(*) filter (where event.relevance = 'media'))::integer,
        (count(*) filter (where event.relevance = 'baixa'))::integer
      ) as day_points
    from public.circle_events event
    where event.occurred_on >= requested
      and event.occurred_on <= least(period_finish - 1, today)
      and exists (
        select 1
        from public.circle_memberships cycle
        where cycle.user_id = event.user_id
          and cycle.joined_at <= event.recorded_at
          and (cycle.left_at is null or event.recorded_at < cycle.left_at)
      )
    group by event.user_id, event.occurred_on
  ),
  -- Amigos: universo por bucket (as_of do fim do bucket) — sem grafo vivo global.
  visible_members as (
    select bucket.ord, bucket.b_key, bucket.b_label, bucket.b_as_of, members.user_id
    from bucket
    cross join members
    where scope = 'todos'
      or members.user_id = uid
      or public.circle_are_friends_as_of(uid, members.user_id, bucket.b_as_of)
  ),
  cumulative as (
    select
      visible_members.ord,
      visible_members.b_key,
      visible_members.b_label,
      visible_members.b_as_of,
      visible_members.user_id,
      coalesce(sum(day_scores.day_points), 0)::numeric as score
    from visible_members
    left join day_scores
      on day_scores.user_id = visible_members.user_id
     and day_scores.occurred_on <= visible_members.b_as_of
    group by
      visible_members.ord,
      visible_members.b_key,
      visible_members.b_label,
      visible_members.b_as_of,
      visible_members.user_id
  ),
  ranked as (
    select
      cumulative.ord,
      cumulative.b_key,
      cumulative.b_label,
      cumulative.b_as_of,
      cumulative.user_id,
      cumulative.score,
      rank() over (partition by cumulative.ord order by cumulative.score desc)::integer as rk
    from cumulative
  ),
  mine as (
    select
      ranked.ord,
      ranked.b_key,
      ranked.b_label,
      ranked.b_as_of,
      ranked.rk,
      ranked.score
    from ranked
    where ranked.user_id = uid
  ),
  max_ord as (
    select max(mine.ord) as last_ord from mine
  )
  select
    mine.b_key,
    mine.b_label,
    mine.b_as_of,
    case
      when period_closed and mine.ord = max_ord.last_ord and frozen_rank is not null
        then frozen_rank
      when coalesce(mine.score, 0) <= 0
        then null
      else mine.rk
    end,
    case
      when period_closed and mine.ord = max_ord.last_ord and frozen_rank is not null
        then coalesce(frozen_score, 0)
      else mine.score
    end
  from mine
  cross join max_ord
  order by mine.ord;
end;
$$;

revoke all on function public.circle_trajectory(text, date, text) from public, anon;
grant execute on function public.circle_trajectory(text, date, text) to authenticated;


-- ############################################################################
-- POST-CHECKS (antes do COMMIT) — espelha VERIFY-PROD-circle-friends-as-of
-- ############################################################################
do $post$
declare
  has_revoked boolean;
  has_edge boolean;
  has_active_uq boolean;
  helper_ts boolean;
  helper_day boolean;
  rank_def text;
  board_def text;
  traj_def text;
  rm_def text;
  ac_def text;
  auth_del boolean;
  verdict text;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
  ) into has_revoked;
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'edge_id'
  ) into has_edge;
  select exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'circle_friends_active_uq'
  ) into has_active_uq;

  helper_ts := to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,timestamptz)') is not null;
  helper_day := to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is not null;

  select pg_get_functiondef(p.oid) into rank_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_rank_as_of' limit 1;

  select pg_get_functiondef(p.oid) into board_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_board' limit 1;

  select pg_get_functiondef(p.oid) into traj_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_trajectory' limit 1;

  select pg_get_functiondef(p.oid) into rm_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_remove_friend' limit 1;

  select pg_get_functiondef(p.oid) into ac_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_accept_friend' limit 1;

  auth_del := has_table_privilege('authenticated', 'public.circle_friends', 'DELETE');

  if not has_revoked then
    verdict := 'FAIL: revoked_at ausente';
  elsif not has_edge then
    verdict := 'FAIL: edge_id ausente';
  elsif not has_active_uq then
    verdict := 'FAIL: active unique index';
  elsif not helper_ts or not helper_day then
    verdict := 'FAIL: helper as_of ausente';
  elsif coalesce(rank_def, '') not ilike '%circle_are_friends_as_of%' then
    verdict := 'FAIL: rank_as_of sem helper';
  elsif coalesce(board_def, '') not ilike '%circle_are_friends_as_of%' then
    verdict := 'FAIL: board sem helper';
  elsif coalesce(traj_def, '') not ilike '%circle_are_friends_as_of%' then
    verdict := 'FAIL: trajectory sem helper';
  elsif coalesce(traj_def, '') not ilike '%day_scores%' then
    verdict := 'FAIL: trajectory sem day_scores single-pass';
  elsif coalesce(board_def, '') not ilike '%limit 200%' then
    verdict := 'FAIL: board sem LIMIT 200';
  elsif coalesce(rm_def, '') not ilike '%revoked_at%'
     or coalesce(rm_def, '') ilike '%delete from public.circle_friends%' then
    verdict := 'FAIL: remove_friend sem soft-delete';
  elsif coalesce(ac_def, '') not ilike '%revoked_at is null%' then
    verdict := 'FAIL: accept sem skip active';
  elsif auth_del then
    verdict := 'FAIL: authenticated ainda pode DELETE hard';
  elsif to_regclass('public.circle_daily_ranks') is not null then
    verdict := 'FAIL: circle_daily_ranks não deve existir';
  else
    verdict := 'PASS';
  end if;

  if verdict <> 'PASS' then
    raise exception 'FRIENDS_AS_OF CONSOLIDATED POST-CHECK %', verdict;
  end if;

  raise notice 'FRIENDS_AS_OF CONSOLIDATED POST-CHECK PASS';
end;
$post$;

commit;

select 'APPLY-PROD-circle-friends-as-of-CONSOLIDATED OK (se executado)' as status;
