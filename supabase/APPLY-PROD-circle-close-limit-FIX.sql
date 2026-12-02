-- UTime | FIX PREFLIGHT-01 — circle_close_elapsed com utime.close_limit
-- =====================================================================
-- Motivo: prod tem public.circle_close_elapsed() (has_close=true) mas o
-- corpo NÃO referencia utime.close_limit (close_limit_aware=false).
-- Origem canônica: supabase/circle-friends-fix.sql (CREATE OR REPLACE
-- circle_close_elapsed + grants). circle.sql / circle-2.sql são a versão
-- antiga SEM batch limit.
--
-- Semântica (igual friends-fix — NÃO é teto de usuário):
--   * current_setting('utime.close_limit', true) → se numérico, processa
--     no máximo N fechamentos PENDENTES por chamada (contador GLOBAL
--     across semana/mes/ano; return antecipado).
--   * unset / vazio / não-numérico → ilimitado (agendamento externo OK).
--   * circle_board/trajectory do UNIFIED setam '2' por request.
--
-- Seguro: CREATE OR REPLACE apenas desta função; ON CONFLICT DO NOTHING
-- preservado; sem DROP CASCADE; sem DELETE; sem mudanças de Premium/RLS/
-- scores/friends/trophies/math. NÃO roda UNIFIED-SAFE aqui.
--
-- Ordem: 1) este FIX  2) VERIFY (arquivo irmão)  3) re-rodar PREFLIGHT-01
--        → só então UNIFIED-SAFE (outro passo, autorização owner).
-- Cole INTEIRO no SQL Editor. Timeouts falham alto (não hangueiam).

begin;
set local statement_timeout = '30s';
set local lock_timeout = '8s';

-- A tela do ranking fecha no máximo 2 períodos por abertura (via set_config).
-- O agendamento continua chamando circle_close_elapsed() sem limite.
-- A fórmula de pontos não muda.

create or replace function public.circle_close_elapsed()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := public.circle_today();
  kind text;
  current_start date;
  cursor_start date;
  earliest date;
  member_start date;
  last_closed date;
  guard integer;
  period_finish date;
  start_at timestamptz;
  finish_at timestamptz;
  closed_count integer := 0;
  limit_text text := nullif(pg_catalog.current_setting('utime.close_limit', true), '');
  limit_periods integer := case when limit_text ~ '^[0-9]+$' then limit_text::integer else null end;
begin
  foreach kind in array array['semana', 'mes', 'ano'] loop
    current_start := public.circle_period_start(kind, today);
    select max(closure.period_start)
    into last_closed
    from public.circle_closures closure
    where closure.period_kind = kind
      and closure.period_start < current_start;
    if last_closed is not null then
      cursor_start := public.circle_period_end(kind, last_closed);
    else
      select min(public.circle_period_start(kind, event.occurred_on))
      into earliest
      from public.circle_events event;
      select min(public.circle_period_start(kind, (timezone('America/Sao_Paulo', membership.joined_at))::date))
      into member_start
      from public.circle_memberships membership;
      if member_start is not null and (earliest is null or member_start < earliest) then
        earliest := member_start;
      end if;
      cursor_start := earliest;
    end if;
    if cursor_start is null or cursor_start >= current_start then
      continue;
    end if;
    guard := 0;
    while cursor_start < current_start and guard < 800 loop
      if not exists (
        select 1
        from public.circle_closures closure
        where closure.period_kind = kind
          and closure.period_start = cursor_start
      ) then
        period_finish := public.circle_period_end(kind, cursor_start);
        start_at := cursor_start::timestamp at time zone 'America/Sao_Paulo';
        finish_at := period_finish::timestamp at time zone 'America/Sao_Paulo';
        insert into public.circle_results (period_kind, period_start, user_id, score, rank_position)
        select
          kind,
          cursor_start,
          ranked.user_id,
          ranked.score,
          ranked.rank_position
        from (
          select
            member.user_id,
            coalesce(points.score, 0)::numeric(12, 1) as score,
            rank() over (order by coalesce(points.score, 0) desc)::integer as rank_position
          from (
            select distinct membership.user_id
            from public.circle_memberships membership
            where membership.joined_at < finish_at
              and (membership.left_at is null or membership.left_at >= finish_at)
          ) member
          left join (
            select scored.user_id, sum(scored.day_points)::numeric(12, 1) as score
            from (
              select
                event.user_id,
                public.circle_day_points(
                  (count(*) filter (where event.relevance = 'alta'))::integer,
                  (count(*) filter (where event.relevance = 'media'))::integer,
                  (count(*) filter (where event.relevance = 'baixa'))::integer
                ) as day_points
              from public.circle_events event
              where event.occurred_on >= cursor_start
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
          ) points on points.user_id = member.user_id
        ) ranked
        on conflict (period_kind, period_start, user_id) do nothing;
        insert into public.circle_closures (period_kind, period_start)
        values (kind, cursor_start)
        on conflict (period_kind, period_start) do nothing;
        closed_count := closed_count + 1;
        if limit_periods is not null and closed_count >= limit_periods then
          return;
        end if;
      end if;
      cursor_start := public.circle_period_end(kind, cursor_start);
      guard := guard + 1;
    end loop;
  end loop;
end;
$$;

revoke all on function public.circle_close_elapsed() from public, anon;
grant execute on function public.circle_close_elapsed() to authenticated;

commit;
