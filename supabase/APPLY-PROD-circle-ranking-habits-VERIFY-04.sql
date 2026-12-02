-- UTime | VERIFY-04 — corpos: premium / close_limit / frozen / single-pass
-- Pós UNIFIED-SAFE. Read-only. Timeout 15s (3× pg_get_functiondef).
-- Se timeoutar: rode DIAGNOSE; re-tente uma função por vez (ver comentário).

begin;
set local statement_timeout = '15s';
set local lock_timeout = '3s';

select
  'VERIFY-04_body_guards' as check_id,
  p.proname,
  (pg_get_functiondef(p.oid) ilike '%utime_require_premium%') as has_premium_gate,
  (pg_get_functiondef(p.oid) ilike '%utime.close_limit%') as has_close_limit,
  (pg_get_functiondef(p.oid) ilike '%circle_results%') as touches_results,
  (pg_get_functiondef(p.oid) ilike '%day_scores%'
    or pg_get_functiondef(p.oid) ilike '%use_frozen%') as has_definitive_math,
  case
    when p.proname in ('circle_board', 'circle_trajectory')
      and pg_get_functiondef(p.oid) not ilike '%utime.close_limit%'
      then 'FAIL: close_limit ausente — NÃO usar em produção'
    when p.proname = 'circle_rank_as_of'
      and pg_get_functiondef(p.oid) not ilike '%use_frozen%'
      and pg_get_functiondef(p.oid) not ilike '%period_closed%'
      then 'FAIL: path congelado ausente'
    else 'PASS'
  end as verdict
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('circle_board', 'circle_trajectory', 'circle_rank_as_of');

commit;

-- Se 15s não bastar, rode um por um:
-- select proname, pg_get_functiondef(oid) ilike '%utime.close_limit%'
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname='public' and proname='circle_board';
