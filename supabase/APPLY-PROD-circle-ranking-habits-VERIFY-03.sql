-- UTime | VERIFY-03 — grants authenticated / anon / public
-- Pós UNIFIED-SAFE. Read-only. Timeout 5s.

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'VERIFY-03_grants' as check_id,
  p.proname,
  r.rolname,
  has_function_privilege(r.oid, p.oid, 'EXECUTE') as can_execute,
  case
    when r.rolname = 'authenticated' and has_function_privilege(r.oid, p.oid, 'EXECUTE') then 'PASS'
    when r.rolname in ('anon', 'public') and not has_function_privilege(r.oid, p.oid, 'EXECUTE') then 'PASS'
    when r.rolname = 'service_role' then 'INFO'
    else 'FAIL'
  end as verdict
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
cross join pg_roles r
where n.nspname = 'public'
  and p.proname in ('circle_board', 'circle_rank_as_of', 'circle_trajectory')
  and r.rolname in ('anon', 'authenticated', 'public', 'service_role')
order by p.proname, r.rolname;

commit;
