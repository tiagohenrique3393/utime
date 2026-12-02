-- UTime | PREFLIGHT-08 — H volume ESTIMATES (anti-hang)
-- Rode SOZINHO. Read-only. Timeout 5s.
-- USA pg_class.reltuples — NÃO faz count(*) em circle_events / outras tabelas.
-- (O PREFLIGHT consolidado antigo hangueava aqui com count(*).)

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-08_H_volume_est' as check_id,
  c.relname,
  coalesce(c.reltuples, 0)::bigint as est_rows,
  pg_size_pretty(pg_relation_size(c.oid)) as rel_size,
  'PASS: estimate only (not exact count)' as verdict
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'circle_memberships', 'circle_events', 'circle_results',
    'circle_friends', 'circle_closures'
  )
order by c.relname;

commit;
