-- UTime | PREFLIGHT READ-ONLY — Círculo ranking/habits DEFINITIVO
-- Cole no SQL Editor ANTES do UNIFIED. Não altera dados.
-- Interpretação: cada bloco deve PASSAR nos critérios comentados.

-- A) PASS se circle_board existe; anotar se já tem second_count/third_count
select
  'A_board_signature' as check_id,
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  pg_get_function_result(p.oid) as result_type,
  (pg_get_function_result(p.oid) ilike '%second_count%'
    and pg_get_function_result(p.oid) ilike '%third_count%') as already_has_podium_counts
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'circle_board';

-- B) PASS informativo: 0 rows = RPCs novas ainda não aplicadas
select
  'B_new_rpcs' as check_id,
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('circle_rank_as_of', 'circle_trajectory')
order by 2;

-- C) FAIL BLOQUEANTE se close_elapsed ausente OU sem utime.close_limit
--    (sem close_limit_aware, NÃO aplicar UNIFIED — restaurar friends-fix antes)
select
  'C_close_limit' as check_id,
  to_regprocedure('public.circle_close_elapsed()') is not null as has_close,
  case
    when to_regprocedure('public.circle_close_elapsed()') is null then false
    else pg_get_functiondef('public.circle_close_elapsed()'::regprocedure) ilike '%utime.close_limit%'
  end as close_limit_aware,
  case
    when to_regprocedure('public.circle_close_elapsed()') is null then 'FAIL: aplique circle-friends-fix antes'
    when pg_get_functiondef('public.circle_close_elapsed()'::regprocedure) not ilike '%utime.close_limit%'
      then 'FAIL: close_elapsed sem close_limit — aplique circle-friends-fix'
    else 'PASS'
  end as verdict;

-- D) Premium helpers (informativo; RPCs usam gate condicional)
select
  'D_premium' as check_id,
  to_regprocedure('public.utime_require_premium()') is not null as has_utime_require_premium,
  to_regprocedure('public.challenge_is_premium(uuid)') is not null as has_challenge_is_premium;

-- E) FAIL se faltar helper de data/pontos
select
  'E_helpers' as check_id,
  to_regprocedure('public.circle_today()') is not null as has_today,
  to_regprocedure('public.circle_period_start(text, date)') is not null as has_period_start,
  to_regprocedure('public.circle_period_end(text, date)') is not null as has_period_end,
  to_regprocedure('public.circle_day_points(integer, integer, integer)') is not null as has_day_points,
  case
    when to_regprocedure('public.circle_today()') is null
      or to_regprocedure('public.circle_period_start(text, date)') is null
      or to_regprocedure('public.circle_period_end(text, date)') is null
      or to_regprocedure('public.circle_day_points(integer, integer, integer)') is null
    then 'FAIL: helpers ausentes'
    else 'PASS'
  end as verdict;

-- F) PASS se tabelas existem com RLS ligado
select
  'F_tables_rls' as check_id,
  c.relname,
  c.relrowsecurity as rls,
  case when c.relrowsecurity then 'PASS' else 'RISK: RLS off' end as verdict
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'circle_memberships', 'circle_events', 'circle_results',
    'circle_friends', 'circle_closures', 'profiles'
  )
order by 2;

-- G) Grants atuais do board (anon deve ser false após apply; pré-apply anotar)
select
  'G_board_grants' as check_id,
  r.rolname,
  case
    when to_regprocedure('public.circle_board(text, date, text)') is null then null
    else has_function_privilege(r.oid, 'public.circle_board(text, date, text)'::regprocedure, 'EXECUTE')
  end as can_execute
from pg_roles r
where r.rolname in ('anon', 'authenticated', 'public', 'service_role')
order by 2;

-- H) Volume (sem PII) — cenário de capacidade, não hard limit
select 'H_volume' as check_id, 'circle_memberships' as rel, count(*)::bigint as n from public.circle_memberships
union all select 'H_volume', 'circle_events', count(*) from public.circle_events
union all select 'H_volume', 'circle_results', count(*) from public.circle_results
union all select 'H_volume', 'circle_friends', count(*) from public.circle_friends
union all select 'H_volume', 'circle_closures', count(*) from public.circle_closures;

-- I) circle_today usa America/Sao_Paulo?
select
  'I_tz' as check_id,
  case
    when to_regprocedure('public.circle_today()') is null then 'FAIL: circle_today ausente'
    when pg_get_functiondef('public.circle_today()'::regprocedure) ilike '%America/Sao_Paulo%'
      then 'PASS'
    else 'RISK: circle_today sem America/Sao_Paulo explícito no corpo'
  end as verdict;

-- J) Índices atuais (informativo)
select 'J_indexes' as check_id, indexname, tablename
from pg_indexes
where schemaname = 'public'
  and tablename in ('circle_events', 'circle_memberships', 'circle_results', 'circle_friends', 'circle_closures')
order by tablename, indexname;
