-- UTime | VERIFY READ-ONLY pós UNIFIED definitivo (Círculo)
-- Rodar no SQL Editor após APPLY-PROD-circle-ranking-habits-UNIFIED.sql.
-- Não altera dados.

-- 1) Funções / assinaturas / security definer / search_path config
select
  '1_functions' as check_id,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  pg_get_function_result(p.oid) as result_type,
  p.prosecdef as security_definer,
  coalesce(p.proconfig::text, '{}') as config
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('circle_board', 'circle_rank_as_of', 'circle_trajectory', 'circle_close_elapsed', 'utime_require_premium')
order by p.proname, args;

-- 2) PASS se board retorna second_count e third_count
select
  '2_board_columns' as check_id,
  pg_get_function_result('public.circle_board(text, date, text)'::regprocedure) as result_type,
  (pg_get_function_result('public.circle_board(text, date, text)'::regprocedure) ilike '%second_count%'
    and pg_get_function_result('public.circle_board(text, date, text)'::regprocedure) ilike '%third_count%') as pass_podium_counts;

-- 3) Grants: authenticated sim; anon/public não
select
  '3_grants' as check_id,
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

-- 4) Corpo: premium gate + close_limit + frozen path + single-pass markers
select
  '4_body_guards' as check_id,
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

-- 5) Helpers
select
  '5_helpers' as check_id,
  to_regprocedure('public.circle_today()') is not null as has_today,
  to_regprocedure('public.circle_period_start(text, date)') is not null as has_period_start,
  to_regprocedure('public.circle_period_end(text, date)') is not null as has_period_end,
  to_regprocedure('public.circle_day_points(integer, integer, integer)') is not null as has_day_points,
  to_regprocedure('public.circle_close_elapsed()') is not null as has_close,
  to_regprocedure('public.utime_require_premium()') is not null as has_premium;

-- 6) Índices (esperados: events_day + memberships cycle + results period/owner)
select '6_indexes' as check_id, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('circle_events', 'circle_memberships', 'circle_results', 'circle_friends', 'circle_closures')
order by tablename, indexname;

-- 7) Contagens (saúde, sem PII)
select '7_counts' as check_id, 'circle_memberships' as rel, count(*) from public.circle_memberships
union all select '7_counts', 'circle_events', count(*) from public.circle_events
union all select '7_counts', 'circle_results', count(*) from public.circle_results
union all select '7_counts', 'circle_friends', count(*) from public.circle_friends
union all select '7_counts', 'circle_closures', count(*) from public.circle_closures;

-- 8) Honors agregados 1º/2º/3º
select
  '8_honors' as check_id,
  period_kind,
  count(*) filter (where rank_position = 1 and score > 0) as firsts,
  count(*) filter (where rank_position = 2 and score > 0) as seconds,
  count(*) filter (where rank_position = 3 and score > 0) as thirds,
  count(*) filter (where rank_position <= 3 and score > 0) as podium
from public.circle_results
group by period_kind
order by period_kind;

-- 9) Board payload markers (nearby + limit 200) no corpo
select
  '9_board_payload' as check_id,
  (pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure) ilike '%limit 200%') as has_top200,
  (pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure) ilike '%my_rank - 5%') as has_nearby_window,
  (pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure) ilike '%day_scores%') as trajectory_single_pass;

-- 10) Smoke auth-bound (JWT premium no SQL Editor; role postgres → 'auth required' esperado)
-- select * from public.circle_board('semana', null, 'todos') limit 5;
-- select * from public.circle_trajectory('semana', public.circle_period_start('semana', public.circle_today()), 'todos');
-- select * from public.circle_rank_as_of('semana', public.circle_period_start('semana', public.circle_today()), public.circle_today(), 'todos');
