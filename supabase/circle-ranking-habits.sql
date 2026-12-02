-- UTime Circle — UNIFIED-SAFE FINAL (funções apenas) — conclusão definitiva
-- =====================================================================
-- DEFINITIVO anti-hang: trajetória single-pass, pódios 1º/2º/3º, ranks congelados,
-- close_limit batch-only, nearby±5, topo 200, gates premium. SEM índices aqui.
--
-- GUARDAS OBRIGATÓRIAS (leia antes de colar em prod):
--   1) Este script NÃO recria public.circle_close_elapsed().
--      A versão close_limit-aware (friends-fix / close-limit-FIX) deve JÁ existir.
--      Reaplicar circle.sql ou circle-2.sql em prod é PROIBIDO — sobrescreve o
--      batch limit e reintroduz close ilimitado na abertura do board.
--   2) Pré-check interno RAISE EXCEPTION se close_elapsed ausente ou sem
--      utime.close_limit (fail loud; txn aborta; nada half-applied de board).
--   3) Índices: APPLY-PROD-circle-ranking-habits-INDEXES.sql (pós-COMMIT).
--   4) Sem teto artificial de usuários; payload = top200 ∪ nearby±5 ∪ self.
--
-- Baseline consolidada: PR #23 + #24 antihang + #25 close_limit (pré-requisito).
-- Idempotente. Não DELETE/TRUNCATE. Não desliga RLS. Não Cloudflare.
-- America/Sao_Paulo via circle_today / period helpers existentes.
-- Math: circle_day_points (2 alta / 4 média / 4 baixa essenciais; DAY_CAP 110).
--
-- PRÉ-REQUISITOS owner: DIAGNOSE limpo + close-limit FIX VERIFICADO (PASS) +
-- PREFLIGHT-01 (C) PASS + PREFLIGHT-02 (E) PASS.
-- NÃO aplicar sem autorização explícita. Cole o script INTEIRO (BEGIN…COMMIT).

begin;

-- Anti-hang: se outro backend segurar lock em circle_board / catalogs, falha em 8s.
-- statement_timeout cobre DDL das funções (corpos grandes) sem esperar para sempre.
set local lock_timeout = '8s';
set local statement_timeout = '120s';

-- ---------------------------------------------------------------------------
-- Pré-check de dependências (fail loud). NÃO recria circle_close_elapsed.
-- ---------------------------------------------------------------------------
do $unified_precheck$
declare
  close_oid oid;
  close_def text;
begin
  close_oid := to_regprocedure('public.circle_close_elapsed()');
  if close_oid is null then
    raise exception
      'UNIFIED-SAFE BLOCKED: circle_close_elapsed ausente — aplique APPLY-PROD-circle-close-limit-FIX.sql (NÃO circle.sql/circle-2.sql)';
  end if;
  close_def := pg_get_functiondef(close_oid);
  if close_def not ilike '%utime.close_limit%' then
    raise exception
      'UNIFIED-SAFE BLOCKED: circle_close_elapsed sem close_limit — aplique APPLY-PROD-circle-close-limit-FIX.sql; NUNCA reexecute circle.sql/circle-2.sql';
  end if;
  if close_def not ilike '%closed_count%' then
    raise exception
      'UNIFIED-SAFE BLOCKED: circle_close_elapsed sem batch counter (closed_count) — reaplicar close-limit FIX';
  end if;
  if to_regprocedure('public.circle_today()') is null
     or to_regprocedure('public.circle_period_start(text, date)') is null
     or to_regprocedure('public.circle_period_end(text, date)') is null
     or to_regprocedure('public.circle_day_points(integer, integer, integer)') is null then
    raise exception
      'UNIFIED-SAFE BLOCKED: helpers circle_today/period_*/day_points ausentes';
  end if;
  if to_regclass('public.circle_memberships') is null
     or to_regclass('public.circle_events') is null
     or to_regclass('public.circle_results') is null then
    raise exception
      'UNIFIED-SAFE BLOCKED: tabelas circle_memberships/events/results ausentes';
  end if;
  raise notice 'UNIFIED-SAFE precheck OK: close_limit_aware + helpers + tables';
end;
$unified_precheck$;


