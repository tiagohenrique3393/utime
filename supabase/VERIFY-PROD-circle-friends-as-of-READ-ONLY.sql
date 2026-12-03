-- =============================================================================
-- VERIFY READ-ONLY · friends-as-of
-- =============================================================================
-- SOMENTE PÓS-APPLY. Preferir após:
--   APPLY-PROD-circle-friends-as-of-CONSOLIDATED.sql  (1 TX — recomendado)
-- ou blocos 01→02→03 / monolítico legado.
-- Não substitui o DIAGNOSE/STATE. Pré-APPLY: DIAGNOSE-…-READ-ONLY.sql ou STATE.
--
-- Este script NÃO referencia estaticamente colunas revoked_at/edge_id em queries
-- contra public.circle_friends — só information_schema / pg_catalog / pg_get_functiondef
-- (match textual). Assim não dispara ERROR 42703; pré-APPLY (ou só bloco 1)
-- retorna verdict FAIL (ex.: rank_as_of sem helper).
-- Cole no SQL Editor. Sem DDL/DML. Catálogo + definição de funções.
-- Esperado após CONSOLIDATED completo: verdict = PASS.
-- =============================================================================
begin;
set local statement_timeout = '20s';
set local lock_timeout = '3s';

with cols as (
  select
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
    ) as has_revoked_at,
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'edge_id'
    ) as has_edge_id
),
idx as (
  select
    exists (
      select 1 from pg_indexes
      where schemaname = 'public' and indexname = 'circle_friends_active_uq'
    ) as has_active_uq,
    exists (
      select 1 from pg_indexes
      where schemaname = 'public' and indexname = 'circle_friends_as_of_idx'
    ) as has_as_of_idx
),
fn as (
  select p.proname, p.oid, pg_get_functiondef(p.oid) as def, p.prosecdef
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and (
      p.proname in (
        'circle_rank_as_of', 'circle_board', 'circle_trajectory',
        'circle_accept_friend', 'circle_remove_friend', 'circle_add_friend'
      )
      or (p.proname = 'circle_are_friends_as_of')
    )
),
helper_ts as (
  select oid, def from fn
  where proname = 'circle_are_friends_as_of'
    and pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone'
  limit 1
),
helper_day as (
  select oid, def from fn
  where proname = 'circle_are_friends_as_of'
    and pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of_day date'
  limit 1
),
rank_d as (select def from fn where proname = 'circle_rank_as_of' limit 1),
board_d as (select def from fn where proname = 'circle_board' limit 1),
traj_d as (select def from fn where proname = 'circle_trajectory' limit 1),
rm_d as (select def from fn where proname = 'circle_remove_friend' limit 1),
ac_d as (select def from fn where proname = 'circle_accept_friend' limit 1),
priv as (
  select
    has_table_privilege('authenticated', 'public.circle_friends', 'DELETE') as auth_can_delete,
    has_table_privilege('authenticated', 'public.circle_friends', 'UPDATE') as auth_can_update,
    has_table_privilege('authenticated', 'public.circle_friends', 'SELECT') as auth_can_select
)
select
  'FRIENDS_AS_OF_VERIFY' as check_id,
  (select has_revoked_at from cols) as has_revoked_at,
  (select has_edge_id from cols) as has_edge_id,
  (select has_active_uq from idx) as has_active_uq,
  (select has_as_of_idx from idx) as has_as_of_idx,
  (select oid is not null from helper_ts) as has_helper_timestamptz,
  (select oid is not null from helper_day) as has_helper_date,
  coalesce((select def from rank_d) ilike '%circle_are_friends_as_of%', false) as rank_uses_as_of,
  coalesce((select def from board_d) ilike '%circle_are_friends_as_of%', false) as board_uses_as_of,
  coalesce((select def from traj_d) ilike '%circle_are_friends_as_of%', false) as traj_uses_as_of,
  coalesce((select def from traj_d) ilike '%day_scores%', false) as traj_single_pass,
  coalesce((select def from board_d) ilike '%limit 200%', false) as board_limit_200,
  coalesce((select def from board_d) ilike '%my_rank - 5%', false) as board_nearby,
  coalesce((select def from board_d) ilike '%second_count%', false) as board_second_count,
  coalesce((select def from rm_d) ilike '%revoked_at%'
    and (select def from rm_d) not ilike '%delete from public.circle_friends%', false) as remove_is_soft,
  coalesce((select def from ac_d) ilike '%revoked_at is null%', false) as accept_skips_active,
  coalesce((select def from rank_d) ilike '%use_frozen%', false) as has_frozen_path,
  coalesce((select def from board_d) ilike '%utime_require_premium%', false) as board_premium,
  not (select auth_can_delete from priv) as auth_cannot_hard_delete,
  not (select auth_can_update from priv) as auth_cannot_direct_update,
  (select auth_can_select from priv) as auth_can_select,
  to_regclass('public.circle_daily_ranks') is null as daily_ranks_still_absent,
  case
    when not (select has_revoked_at from cols) then 'FAIL: revoked_at ausente'
    when not (select has_edge_id from cols) then 'FAIL: edge_id ausente'
    when not (select has_active_uq from idx) then 'FAIL: active unique index'
    when (select oid is null from helper_ts) or (select oid is null from helper_day)
      then 'FAIL: helper as_of ausente'
    when not coalesce((select def from rank_d) ilike '%circle_are_friends_as_of%', false)
      then 'FAIL: rank_as_of sem helper'
    when not coalesce((select def from board_d) ilike '%circle_are_friends_as_of%', false)
      then 'FAIL: board sem helper'
    when not coalesce((select def from traj_d) ilike '%circle_are_friends_as_of%', false)
      then 'FAIL: trajectory sem helper'
    when not coalesce((select def from rm_d) ilike '%revoked_at%', false)
      then 'FAIL: remove_friend sem soft-delete'
    when (select auth_can_delete from priv)
      then 'FAIL: authenticated ainda pode DELETE hard'
    else 'PASS'
  end as verdict;

rollback;
