-- UTime | VERIFY-01 — funções / assinaturas / security definer (catálogo)
-- Pós UNIFIED-SAFE. Read-only. Timeout 8s. Rode SOZINHO.

begin;
set local statement_timeout = '8s';
set local lock_timeout = '3s';

select
  'VERIFY-01_functions' as check_id,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  pg_get_function_result(p.oid) as result_type,
  p.prosecdef as security_definer,
  coalesce(p.proconfig::text, '{}') as config,
  case when p.prosecdef then 'PASS' else 'FAIL: not security definer' end as verdict
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'circle_board', 'circle_rank_as_of', 'circle_trajectory',
    'circle_close_elapsed', 'utime_require_premium'
  )
order by p.proname, args;

commit;
