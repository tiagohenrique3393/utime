-- UTime | VERIFY BEFORE READ-ONLY — Pacote C (circle_are_friends_as_of ×2)
-- Colar NO SQL Editor ANTES de autorizar APPLY de
--   PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql
-- NÃO altera dados / funções. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
--
-- Estado esperado HOJE (prod pré-APPLY C):
--   * ambos overloads presentes
--   * authenticated TEM EXECUTE → C02 = WARN (oráculo; motivo do fix)
--   * board (e tipicamente search) ainda referenciam o helper
-- Se C02 já PASS → NÃO re-APPLY C.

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
    end as anon_ts,
    case
      when to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is null then false
      else has_function_privilege('anon', 'public.circle_are_friends_as_of(uuid,uuid,date)', 'EXECUTE')
    end as anon_day
),
board_def as (
  select
    case
      when to_regprocedure('public.circle_board(text,date,text)') is null then null
      else pg_get_functiondef('public.circle_board(text,date,text)'::regprocedure)
    end as def
),
search_def as (
  select
    case
      when to_regprocedure('public.circle_search(text)') is null then null
      else pg_get_functiondef('public.circle_search(text)'::regprocedure)
    end as def
)
select * from (
  select
    'C00_helpers_present'::text as row_id,
    format('has_ts=%s has_day=%s', (select has_ts from helpers), (select has_day from helpers))::text as detail,
    case when (select has_ts from helpers) and (select has_day from helpers) then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'C01_anon_no_exec',
    format('anon_ts=%s anon_day=%s', (select anon_ts from helpers), (select anon_day from helpers)),
    case
      when not (select anon_ts from helpers) and not (select anon_day from helpers) then 'PASS'
      else 'WARN'
    end
  union all
  select
    'C02_auth_exec_pre_apply',
    format('auth_ts=%s auth_day=%s', (select auth_ts from helpers), (select auth_day from helpers)),
    case
      when not (select auth_ts from helpers) and not (select auth_day from helpers) then 'PASS'
      else 'WARN'
    end
  union all
  select
    'C03_board_uses_helper',
    format(
      'board_refs=%s',
      coalesce((select def from board_def) ilike '%circle_are_friends_as_of%', false)
    ),
    case
      when (select def from board_def) is null then 'FAIL'
      when coalesce((select def from board_def) ilike '%circle_are_friends_as_of%', false) then 'PASS'
      else 'WARN'
    end
  union all
  select
    'C04_search_uses_helper',
    format(
      'search_refs=%s',
      coalesce((select def from search_def) ilike '%circle_are_friends_as_of%', false)
    ),
    case
      when (select def from search_def) is null then 'INFO'
      when coalesce((select def from search_def) ilike '%circle_are_friends_as_of%', false) then 'PASS'
      else 'INFO'
    end
) q
order by row_id;
