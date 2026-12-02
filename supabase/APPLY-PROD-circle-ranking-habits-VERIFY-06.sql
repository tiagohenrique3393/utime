-- UTime | VERIFY-06 — índices (catálogo) + volume ESTIMATE
-- Pós INDEXES (opcional). Read-only. Timeout 5s.
-- Sem count(*) / sem agregação em circle_results (anti-hang).

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'VERIFY-06_indexes' as check_id,
  indexname,
  tablename,
  case
    when indexname in (
      'circle_memberships_user_cycle_idx',
      'circle_results_period_idx'
    ) then 'PASS: expected index present'
    else 'INFO'
  end as verdict
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'circle_events', 'circle_memberships', 'circle_results',
    'circle_friends', 'circle_closures'
  )
order by tablename, indexname;

commit;
