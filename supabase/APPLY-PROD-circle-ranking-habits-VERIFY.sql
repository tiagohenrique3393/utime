-- UTime | VERIFY FINAL consolidado (catálogo-only) — pós UNIFIED-SAFE + INDEXES
-- =====================================================================
-- Preferível se a UI travar: VERIFY-01 … VERIFY-07 um a um.
-- Este arquivo = um único SELECT leve (sem count(*) em events / honors).
-- Asserta também que circle_close_elapsed permanece close_limit-aware
-- (UNIFIED-SAFE NÃO deve ter sobrescrito com corpo antigo de circle.sql).
-- Read-only. Timeout 20s. NÃO aplica DDL.

begin;
set local statement_timeout = '20s';
set local lock_timeout = '3s';

with fn as (
  select
    p.proname,
    p.oid,
    pg_get_function_result(p.oid) as result_type,
    p.prosecdef
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'circle_board',
      'circle_rank_as_of',
      'circle_trajectory',
      'circle_close_elapsed'
    )
),
board as (
  select * from fn where proname = 'circle_board' limit 1
),
traj as (
  select * from fn where proname = 'circle_trajectory' limit 1
),
rank_fn as (
  select * from fn where proname = 'circle_rank_as_of' limit 1
),
close_fn as (
  select * from fn where proname = 'circle_close_elapsed' limit 1
),
defs as (
  select
    (select result_type from board) as board_result,
    case when (select oid from board) is null then false
         else pg_get_functiondef((select oid from board)) ilike '%utime.close_limit%' end as board_close_limit,
    case when (select oid from board) is null then false
         else pg_get_functiondef((select oid from board)) ilike '%limit 200%' end as has_top200,
    case when (select oid from board) is null then false
         else pg_get_functiondef((select oid from board)) ilike '%my_rank - 5%' end as has_nearby_window,
    case when (select oid from traj) is null then false
         else pg_get_functiondef((select oid from traj)) ilike '%utime.close_limit%' end as traj_close_limit,
    case when (select oid from traj) is null then false
         else pg_get_functiondef((select oid from traj)) ilike '%day_scores%' end as trajectory_single_pass,
    case when (select oid from rank_fn) is null then false
         else pg_get_functiondef((select oid from rank_fn)) ilike '%use_frozen%' end as has_frozen,
    case when (select oid from board) is null then false
         else pg_get_functiondef((select oid from board)) ilike '%utime_require_premium%' end as has_premium_gate,
    case when (select oid from close_fn) is null then false
         else pg_get_functiondef((select oid from close_fn)) ilike '%utime.close_limit%' end as close_elapsed_limit_aware,
    case when (select oid from close_fn) is null then false
         else pg_get_functiondef((select oid from close_fn)) ilike '%closed_count%' end as close_elapsed_batch_counter,
    coalesce((select prosecdef from board), false)
      and coalesce((select prosecdef from traj), false)
      and coalesce((select prosecdef from rank_fn), false)
      and coalesce((select prosecdef from close_fn), false) as all_definer
),
grants as (
  select
    bool_and(
      case
        when r.rolname = 'authenticated' then has_function_privilege(r.oid, b.oid, 'EXECUTE')
        when r.rolname in ('anon', 'public') then not has_function_privilege(r.oid, b.oid, 'EXECUTE')
        else true
      end
    ) as board_grants_ok
  from board b
  cross join pg_roles r
  where r.rolname in ('anon', 'authenticated', 'public')
),
close_grants as (
  select
    bool_and(
      case
        when r.rolname = 'authenticated' then has_function_privilege(r.oid, c.oid, 'EXECUTE')
        when r.rolname in ('anon', 'public') then not has_function_privilege(r.oid, c.oid, 'EXECUTE')
        else true
      end
    ) as close_grants_ok
  from close_fn c
  cross join pg_roles r
  where r.rolname in ('anon', 'authenticated', 'public')
),
idx as (
  select
    exists (
      select 1 from pg_indexes
      where schemaname = 'public' and indexname = 'circle_memberships_user_cycle_idx'
    ) as has_memberships_cycle_idx,
    exists (
      select 1 from pg_indexes
      where schemaname = 'public' and indexname = 'circle_results_period_idx'
    ) as has_results_period_idx
)
select
  'VERIFY_FINAL' as check_id,
  (select oid is not null from board) as has_board,
  (select oid is not null from traj) as has_trajectory,
  (select oid is not null from rank_fn) as has_rank_as_of,
  (select oid is not null from close_fn) as has_close_elapsed,
  coalesce((select board_result from defs) ilike '%second_count%'
    and (select board_result from defs) ilike '%third_count%', false) as pass_podium_counts,
  (select board_close_limit from defs) as board_sets_close_limit,
  (select traj_close_limit from defs) as traj_sets_close_limit,
  (select close_elapsed_limit_aware from defs) as close_elapsed_limit_aware,
  (select close_elapsed_batch_counter from defs) as close_elapsed_batch_counter,
  (select has_nearby_window from defs) as has_nearby_window,
  (select trajectory_single_pass from defs) as trajectory_single_pass,
  (select has_frozen from defs) as has_frozen_path,
  (select has_premium_gate from defs) as has_premium_gate,
  (select all_definer from defs) as all_security_definer,
  coalesce((select board_grants_ok from grants), false) as board_grants_ok,
  coalesce((select close_grants_ok from close_grants), false) as close_grants_ok,
  (select has_memberships_cycle_idx from idx) as has_memberships_cycle_idx,
  (select has_results_period_idx from idx) as has_results_period_idx,
  case
    when (select oid from board) is null
      or (select oid from traj) is null
      or (select oid from rank_fn) is null
      then 'FAIL: RPCs ausentes'
    when (select oid from close_fn) is null
      then 'FAIL: circle_close_elapsed ausente'
    when not (select close_elapsed_limit_aware from defs)
      or not (select close_elapsed_batch_counter from defs)
      then 'FAIL: close_elapsed SEM close_limit — NÃO reexecute circle.sql/circle-2; reaplicar close-limit FIX'
    when not (
      (select board_result from defs) ilike '%second_count%'
      and (select board_result from defs) ilike '%third_count%'
    ) then 'FAIL: podium columns'
    when not (select board_close_limit from defs)
      or not (select traj_close_limit from defs)
      then 'FAIL: board/trajectory sem set_config close_limit'
    when not (select has_nearby_window from defs)
      or not (select has_top200 from defs)
      or not (select trajectory_single_pass from defs)
      or not (select has_frozen from defs)
      then 'FAIL: math/payload markers'
    when not (select has_premium_gate from defs)
      then 'FAIL: premium gate'
    when not coalesce((select all_definer from defs), false)
      then 'FAIL: SECURITY DEFINER'
    when not coalesce((select board_grants_ok from grants), false)
      or not coalesce((select close_grants_ok from close_grants), false)
      then 'FAIL: grants'
    else 'PASS'
  end as verdict;

commit;
