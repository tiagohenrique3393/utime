-- UTime | VERIFY POST-APPLY READ-ONLY — circle_are_friends_as_of least-privilege
-- Rodar SOMENTE após APPLY autorizado de PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql
-- NÃO altera dados / funções. Sem mutação (grant/revoke/drop/alter/delete).
-- Esperado: authenticated SEM execute nos 2 overloads; helper ainda presente;
-- board/traj/search ainda referenciam o helper.

with
helpers as (
  select
    to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,timestamptz)') is not null as has_ts,
    to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is not null as has_day,
    case
      when to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,timestamptz)') is null then false
      else has_function_privilege('authenticated', 'public.circle_are_friends_as_of(uuid,uuid,timestamptz)', 'EXECUTE')
    end as auth_ts,
    case
      when to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is null then false
      else has_function_privilege('authenticated', 'public.circle_are_friends_as_of(uuid,uuid,date)', 'EXECUTE')
    end as auth_day,
    case
      when to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,timestamptz)') is null then false
      else has_function_privilege('anon', 'public.circle_are_friends_as_of(uuid,uuid,timestamptz)', 'EXECUTE')
    end as anon_ts
),
board_def as (
  select
    case
      when to_regprocedure('public.circle_board(text,date,text)') is null then null
      else pg_get_functiondef('public.circle_board(text,date,text)'::regprocedure)
    end as def
)
select * from (
  select
    'F01_helpers_present'::text as row_id,
    format('has_ts=%s has_day=%s', (select has_ts from helpers), (select has_day from helpers))::text as detail,
    case when (select has_ts from helpers) and (select has_day from helpers) then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'F02_no_client_execute',
    format(
      'auth_ts=%s auth_day=%s anon_ts=%s',
      (select auth_ts from helpers),
      (select auth_day from helpers),
      (select anon_ts from helpers)
    ),
    case
      when not (select auth_ts from helpers)
       and not (select auth_day from helpers)
       and not (select anon_ts from helpers)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'F03_board_still_uses_helper',
    format(
      'board_refs_helper=%s',
      coalesce((select def from board_def) ilike '%circle_are_friends_as_of%', false)
    ),
    case
      when (select def from board_def) is null then 'FAIL'
      when coalesce((select def from board_def) ilike '%circle_are_friends_as_of%', false) then 'PASS'
      else 'WARN'
    end
) q
order by row_id;
