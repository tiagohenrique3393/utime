-- UTime Circle — trajetória de posições + contagens 1º/2º/3º no board.
-- Idempotente. Não altera pontuação oficial, membership, leave ou close_elapsed.
-- America/Sao_Paulo via circle_today / period helpers existentes.
-- Ranks acumulados até as_of usam a mesma fórmula do circle_board (events + memberships).
--
-- Auditoria: preserva set_config('utime.close_limit','2') de circle-friends-fix
-- antes de circle_close_elapsed (evita fechar dezenas/centenas de períodos por request).
-- Executar o script inteiro de uma vez (SQL Editor = uma transação).

begin;

-- ---------------------------------------------------------------------------
-- Helper: rank oficial do usuário autenticado acumulado de period_start até as_of.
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
-- circle_board: adiciona second_count / third_count (contagens reais por lugar).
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
  -- Mantém o limite de fechamento do friends-fix (evita close em massa no board).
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
-- Trajetória: buckets SEMANA / MÊS / ANO com rank acumulado oficial.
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
  got_rank integer;
  got_score numeric;
  month_start date;
  month_finish date;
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

  if kind = 'semana' then
    cursor_day := requested;
    while cursor_day < period_finish and cursor_day <= today loop
      label := case extract(isodow from cursor_day)::integer
        when 1 then 'SEG' when 2 then 'TER' when 3 then 'QUA' when 4 then 'QUI'
        when 5 then 'SEX' when 6 then 'SÁB' else 'DOM' end;
      key := cursor_day::text;
      select r.rank_position, r.score into got_rank, got_score
      from public.circle_rank_as_of(kind, requested, cursor_day, scope) r
      limit 1;
      bucket_key := key;
      bucket_label := label;
      as_of := cursor_day;
      rank_position := got_rank;
      score := coalesce(got_score, 0);
      return next;
      cursor_day := cursor_day + 1;
    end loop;
    return;
  end if;

  if kind = 'mes' then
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
      got_rank := null;
      got_score := null;
      select r.rank_position, r.score into got_rank, got_score
      from public.circle_rank_as_of(kind, requested, bucket_end, scope) r
      limit 1;
      bucket_key := key;
      bucket_label := label;
      as_of := bucket_end;
      rank_position := got_rank;
      score := coalesce(got_score, 0);
      return next;
    end loop;
    return;
  end if;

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
    key := month_start::text;
    got_rank := null;
    got_score := null;
    select r.rank_position, r.score into got_rank, got_score
    from public.circle_rank_as_of('ano', requested, bucket_end, scope) r
    limit 1;
    bucket_key := key;
    bucket_label := label;
    as_of := bucket_end;
    rank_position := got_rank;
    score := coalesce(got_score, 0);
    return next;
  end loop;
end;
$$;

revoke all on function public.circle_trajectory(text, date, text) from public, anon;
grant execute on function public.circle_trajectory(text, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Premium: as funções acima já chamam utime_require_premium quando existir.
-- Este bloco só garante o gate se alguém recriar as RPCs sem o check.
-- Não altera planos, allowlists de e-mail, vitalício nem profiles.plan.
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
