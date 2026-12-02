-- UTime | PREFLIGHT-03 — A board signature (informativo)
-- Rode SOZINHO. Read-only. Timeout 5s.
-- PASS se circle_board existe; anotar se já tem second_count/third_count.

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-03_A_board_signature' as check_id,
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  pg_get_function_result(p.oid) as result_type,
  (pg_get_function_result(p.oid) ilike '%second_count%'
    and pg_get_function_result(p.oid) ilike '%third_count%') as already_has_podium_counts,
  case
    when p.oid is null then 'FAIL: circle_board ausente'
    else 'PASS'
  end as verdict
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'circle_board'
union all
select
  'PREFLIGHT-03_A_board_signature',
  null, null, null, null,
  'FAIL: circle_board ausente'
where not exists (
  select 1
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_board'
);

commit;