-- ---------------------------------------------------------------------------
-- Helper: rank oficial do caller até as_of.
-- Ativo / parcial: events + membership window.
-- Fechado no fim do período: circle_results (congelado) — não reescreve história.
-- ---------------------------------------------------------------------------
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
  -- Fim oficial do período fechado: resultado congelado (não recomputa events).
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
          or (
            exists (
              select 1 from public.circle_friends friend
              where friend.owner_id = uid and friend.friend_id = result.user_id
            )
            and exists (
              select 1 from public.circle_friends back
              where back.owner_id = result.user_id and back.friend_id = uid
            )
          )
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

  -- Período ativo ou bucket intermediário (ainda não no fim fechado): events.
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

-- ---------------------------------------------------------------------------
-- circle_board: second_count / third_count + janela nearby (~10) + topo 200 + eu.
-- Ordem completa calculada; device não recebe o universo inteiro.
-- ---------------------------------------------------------------------------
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
  if requested is null then
    requested := current_start;
  end if;
  if requested <> public.circle_period_start(kind, requested) or requested > current_start then
    raise exception 'invalid period';
  end if;
  -- Limite de fechamento (friends-fix): no máximo 2 períodos por request de UI.
  -- Agendamento externo pode chamar circle_close_elapsed() sem close_limit.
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
          select 1 from public.circle_friends friend
          where friend.owner_id = uid and friend.friend_id = members.user_id
        )
        and exists (
          select 1 from public.circle_friends back
          where back.owner_id = members.user_id and back.friend_id = uid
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
  me as (
    select ranked.rank_position as my_rank
    from ranked
    where ranked.user_id = uid
  ),
  kept as (
    -- Topo navegável (não é teto do universo ranqueado).
    select top.user_id
    from ranked top
    order by top.rank_position, top.user_id
    limit 200
    union
    -- Sempre inclui o caller (ranks profundos 100…1M).
    select uid
    union
    -- Janela nearby ~10 ao redor da posição do caller.
    select neighbor.user_id
    from ranked neighbor
    cross join me
    where neighbor.rank_position between greatest(1, me.my_rank - 5)
                                     and (me.my_rank + 5)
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

-- ---------------------------------------------------------------------------
-- Trajetória: buckets SEMANA / MÊS / ANO com UMA agregação de day_points.
-- Período fechado: último bucket sincronizado com circle_results congelado.
-- ---------------------------------------------------------------------------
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
  -- Mesmo limite do board: close incremental, não backfill completo por request.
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
    -- ANO: rank anual acumulado até o fim de cada mês (sem meses futuros).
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

  -- Congelado oficial (só períodos fechados) para o último bucket.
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

-- ---------------------------------------------------------------------------
-- Premium: RPCs acima já chamam utime_require_premium quando existir.
-- Bloco defensivo se alguém recriar as funções sem o check.
-- Não altera planos, allowlists, vitalício nem profiles.plan.
-- ---------------------------------------------------------------------------
do $premium_gate$
declare
  names text[] := array['circle_board', 'circle_rank_as_of', 'circle_trajectory'];
  fn text;
  def text;
  proc record;
begin
  if to_regprocedure('public.utime_require_premium()') is null then
    raise notice 'utime premium: utime_require_premium ausente — gates condicionais das RPCs já cobrem o caso';
    return;
  end if;
  foreach fn in array names loop
    for proc in
      select p.oid, l.lanname
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      join pg_language l on l.oid = p.prolang
      where n.nspname = 'public'
        and p.proname = fn
    loop
      begin
        if proc.lanname <> 'plpgsql' then
          continue;
        end if;
        def := pg_get_functiondef(proc.oid);
        if def ilike '%utime_require_premium%' then
          raise notice 'utime premium: % já protegida', fn;
          continue;
        end if;
        if def !~* '[[:space:]]begin[[:space:]]' then
          continue;
        end if;
        def := regexp_replace(def, '[[:space:]]begin[[:space:]]', E'\nbegin\n  perform public.utime_require_premium();\n  ', 1, 1, 'i');
        execute def;
        raise notice 'utime premium: % protegida', fn;
      exception
        when others then
          raise notice 'utime premium: % não foi alterada: %', fn, sqlerrm;
      end;
    end loop;
  end loop;
end;
$premium_gate$;

commit;
