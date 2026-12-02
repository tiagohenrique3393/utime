-- UTime | VERIFY rápido (catálogo-only) — pós UNIFIED-SAFE + INDEXES
-- Preferível: VERIFY-01 … VERIFY-07 um a um (SQL Editor mostra só o último result set).
-- Este arquivo é um único SELECT leve (sem count(*) em events / honors).
-- Read-only. Timeout 20s.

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
    and p.proname in ('circle_board', 'circle_rank_as_of', 'circle_trajectory')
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
         else pg_get_functiondef((select oid from board)) ilike '%utime_require_premium%' end as has_premium_gate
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
  'VERIFY_FAST' as check_id,
  (select oid is not null from board) as has_board,
  (select oid is not null from traj) as has_trajectory,
  (select oid is not null from rank_fn) as has_rank_as_of,
  coalesce((select board_result from defs) ilike '%second_count%'
    and (select board_result from defs) ilike '%third_count%', false) as pass_podium_counts,
  (select board_close_limit from defs) as has_close_limit,
  (select has_nearby_window from defs) as has_nearby_window,
  (select trajectory_single_pass from defs) as trajectory_single_pass,
  (select has_frozen from defs) as has_frozen_path,
  (select has_premium_gate from defs) as has_premium_gate,
  coalesce((select board_grants_ok from grants), false) as board_grants_ok,
  (select has_memberships_cycle_idx from idx) as has_memberships_cycle_idx,
  (select has_results_period_idx from idx) as has_results_period_idx,
  case
    when (select oid from board) is null
      or (select oid from traj) is null
      or (select oid from rank_fn) is null
      then 'FAIL: RPCs ausentes'
    when not (
      (select board_result from defs) ilike '%second_count%'
      and (select board_result from defs) ilike '%third_count%'
    ) then 'FAIL: podium columns'
    when not (select board_close_limit from defs)
      or not (select traj_close_limit from defs)
      then 'FAIL: close_limit'
    when not (select has_nearby_window from defs)
      or not (select has_top200 from defs)
      or not (select trajectory_single_pass from defs)
      or not (select has_frozen from defs)
      then 'FAIL: math/payload markers'
    when not coalesce((select board_grants_ok from grants), false)
      then 'FAIL: grants'
    else 'PASS'
  end as verdict;

commit;
