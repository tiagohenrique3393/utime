-- UTime Circle | EDITOR FIX+VERIFY (paste-ready, idempotent)
-- Root cause: VERIFY false-negative. APPLY kept CTE already has
--   (select … order by top.rank_position … limit 200) UNION …
-- Old VERIFY used '\\(select…\\)' which, with standard_conforming_strings=on,
-- matches a literal backslash — never the real parentheses — so verdict was
-- FAIL even when circle_board was correct.
-- This script does NOT recreate RPCs / indexes / close_elapsed.

begin;
set local statement_timeout = '20s';
set local lock_timeout = '3s';

with fn as (
  select p.proname, p.oid, pg_get_function_result(p.oid) as result_type, p.prosecdef
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'circle_board','circle_rank_as_of','circle_trajectory',
      'circle_close_elapsed','utime_require_premium','challenge_is_premium'
    )
),
board as (select * from fn where proname = 'circle_board' limit 1),
traj as (select * from fn where proname = 'circle_trajectory' limit 1),
rank_fn as (select * from fn where proname = 'circle_rank_as_of' limit 1),
close_fn as (select * from fn where proname = 'circle_close_elapsed' limit 1),
prem as (select * from fn where proname = 'utime_require_premium' limit 1),
cip as (select * from fn where proname = 'challenge_is_premium' limit 1),
bdef as (
  select case when oid is null then null else pg_get_functiondef(oid) end as d from board
),
tdef as (
  select case when oid is null then null else pg_get_functiondef(oid) end as d from traj
),
rdef as (
  select case when oid is null then null else pg_get_functiondef(oid) end as d from rank_fn
),
cdef as (
  select case when oid is null then null else pg_get_functiondef(oid) end as d from close_fn
),
pdef as (
  select case when oid is null then null else pg_get_functiondef(oid) end as d from prem
),
board_checks as (
  select
    coalesce((select d from bdef) ilike '%limit 200%', false) as has_limit_200,
    coalesce((select d from bdef) ilike '%order by top.rank_position%', false) as has_top_order,
    coalesce((select d from bdef) ilike '%my_rank - 5%', false) as has_nearby_window,
    coalesce((select d from bdef) ~* 'limit[[:space:]]+200[[:space:]]+union', false) as bare_limit_union_bad,
    coalesce(
      (select d from bdef) ~* '\([[:space:]]*select[^)]*limit[[:space:]]+200[[:space:]]*\)',
      false
    ) as union_limit_paren_ok
)
select
  'EDITOR_FIX_VERIFY' as check_id,
  (select oid is not null from board) as has_board,
  (select oid is not null from traj) as has_trajectory,
  (select oid is not null from rank_fn) as has_rank_as_of,
  (select oid is not null from close_fn) as has_close_elapsed,
  (select oid is not null from prem) as has_utime_require_premium,
  (select oid is not null from cip) as has_challenge_is_premium,
  coalesce((select result_type from board) ilike '%second_count%'
    and (select result_type from board) ilike '%third_count%', false) as pass_podium_counts,
  coalesce((select d from bdef) ilike '%utime.close_limit%', false) as board_sets_close_limit,
  coalesce((select d from tdef) ilike '%utime.close_limit%', false) as traj_sets_close_limit,
  coalesce((select d from cdef) ilike '%utime.close_limit%', false) as close_elapsed_limit_aware,
  coalesce((select d from cdef) ilike '%closed_count%', false) as close_elapsed_batch_counter,
  (select has_nearby_window from board_checks) as has_nearby_window,
  (select has_limit_200 from board_checks) as has_limit_200,
  (select has_top_order from board_checks) as has_top_order,
  (select union_limit_paren_ok from board_checks) as union_limit_paren_ok,
  (select bare_limit_union_bad from board_checks) as bare_limit_union_bad,
  coalesce((select d from tdef) ilike '%day_scores%', false) as trajectory_single_pass,
  coalesce((select d from rdef) ilike '%use_frozen%', false) as has_frozen_path,
  coalesce((select d from bdef) ilike '%utime_require_premium%', false) as board_premium_gate,
  coalesce((select d from pdef) ilike '%challenge_is_premium%', false) as premium_uses_challenge_is_premium,
  coalesce((select prosecdef from board) and (select prosecdef from traj)
    and (select prosecdef from rank_fn), false) as all_security_definer,
  exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'circle_memberships_user_cycle_idx'
  ) as has_memberships_cycle_idx,
  exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'circle_results_period_idx'
  ) as has_results_period_idx,
  case
    when (select oid from board) is null
      or (select oid from traj) is null
      or (select oid from rank_fn) is null
      then 'FAIL: RPCs ausentes'
    when (select oid from prem) is null
      then 'FAIL: utime_require_premium ausente'
    when (select oid from cip) is null
      then 'FAIL: challenge_is_premium ausente'
    when (select oid from close_fn) is null
      or not coalesce((select d from cdef) ilike '%utime.close_limit%', false)
      or not coalesce((select d from cdef) ilike '%closed_count%', false)
      then 'FAIL: close_elapsed SEM close_limit'
    when not coalesce((select result_type from board) ilike '%second_count%'
      and (select result_type from board) ilike '%third_count%', false)
      then 'FAIL: podium columns'
    when (select bare_limit_union_bad from board_checks)
      then 'FAIL: bare LIMIT 200 UNION (precisa parênteses)'
    when not (select union_limit_paren_ok from board_checks)
      or not (select has_limit_200 from board_checks)
      or not (select has_top_order from board_checks)
      then 'FAIL: kept CTE sem (select … limit 200)'
    when not coalesce((select d from bdef) ilike '%utime.close_limit%', false)
      or not coalesce((select d from tdef) ilike '%utime.close_limit%', false)
      then 'FAIL: board/trajectory sem close_limit'
    when not (select has_nearby_window from board_checks)
      or not coalesce((select d from tdef) ilike '%day_scores%', false)
      or not coalesce((select d from rdef) ilike '%use_frozen%', false)
      then 'FAIL: math/payload markers'
    when not coalesce((select d from pdef) ilike '%challenge_is_premium%', false)
      then 'FAIL: premium wrapper sem challenge_is_premium'
    else 'PASS'
  end as verdict;

commit;
