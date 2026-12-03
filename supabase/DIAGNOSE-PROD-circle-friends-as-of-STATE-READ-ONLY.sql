-- =============================================================================
-- READ-ONLY · ESTADO da migração friends-as-of (PR #36)
-- =============================================================================
-- Identifica exatamente quais pedaços dos APPLY 01/02/03 já estão em produção.
-- Cole no SQL Editor. Sem DDL/DML (só SELECT + DO com SQL dinâmico).
--
-- IMPORTANTE: sem referências estáticas a revoked_at/edge_id em queries contra
-- public.circle_friends (parse quebraria pré-bloco-1). Catálogo + EXECUTE.
--
-- Interpretação rápida:
--   bloco1_schema = DONE  → NÃO rode o bloco 1 de novo
--   bloco2_helper = PENDING → rode APPLY-PROD-…-02-helper-rpc.sql
--   bloco3_board  = PENDING → rode APPLY-PROD-…-03-board-rpc.sql
--   depois: VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql
-- =============================================================================
select set_config('statement_timeout', '8s', true);
select set_config('lock_timeout', '2s', true);

do $state$
declare
  has_cf boolean := to_regclass('public.circle_friends') is not null;
  has_revoked boolean := false;
  has_edge boolean := false;
  pk_is_edge boolean := false;
  has_active_uq boolean := false;
  has_as_of_idx boolean := false;
  has_peer_as_of boolean := false;
  has_owner_active boolean := false;
  helper_ts boolean := false;
  helper_day boolean := false;
  remove_soft boolean := false;
  remove_hard boolean := false;
  accept_active boolean := false;
  rank_uses boolean := false;
  board_uses boolean := false;
  traj_uses boolean := false;
  auth_del boolean := null;
  auth_upd boolean := null;
  auth_sel boolean := null;
  active_n bigint := null;
  revoked_n bigint := null;
  rm_def text;
  ac_def text;
  rank_def text;
  board_def text;
  traj_def text;
  b1 text;
  b2 text;
  b3 text;
  next_step text;
begin
  create temporary table if not exists _friends_as_of_state (
    sort_key int not null,
    check_id text primary key,
    block_hint text not null,
    status text not null,
    detail text not null
  ) on commit preserve rows;

  delete from _friends_as_of_state;

  if not has_cf then
    insert into _friends_as_of_state values
      (0, 'circle_friends', 'pre', 'FAIL', 'tabela public.circle_friends ausente'),
      (90, 'bloco1_schema', '1', 'BLOCKED', 'sem circle_friends'),
      (91, 'bloco2_helper', '2', 'BLOCKED', 'sem circle_friends'),
      (92, 'bloco3_board', '3', 'BLOCKED', 'sem circle_friends'),
      (99, 'next_action', 'all', 'STOP', 'não aplicar friends-as-of sem circle_friends');
    return;
  end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
  ) into has_revoked;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'edge_id'
  ) into has_edge;

  select exists (
    select 1
    from pg_constraint
    where conrelid = 'public.circle_friends'::regclass
      and contype = 'p'
      and pg_get_constraintdef(oid) ilike '%edge_id%'
      and pg_get_constraintdef(oid) not ilike '%owner_id%'
  ) into pk_is_edge;

  select exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'circle_friends_active_uq'
  ) into has_active_uq;

  select exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'circle_friends_as_of_idx'
  ) into has_as_of_idx;

  select exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'circle_friends_peer_as_of_idx'
  ) into has_peer_as_of;

  select exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'circle_friends_owner_active_idx'
  ) into has_owner_active;

  -- identity args (mesmo padrão do VERIFY) — sem static column refs
  select exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'circle_are_friends_as_of'
      and pg_get_function_identity_arguments(p.oid)
        = 'viewer uuid, peer uuid, as_of timestamp with time zone'
  ) into helper_ts;

  select exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'circle_are_friends_as_of'
      and pg_get_function_identity_arguments(p.oid)
        = 'viewer uuid, peer uuid, as_of_day date'
  ) into helper_day;

  select pg_get_functiondef(p.oid)
  into rm_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_remove_friend'
  order by p.oid desc
  limit 1;

  select pg_get_functiondef(p.oid)
  into ac_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_accept_friend'
  order by p.oid desc
  limit 1;

  select pg_get_functiondef(p.oid)
  into rank_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_rank_as_of'
  order by p.oid desc
  limit 1;

  select pg_get_functiondef(p.oid)
  into board_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_board'
  order by p.oid desc
  limit 1;

  select pg_get_functiondef(p.oid)
  into traj_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'circle_trajectory'
  order by p.oid desc
  limit 1;

  remove_soft := coalesce(rm_def, '') ilike '%revoked_at%'
    and coalesce(rm_def, '') not ilike '%delete from public.circle_friends%';
  remove_hard := coalesce(rm_def, '') ilike '%delete from public.circle_friends%';
  accept_active := coalesce(ac_def, '') ilike '%revoked_at is null%';
  rank_uses := coalesce(rank_def, '') ilike '%circle_are_friends_as_of%';
  board_uses := coalesce(board_def, '') ilike '%circle_are_friends_as_of%';
  traj_uses := coalesce(traj_def, '') ilike '%circle_are_friends_as_of%';

  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    auth_del := has_table_privilege('authenticated', 'public.circle_friends', 'DELETE');
    auth_upd := has_table_privilege('authenticated', 'public.circle_friends', 'UPDATE');
    auth_sel := has_table_privilege('authenticated', 'public.circle_friends', 'SELECT');
  end if;

  if has_revoked then
    execute 'select count(*) from public.circle_friends where revoked_at is null' into active_n;
    execute 'select count(*) from public.circle_friends where revoked_at is not null' into revoked_n;
  end if;

  -- Atomic checks
  insert into _friends_as_of_state values
    (1, 'col_revoked_at', '1',
      case when has_revoked then 'DONE' else 'PENDING' end,
      case when has_revoked then 'coluna revoked_at presente' else 'coluna revoked_at ausente' end),
    (2, 'col_edge_id', '1',
      case when has_edge then 'DONE' else 'PENDING' end,
      case when has_edge then 'coluna edge_id presente' else 'coluna edge_id ausente' end),
    (3, 'pk_edge_id', '1',
      case when pk_is_edge then 'DONE' else 'PENDING' end,
      case when pk_is_edge then 'PK em (edge_id)' else 'PK ainda não é edge_id (ou mistura owner_id)' end),
    (4, 'idx_active_uq', '1',
      case when has_active_uq then 'DONE' else 'PENDING' end,
      case when has_active_uq then 'circle_friends_active_uq presente' else 'circle_friends_active_uq ausente' end),
    (5, 'idx_as_of', '1',
      case when has_as_of_idx then 'DONE' else 'PENDING' end,
      case when has_as_of_idx then 'circle_friends_as_of_idx presente' else 'circle_friends_as_of_idx ausente' end),
    (6, 'idx_peer_as_of', '1',
      case when has_peer_as_of then 'DONE' else 'PENDING' end,
      case when has_peer_as_of then 'circle_friends_peer_as_of_idx presente' else 'circle_friends_peer_as_of_idx ausente' end),
    (7, 'idx_owner_active', '1',
      case when has_owner_active then 'DONE' else 'PENDING' end,
      case when has_owner_active then 'circle_friends_owner_active_idx presente' else 'circle_friends_owner_active_idx ausente' end),
    (8, 'auth_delete_revoked', '1',
      case
        when auth_del is null then 'N/A'
        when not auth_del then 'DONE'
        else 'PENDING'
      end,
      case
        when auth_del is null then 'role authenticated ausente'
        when not auth_del then format('authenticated DELETE=false SELECT=%s UPDATE=%s', auth_sel, auth_upd)
        else format('authenticated ainda tem DELETE=true (UPDATE=%s select=%s)', auth_upd, auth_sel)
      end),
    (9, 'rows_active_vs_revoked', '1',
      case when has_revoked then 'INFO' else 'N/A' end,
      case
        when has_revoked then format('active=%s revoked=%s', active_n, revoked_n)
        else 'sem revoked_at — contagem via EXECUTE não rodou'
      end),
    (20, 'helper_ts', '2',
      case when helper_ts then 'DONE' else 'PENDING' end,
      case when helper_ts then 'circle_are_friends_as_of(uuid,uuid,timestamptz) presente'
           else 'helper timestamptz ausente' end),
    (21, 'helper_date', '2',
      case when helper_day then 'DONE' else 'PENDING' end,
      case when helper_day then 'circle_are_friends_as_of(uuid,uuid,date) presente'
           else 'helper date ausente' end),
    (22, 'remove_friend_soft', '2',
      case
        when rm_def is null then 'PENDING'
        when remove_soft then 'DONE'
        when remove_hard then 'PENDING'
        else 'WARN'
      end,
      case
        when rm_def is null then 'circle_remove_friend ausente'
        when remove_soft then 'soft-delete (revoked_at; sem DELETE FROM circle_friends)'
        when remove_hard then 'HARD-delete ainda presente no corpo'
        else 'função existe mas padrão soft/hard inconclusivo'
      end),
    (23, 'accept_friend_active_only', '2',
      case
        when ac_def is null then 'PENDING'
        when accept_active then 'DONE'
        else 'PENDING'
      end,
      case
        when ac_def is null then 'circle_accept_friend ausente'
        when accept_active then 'accept checa revoked_at is null (novo intervalo)'
        else 'accept sem filtro revoked_at is null no corpo'
      end),
    (30, 'rank_uses_helper', '3',
      case
        when rank_def is null then 'PENDING'
        when rank_uses then 'DONE'
        else 'PENDING'
      end,
      case
        when rank_def is null then 'circle_rank_as_of ausente'
        when rank_uses then 'circle_rank_as_of usa circle_are_friends_as_of'
        else 'circle_rank_as_of NÃO usa helper as_of'
      end),
    (31, 'board_uses_helper', '3',
      case
        when board_def is null then 'PENDING'
        when board_uses then 'DONE'
        else 'PENDING'
      end,
      case
        when board_def is null then 'circle_board ausente'
        when board_uses then 'circle_board usa circle_are_friends_as_of'
        else 'circle_board NÃO usa helper as_of'
      end),
    (32, 'traj_uses_helper', '3',
      case
        when traj_def is null then 'PENDING'
        when traj_uses then 'DONE'
        else 'PENDING'
      end,
      case
        when traj_def is null then 'circle_trajectory ausente'
        when traj_uses then 'circle_trajectory usa circle_are_friends_as_of'
        else 'circle_trajectory NÃO usa helper as_of'
      end);

  -- Block rollups
  if has_revoked and has_edge and pk_is_edge and has_active_uq and has_as_of_idx
     and auth_del is not null and not auth_del then
    b1 := 'DONE';
  elsif has_revoked and has_edge then
    b1 := 'PARTIAL';
  else
    b1 := 'PENDING';
  end if;

  if helper_ts and helper_day and remove_soft then
    b2 := 'DONE';
  elsif helper_ts or helper_day or remove_soft then
    b2 := 'PARTIAL';
  else
    b2 := 'PENDING';
  end if;

  if rank_uses and board_uses and traj_uses then
    b3 := 'DONE';
  elsif rank_uses or board_uses or traj_uses then
    b3 := 'PARTIAL';
  else
    b3 := 'PENDING';
  end if;

  if b1 <> 'DONE' then
    next_step := 'Rodar BLOCO 1 (schema) — NÃO esperado se notice BLOCO 1/3 OK já apareceu; reavalie PARTIAL';
  elsif b2 <> 'DONE' then
    next_step := 'Rodar SOMENTE BLOCO 2: APPLY-PROD-circle-friends-as-of-02-helper-rpc.sql';
  elsif b3 <> 'DONE' then
    next_step := 'Rodar SOMENTE BLOCO 3: APPLY-PROD-circle-friends-as-of-03-board-rpc.sql';
  else
    next_step := 'Tudo aplicado — rodar VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql (esperar verdict=PASS)';
  end if;

  insert into _friends_as_of_state values
    (90, 'bloco1_schema', '1', b1,
      'revoked_at + edge_id + PK(edge_id) + active_uq + as_of_idx + auth DELETE revogado'),
    (91, 'bloco2_helper', '2', b2,
      'helper ts+date + remove soft + accept active-only'),
    (92, 'bloco3_board', '3', b3,
      'rank/board/trajectory usam circle_are_friends_as_of'),
    (99, 'next_action', 'all',
      case
        when b1 = 'DONE' and b2 = 'DONE' and b3 = 'DONE' then 'VERIFY'
        when b1 = 'DONE' and b2 <> 'DONE' then 'APPLY_BLOCK_2'
        when b1 = 'DONE' and b2 = 'DONE' and b3 <> 'DONE' then 'APPLY_BLOCK_3'
        when b1 <> 'DONE' then 'APPLY_BLOCK_1'
        else 'REVIEW'
      end,
      next_step);
end;
$state$;

select check_id, block_hint, status, detail
from _friends_as_of_state
order by sort_key;
