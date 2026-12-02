-- UTime | VERIFY-05 — helpers presentes
-- Pós UNIFIED-SAFE. Read-only. Timeout 5s.

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'VERIFY-05_helpers' as check_id,
  to_regprocedure('public.circle_today()') is not null as has_today,
  to_regprocedure('public.circle_period_start(text, date)') is not null as has_period_start,
  to_regprocedure('public.circle_period_end(text, date)') is not null as has_period_end,
  to_regprocedure('public.circle_day_points(integer, integer, integer)') is not null as has_day_points,
  to_regprocedure('public.circle_close_elapsed()') is not null as has_close,
  to_regprocedure('public.utime_require_premium()') is not null as has_premium,
  case
    when to_regprocedure('public.circle_today()') is null
      or to_regprocedure('public.circle_period_start(text, date)') is null
      or to_regprocedure('public.circle_period_end(text, date)') is null
      or to_regprocedure('public.circle_day_points(integer, integer, integer)') is null
      or to_regprocedure('public.circle_close_elapsed()') is null
      then 'FAIL'
    else 'PASS'
  end as verdict;

commit;
