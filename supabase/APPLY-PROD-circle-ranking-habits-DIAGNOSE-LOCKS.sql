-- UTime | DIAGNOSE LOCKS — Círculo (READ-ONLY, ultra-leve)
-- PRIMEIRO script a rodar se PREFLIGHT consolidado hangueou / SQL Editor parece travado.
-- NÃO altera dados. NÃO termina sessões. NÃO faz count(*) em tabelas de produto.
-- Esperado: retorna em < poucos segundos (timeout local 5s).
-- Role típico: postgres no SQL Editor do Supabase.
--
-- Interpretação rápida:
--   * blocked_now > 0  → outra sessão segura lock; NÃO mate nada sem autorização.
--   * idle_in_xact > 0 → transação aberta ociosa (pode segurar locks).
--   * circle_events_est_rows alto → H_volume antigo (count(*)) era candidato a hang.
--   * Se este script PASSAR rápido e o PREFLIGHT antigo não, use PREFLIGHT-01..N.

begin;

set local statement_timeout = '5s';
set local lock_timeout = '3s';

with my_pid as (
  select pg_backend_pid() as pid
),
activity as (
  select
    a.pid,
    a.usename,
    a.state,
    a.wait_event_type,
    a.wait_event,
    a.xact_start,
    a.query_start,
    a.state_change,
    left(a.query, 160) as query_preview,
    pg_blocking_pids(a.pid) as blockers
  from pg_stat_activity a
  where a.datname = current_database()
    and a.pid <> (select pid from my_pid)
    and a.state is distinct from 'idle'
),
block_pairs as (
  select
    a.pid as blocked_pid,
    b.pid as blocker_pid,
    a.state as blocked_state,
    b.state as blocker_state,
    left(a.query, 120) as blocked_query,
    left(b.query, 120) as blocker_query
  from pg_stat_activity a
  cross join lateral unnest(pg_blocking_pids(a.pid)) as bpid(pid)
  join pg_stat_activity b on b.pid = bpid.pid
  where a.datname = current_database()
),
lock_summary as (
  select
    count(*) filter (where not granted) as waiting_locks,
    count(*) filter (where granted and locktype = 'relation') as granted_relation_locks,
    count(*) filter (where mode ilike '%Exclusive%') as exclusiveish_locks
  from pg_locks
),
volume_est as (
  select
    c.relname,
    coalesce(c.reltuples, 0)::bigint as est_rows,
    pg_size_pretty(pg_relation_size(c.oid)) as rel_size
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relname in (
      'circle_memberships', 'circle_events', 'circle_results',
      'circle_friends', 'circle_closures', 'profiles'
    )
),
fn_presence as (
  select
    to_regprocedure('public.circle_board(text, date, text)') is not null as has_board,
    to_regprocedure('public.circle_close_elapsed()') is not null as has_close,
    to_regprocedure('public.circle_rank_as_of(text, date, date, text)') is not null as has_rank_as_of,
    to_regprocedure('public.circle_trajectory(text, date, text)') is not null as has_trajectory
)
select
  'DIAGNOSE' as check_id,
  case
    when (select count(*) from block_pairs) > 0 then 'WARNING: queries blocked — do not kill without auth'
    when (select count(*) from activity where state = 'idle in transaction') > 0
      then 'WARNING: idle-in-transaction present — may hold locks'
    when (select count(*) from activity where state like 'active' and wait_event_type = 'Lock') > 0
      then 'WARNING: active session waiting on Lock'
    else 'PASS: no blocking / idle-in-xact detected right now'
  end as verdict,
  (select count(*) from block_pairs) as blocked_now,
  (select count(*) from activity where state = 'idle in transaction') as idle_in_xact,
  (select count(*) from activity where state = 'active') as active_now,
  (select waiting_locks from lock_summary) as waiting_locks,
  (select exclusiveish_locks from lock_summary) as exclusiveish_locks,
  (select est_rows from volume_est where relname = 'circle_events') as circle_events_est_rows,
  (select est_rows from volume_est where relname = 'circle_memberships') as circle_memberships_est_rows,
  (select est_rows from volume_est where relname = 'circle_results') as circle_results_est_rows,
  (select est_rows from volume_est where relname = 'circle_friends') as circle_friends_est_rows,
  (select est_rows from volume_est where relname = 'circle_closures') as circle_closures_est_rows,
  (select has_board from fn_presence) as has_circle_board,
  (select has_close from fn_presence) as has_circle_close_elapsed,
  (select has_rank_as_of from fn_presence) as has_circle_rank_as_of,
  (select has_trajectory from fn_presence) as has_circle_trajectory,
  current_user as ran_as,
  now() as observed_at;

-- Detalhe opcional (mesmo resultado rápido): descomente se precisar ver quem bloqueia quem.
-- select 'BLOCK_DETAIL' as check_id, * from block_pairs;
-- select 'ACTIVITY_DETAIL' as check_id, * from activity order by query_start nulls last;
-- select 'VOLUME_EST' as check_id, * from volume_est order by relname;

commit;
