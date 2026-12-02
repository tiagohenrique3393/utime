-- UTime | PREFLIGHT-10 — J indexes atuais (informativo)
-- Rode SOZINHO. Read-only. Timeout 5s. Catálogo pg_indexes apenas.

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-10_J_indexes' as check_id,
  indexname,
  tablename,
  'PASS' as verdict
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'circle_events', 'circle_memberships', 'circle_results',
    'circle_friends', 'circle_closures'
  )
order by tablename, indexname;

commit;
