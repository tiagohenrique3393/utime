-- UTime | PREFLIGHT-09 — I timezone America/Sao_Paulo
-- Rode SOZINHO. Read-only. Timeout 8s (um pg_get_functiondef pequeno).

begin;
set local statement_timeout = '8s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-09_I_tz' as check_id,
  case
    when to_regprocedure('public.circle_today()') is null then 'FAIL: circle_today ausente'
    when pg_get_functiondef('public.circle_today()'::regprocedure) ilike '%America/Sao_Paulo%'
      then 'PASS'
    else 'RISK: circle_today sem America/Sao_Paulo explícito no corpo'
  end as verdict;

commit;
