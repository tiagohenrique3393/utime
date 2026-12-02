-- UTime Circle | EDITOR VERIFY (read-only, catálogo)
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
)
select
  'EDITOR_VERIFY' as check_id,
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
  coalesce((select d from bdef) ilike '%my_rank - 5%', false) as has_nearby_window,
  coalesce((select d from bdef) ~* '\\(select[^)]*limit 200\\)', false) as union_limit_paren_ok,
  coalesce((select d from bdef) ~* 'limit 200[[:space:]]+union', false) as bare_limit_union_bad,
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
    when coalesce((select d from bdef) ~* 'limit 200[[:space:]]+union', false)
      then 'FAIL: bare LIMIT 200 UNION (precisa parênteses)'
    when not coalesce((select d from bdef) ~* '\\(select[^)]*limit 200\\)', false)
      then 'FAIL: kept CTE sem (select … limit 200)'
    when not coalesce((select d from bdef) ilike '%utime.close_limit%', false)
      or not coalesce((select d from tdef) ilike '%utime.close_limit%', false)
      then 'FAIL: board/trajectory sem close_limit'
    when not coalesce((select d from bdef) ilike '%my_rank - 5%', false)
      or not coalesce((select d from tdef) ilike '%day_scores%', false)
      or not coalesce((select d from rdef) ilike '%use_frozen%', false)
      then 'FAIL: math/payload markers'
    when not coalesce((select d from pdef) ilike '%challenge_is_premium%', false)
      then 'FAIL: premium wrapper sem challenge_is_premium'
    else 'PASS'
  end as verdict;

commit;
