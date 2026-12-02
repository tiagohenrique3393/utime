-- UTime | PREFLIGHT-06 — F tables + RLS (informativo / risco)
-- Rode SOZINHO. Read-only. Timeout 5s. Catálogo apenas (sem scan de linhas).

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-06_F_tables_rls' as check_id,
  c.relname,
  c.relrowsecurity as rls,
  case when c.relrowsecurity then 'PASS' else 'RISK: RLS off' end as verdict
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'circle_memberships', 'circle_events', 'circle_results',
    'circle_friends', 'circle_closures', 'profiles'
  )
order by c.relname;

commit;
