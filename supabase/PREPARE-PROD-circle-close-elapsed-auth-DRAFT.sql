-- UTime | PREPARE B — circle_close_elapsed least privilege
-- STATUS PROD 2026-12-10: APPLIED + VALIDATED (não re-aplicar salvo regressão VERIFY).
-- NÃO EXECUTAR automaticamente. Só com autorização explícita do owner.
--
-- Problema (evidência repo): GRANT EXECUTE a authenticated + sem auth.uid() +
-- sem close_limit ⇒ sessão autenticada pode fechar até 800 períodos × 3 kinds
-- via RPC direta (PostgREST), mesmo Free.
--
-- Callers legítimos (código):
--   * circle_board / circle_trajectory (SECURITY DEFINER)
--     → utime_require_premium + set_config('utime.close_limit','2')
--       + perform circle_close_elapsed()
--   * circle_rank_as_of (SECURITY DEFINER + premium) — helper de leitura/rank;
--     NÃO chama close nem seta close_limit (B05 VERIFY = WARN esperado / aceitável;
--     close já ocorreu em board/trajectory ou via cron)
--   * client NUNCA chama circle_close_elapsed (src: só board/trajectory)
--   * pg_cron circle-close-brasilia(+retry) / SQL Editor (auth.uid() null)
--     → fechamento ilimitado intencional
--
-- Mudança mínima compatível com ranking semana/mês/ano:
--   1) REVOKE EXECUTE de authenticated/anon/public (bloqueia RPC direta)
--   2) Defesa em profundidade: se actor autenticado ainda alcançar a função
--      (papel privilegiado / grant futuro), exige Premium + close_limit default 2
--   3) auth.uid() null (cron) permanece sem limite
-- Não altera fórmula de pontos, hábitos, amizades nem policies de storage.
-- Pré-APPLY: VERIFY-BEFORE-circle-close-elapsed-auth-READ-ONLY.sql
-- Rollback: ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql
-- Pós-APPLY: VERIFY-PROD-m3-security-complementar-READ-ONLY.sql +
--            VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql
-- Ordem owner: B → C → D. NÃO misturar com A (avatars Dashboard).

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
  actor uuid := auth.uid();
begin
  -- Callers autenticados não podem disparar fechamento ilimitado.
  -- (RPC direta deve estar REVOKE'd; este gate cobre grant residual / misconfig.)
  if actor is not null then
    if not public.challenge_is_premium(actor) then
      raise exception 'O UTime Circle é uma função Premium.';
    end if;
    if limit_periods is null then
      limit_periods := 2;
    end if;
  end if;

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

-- Least privilege: cliente não precisa de EXECUTE (só board/trajectory DEFINER + cron).
revoke all on function public.circle_close_elapsed() from public, anon, authenticated;

-- Pós-APPLY: VERIFY S02 + VERIFY-POST-APPLY; smoke board Premium (semana/mês/ano);
-- cron ainda fecha sem auth.uid(); RPC direta authenticated deve falhar.
