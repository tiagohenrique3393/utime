-- UTime | PREFLIGHT-07 — G board grants (informativo)
-- Rode SOZINHO. Read-only. Timeout 5s.
-- Após UNIFIED-SAFE: authenticated=true; anon/public=false.

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-07_G_board_grants' as check_id,
  r.rolname,
  case
    when to_regprocedure('public.circle_board(text, date, text)') is null then null
    else has_function_privilege(r.oid, 'public.circle_board(text, date, text)'::regprocedure, 'EXECUTE')
  end as can_execute,
  case
    when to_regprocedure('public.circle_board(text, date, text)') is null then 'FAIL: board ausente'
    when r.rolname = 'authenticated'
      and has_function_privilege(r.oid, 'public.circle_board(text, date, text)'::regprocedure, 'EXECUTE')
      then 'PASS'
    when r.rolname in ('anon', 'public')
      and not has_function_privilege(r.oid, 'public.circle_board(text, date, text)'::regprocedure, 'EXECUTE')
      then 'PASS'
    when r.rolname = 'service_role' then 'INFO'
    else 'WARNING: revisar grants após apply'
  end as verdict
from pg_roles r
where r.rolname in ('anon', 'authenticated', 'public', 'service_role')
order by r.rolname;

commit;
