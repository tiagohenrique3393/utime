-- UTime | ROLLBACK seguro do APPLY definitivo de ranking/habits do Círculo
-- Restaura circle_board à assinatura friends-fix (sem second_count/third_count)
-- e remove circle_rank_as_of / circle_trajectory.
-- NÃO apaga circle_results, memberships, events, friends, closures, profiles.
-- NÃO recalcula scores. NÃO mexe em planos Premium. Sem CASCADE. Sem RLS off.
-- NÃO desfaz o close_limit FIX: este script NÃO recria / NÃO altera
--   public.circle_close_elapsed() (preserva batch utime.close_limit).
-- Requer: circle_close_elapsed close_limit-aware já em prod.
-- NUNCA use circle.sql / circle-2.sql como “rollback” — isso remove close_limit.
-- Executar o script inteiro (BEGIN/COMMIT). Índices do INDEXES.sql ficam
-- (seguros); drope-os manualmente se quiser (comentários no fim).
-- Anti-hang: lock_timeout / statement_timeout — falha alto em vez de hang.
-- NÃO aplicar sem autorização explícita.

begin;

set local lock_timeout = '8s';
set local statement_timeout = '120s';


drop function if exists public.circle_rank_as_of(text, date, date, text);
drop function if exists public.circle_trajectory(text, date, text);
drop function if exists public.circle_board(text, date, text);

-- Board legado (circle-friends-fix.sql) — first_count apenas + close_limit.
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
  first_count integer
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
begin
  if uid is null then
    raise exception 'auth required';
  end if;
  if to_regprocedure('public.utime_require_premium()') is not null then
    perform public.utime_require_premium();
  end if;
  if kind not in ('semana', 'mes', 'ano') or scope not in ('todos', 'amigos') then
    raise exception 'invalid circle query';
  end if;
  if not exists (
    select 1
    from public.circle_memberships membership
    where membership.user_id = uid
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
      or (
        exists (
          select 1
          from public.circle_friends friend
          where friend.owner_id = uid
            and friend.friend_id = members.user_id
        )
        and exists (
          select 1
          from public.circle_friends back
          where back.owner_id = members.user_id
            and back.friend_id = uid
        )
      )
  ),
  ranked as (
    select
      visible.user_id,
      visible.score,
      rank() over (order by visible.score desc)::integer as rank_position
    from visible
  ),
  kept as (
    select ranked.user_id
    from ranked
    where ranked.user_id = uid
       or ranked.user_id in (
         select top.user_id
         from ranked top
         order by top.rank_position, top.user_id
         limit 200
       )
  )
  select
    ranked.user_id,
    coalesce(nullif(btrim(profile.first_name), ''), 'Sem nome') as display_name,
    coalesce(profile.public_handle, '') as handle,
    ranked.score,
    ranked.rank_position,
    coalesce(honors.podium_count, 0)::integer as podium_count,
    coalesce(honors.first_count, 0)::integer as first_count
  from ranked
  join kept on kept.user_id = ranked.user_id
  left join public.profiles profile on profile.user_id = ranked.user_id
  left join (
    select
      result.user_id,
      count(*) filter (where result.rank_position <= 3 and result.score > 0)::integer as podium_count,
      count(*) filter (where result.rank_position = 1 and result.score > 0)::integer as first_count
    from public.circle_results result
    where result.period_kind = kind
    group by result.user_id
  ) honors on honors.user_id = ranked.user_id
  order by ranked.rank_position, display_name, ranked.user_id;
end;
$$;

revoke all on function public.circle_board(text, date, text) from public, anon;
grant execute on function public.circle_board(text, date, text) to authenticated;

commit;

-- Opcional (fora da transação): remover índices adicionados pelo UNIFIED
-- drop index if exists public.circle_memberships_user_cycle_idx;
-- drop index if exists public.circle_results_period_idx;
