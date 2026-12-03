-- =============================================================================
-- APPLY OPCIONAL (1/1) — circle_trajectory: score ≤ 0 → rank NULL
-- Repo: utime | PR #36 histórico — NÃO obrigatório para o redesign
-- =============================================================================
-- STATUS: OPCIONAL. Client já filtra score≤0 via verifiedRank.
-- Só aplicar se o owner quiser alinhar o backend ao contrato UI.
-- NÃO executar automaticamente. NÃO faz parte do merge do redesign.
--
-- Ordem: único passo (sem deps de tabela nova).
-- Pré-validações:
--   1) SELECT to_regprocedure('public.circle_trajectory(text, date, text)');
--   2) Diagnose: supabase/DIAGNOSE-PROD-circle-trajectory-score0-null-rank.sql
--   3) Premium / close_limit / RLS intactos (este script só troca a expressão do rank)
-- Pós-testes:
--   select bucket_label, as_of, rank_position, score
--   from public.circle_trajectory(
--     'ano', date_trunc('year', public.circle_today())::date, 'todos')
--   where coalesce(score, 0) <= 0;
--   Esperado: rank_position IS NULL.
-- Rollback:
--   Reaplicar a definição anterior de circle_trajectory a partir de
--   supabase/circle-ranking-habits.sql (versão sem o case score<=0),
--   ou restaurar backup/função do APPLY ranking-habits.
-- Segurança: SECURITY DEFINER + search_path '' preservados; auth.uid(); premium gate.
-- =============================================================================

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
  if to_regprocedure('public.utime_require_premium()') is not null then
    perform public.utime_require_premium();
  end if;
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
  visible_members as (
    select members.user_id
    from members
    where scope = 'todos'
      or members.user_id = uid
      or (
        exists (
          select 1 from public.circle_friends friend
          where friend.owner_id = uid and friend.friend_id = members.user_id
        )
        and exists (
          select 1 from public.circle_friends back
          where back.owner_id = members.user_id and back.friend_id = uid
        )
      )
  ),
  cumulative as (
    select
      bucket.ord,
      bucket.b_key,
      bucket.b_label,
      bucket.b_as_of,
      visible_members.user_id,
      coalesce(sum(day_scores.day_points), 0)::numeric as score
    from bucket
    cross join visible_members
    left join day_scores
      on day_scores.user_id = visible_members.user_id
     and day_scores.occurred_on <= bucket.b_as_of
    group by bucket.ord, bucket.b_key, bucket.b_label, bucket.b_as_of, visible_members.user_id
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

select 'APPLY-PROD-circle-trajectory-score0-null-rank: OPTIONAL — applied in session if executed' as status;
