-- UTime | PREFLIGHT-02 — E helpers (BLOQUEANTE para UNIFIED)
-- Rode SOZINHO. Read-only. Timeout 5s.
-- FAIL → NÃO aplicar UNIFIED-SAFE (faltam helpers de data/pontos).

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-02_E_helpers' as check_id,
  to_regprocedure('public.circle_today()') is not null as has_today,
  to_regprocedure('public.circle_period_start(text, date)') is not null as has_period_start,
  to_regprocedure('public.circle_period_end(text, date)') is not null as has_period_end,
  to_regprocedure('public.circle_day_points(integer, integer, integer)') is not null as has_day_points,
  case
    when to_regprocedure('public.circle_today()') is null
      or to_regprocedure('public.circle_period_start(text, date)') is null
      or to_regprocedure('public.circle_period_end(text, date)') is null
      or to_regprocedure('public.circle_day_points(integer, integer, integer)') is null
    then 'FAIL: helpers ausentes'
    else 'PASS'
  end as verdict;

commit;
