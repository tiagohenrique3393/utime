-- =============================================================================
-- READ-ONLY · leve — pré-diagnose permanência do escopo Amigos (grafo temporal)
-- Cole no SQL Editor. Sem DDL/DML. Sem scans pesados em events/results.
-- =============================================================================
select set_config('statement_timeout', '8s', true);
select set_config('lock_timeout', '2s', true);

-- 1) circle_friends: colunas + soft-delete?
select
  'friends_columns' as check_id,
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'circle_friends'
order by ordinal_position;

select
  'friends_revoked_at' as check_id,
  case
    when exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'circle_friends'
        and column_name = 'revoked_at'
    ) then 'PASS — revoked_at presente'
    else 'WARN — sem revoked_at; Amigos usa grafo VIVO (não histórico)'
  end as verdict;

select
  'friends_edge_id' as check_id,
  case
    when exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'circle_friends'
        and column_name = 'edge_id'
    ) then 'PASS — edge_id (multi-intervalo) presente'
    else 'WARN — sem edge_id; re-friend pode colidir com PK antiga'
  end as verdict;

-- 2) Policies / grants (catálogo)
select
  'friends_policies' as check_id,
  pol.polname as policy_name,
  case pol.polcmd when 'r' then 'SELECT' when 'a' then 'INSERT' when 'w' then 'UPDATE'
       when 'd' then 'DELETE' else pol.polcmd::text end as cmd
from pg_policy pol
join pg_class rel on rel.oid = pol.polrelid
join pg_namespace nsp on nsp.oid = rel.relnamespace
where nsp.nspname = 'public' and rel.relname = 'circle_friends'
order by 2, 3;

select
  'friends_grants_authenticated' as check_id,
  has_table_privilege('authenticated', 'public.circle_friends', 'SELECT') as can_select,
  has_table_privilege('authenticated', 'public.circle_friends', 'DELETE') as can_delete,
  has_table_privilege('authenticated', 'public.circle_friends', 'UPDATE') as can_update,
  has_table_privilege('authenticated', 'public.circle_friends', 'INSERT') as can_insert;

-- 3) RPCs com filtro amigos vivo vs as_of
select
  'rpc_friends_filter' as check_id,
  p.proname,
  case
    when pg_get_functiondef(p.oid) ilike '%circle_are_friends_as_of%'
      then 'PASS — helper as_of'
    when pg_get_functiondef(p.oid) ilike '%circle_friends%'
     and pg_get_functiondef(p.oid) not ilike '%revoked_at%'
      then 'WARN — filtra circle_friends sem as_of'
    when pg_get_functiondef(p.oid) ilike '%revoked_at%'
      then 'PASS — revoked_at no filtro'
    else 'SKIP — sem filtro amigos no corpo'
  end as verdict
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'circle_rank_as_of', 'circle_board', 'circle_trajectory',
    'circle_remove_friend', 'circle_accept_friend', 'circle_are_friends_as_of'
  )
order by 2;

-- 4) Índices esperados pós-APPLY
select
  'friends_indexes' as check_id,
  indexname,
  indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'circle_friends'
order by indexname;

-- 5) Ausência de circle_daily_ranks (esperado para #36)
select
  'daily_ranks_absent' as check_id,
  case
    when to_regclass('public.circle_daily_ranks') is null
      then 'PASS — ausente (não mandatório para PÓDIOS/CONSTÂNCIA/todos)'
    else 'INFO — tabela existe'
  end as verdict;

-- 6) Volume leve (sem agregar events)
select
  'friends_row_exists' as check_id,
  exists (select 1 from public.circle_friends limit 1) as has_any_friend_edge;

select
  'friends_active_vs_revoked' as check_id,
  case
    when not exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'circle_friends' and column_name = 'revoked_at'
    ) then 'N/A — sem revoked_at'
    else format(
      'active=%s revoked=%s',
      (select count(*) from public.circle_friends where revoked_at is null),
      (select count(*) from public.circle_friends where revoked_at is not null)
    )
  end as summary;

-- 7) Backfill honesty
select
  'backfill_honesty' as check_id,
  'Arestas hard-deleted antes do APPLY são irrecuperáveis. Arestas ativas usam created_at atual como bound inferior. Soft-delete vale from-now-on.' as note;
