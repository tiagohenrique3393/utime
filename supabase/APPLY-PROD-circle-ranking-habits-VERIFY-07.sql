-- UTime | VERIFY-07 — payload markers (nearby + top200 + single-pass)
-- Pós UNIFIED-SAFE. Read-only. Timeout 15s.

begin;
set local statement_timeout = '15s';
set local lock_timeout = '3s';

select
  'VERIFY-07_board_payload' as check_id,
  (pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure) ilike '%limit 200%') as has_top200,
  (pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure) ilike '%my_rank - 5%') as has_nearby_window,
  (pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure) ilike '%day_scores%') as trajectory_single_pass,
  case
    when to_regprocedure('public.circle_board(text, date, text)') is null
      or to_regprocedure('public.circle_trajectory(text, date, text)') is null
      then 'FAIL: RPCs ausentes'
    when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure) not ilike '%limit 200%'
      then 'FAIL: top200 ausente'
    when pg_get_functiondef('public.circle_board(text, date, text)'::regprocedure) not ilike '%my_rank - 5%'
      then 'FAIL: nearby ausente'
    when pg_get_functiondef('public.circle_trajectory(text, date, text)'::regprocedure) not ilike '%day_scores%'
      then 'FAIL: single-pass ausente'
    else 'PASS'
  end as verdict;

commit;

-- Smoke auth-bound (JWT Premium no SQL Editor; role postgres → 'auth required' esperado):
-- select * from public.circle_board('semana', null, 'todos') limit 5;
-- select * from public.circle_trajectory(
--   'semana', public.circle_period_start('semana', public.circle_today()), 'todos');
-- select * from public.circle_rank_as_of(
--   'semana', public.circle_period_start('semana', public.circle_today()),
--   public.circle_today(), 'todos');
