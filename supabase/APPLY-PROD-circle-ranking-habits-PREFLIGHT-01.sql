-- UTime | PREFLIGHT-01 — C close_limit (BLOQUEANTE para UNIFIED)
-- Rode SOZINHO no SQL Editor. Read-only. Timeout 8s.
-- FAIL → NÃO aplicar UNIFIED-SAFE; restaurar/aplicar circle-friends-fix antes.

begin;
set local statement_timeout = '8s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-01_C_close_limit' as check_id,
  to_regprocedure('public.circle_close_elapsed()') is not null as has_close,
  case
    when to_regprocedure('public.circle_close_elapsed()') is null then false
    else pg_get_functiondef('public.circle_close_elapsed()'::regprocedure) ilike '%utime.close_limit%'
  end as close_limit_aware,
  case
    when to_regprocedure('public.circle_close_elapsed()') is null
      then 'FAIL: aplique circle-friends-fix antes'
    when pg_get_functiondef('public.circle_close_elapsed()'::regprocedure) not ilike '%utime.close_limit%'
      then 'FAIL: close_elapsed sem close_limit — aplique circle-friends-fix'
    else 'PASS'
  end as verdict;

commit;
