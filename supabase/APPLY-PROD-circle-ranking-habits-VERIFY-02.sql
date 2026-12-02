-- UTime | VERIFY-02 — board second_count / third_count
-- Pós UNIFIED-SAFE. Read-only. Timeout 5s.

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'VERIFY-02_board_columns' as check_id,
  case
    when to_regprocedure('public.circle_board(text, date, text)') is null then null
    else pg_get_function_result('public.circle_board(text, date, text)'::regprocedure)
  end as result_type,
  case
    when to_regprocedure('public.circle_board(text, date, text)') is null then false
    else (
      pg_get_function_result('public.circle_board(text, date, text)'::regprocedure) ilike '%second_count%'
      and pg_get_function_result('public.circle_board(text, date, text)'::regprocedure) ilike '%third_count%'
    )
  end as pass_podium_counts,
  case
    when to_regprocedure('public.circle_board(text, date, text)') is null then 'FAIL: board ausente'
    when pg_get_function_result('public.circle_board(text, date, text)'::regprocedure) ilike '%second_count%'
     and pg_get_function_result('public.circle_board(text, date, text)'::regprocedure) ilike '%third_count%'
      then 'PASS'
    else 'FAIL: second_count/third_count ausentes'
  end as verdict;

commit;
