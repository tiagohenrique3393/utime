-- UTime | PREFLIGHT-04 — B new RPCs (informativo)
-- Rode SOZINHO. Read-only. Timeout 5s.
-- 0 rows / missing = RPCs novas ainda não aplicadas (esperado pré-UNIFIED).

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-04_B_new_rpcs' as check_id,
  to_regprocedure('public.circle_rank_as_of(text, date, date, text)') is not null as has_rank_as_of,
  to_regprocedure('public.circle_trajectory(text, date, text)') is not null as has_trajectory,
  case
    when to_regprocedure('public.circle_rank_as_of(text, date, date, text)') is null
     and to_regprocedure('public.circle_trajectory(text, date, text)') is null
      then 'PASS: ainda não aplicadas (esperado pré-UNIFIED)'
    when to_regprocedure('public.circle_rank_as_of(text, date, date, text)') is not null
     and to_regprocedure('public.circle_trajectory(text, date, text)') is not null
      then 'PASS: já presentes (re-apply UNIFIED-SAFE é idempotente)'
    else 'WARNING: presença parcial — rode UNIFIED-SAFE completo'
  end as verdict;

commit;
