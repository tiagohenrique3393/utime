-- =============================================================================
-- READ-ONLY · leve — pré/pós-diagnose permanência do escopo Amigos (grafo temporal)
-- Cole no SQL Editor. Sem DDL/DML (só SELECT + DO com SQL dinâmico).
-- Sem scans pesados em events/results.
--
-- IMPORTANTE (Postgres): referências estáticas a colunas (ex.: revoked_at) são
-- resolvidas no parse/plan mesmo dentro de ramos CASE/EXISTS que não executariam.
-- Por isso contagens condicionais usam EXECUTE só quando o catálogo confirma a coluna.
-- Roda ANTES e DEPOIS do APPLY sem ERROR 42703.
-- =============================================================================
select set_config('statement_timeout', '8s', true);
select set_config('lock_timeout', '2s', true);

-- 1) circle_friends: colunas + soft-delete? (só information_schema)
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

-- 2) Policies / grants (catálogo) — gate table + role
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
  case
    when to_regclass('public.circle_friends') is null then 'N/A — circle_friends ausente'
    when not exists (select 1 from pg_roles where rolname = 'authenticated')
      then 'N/A — role authenticated ausente'
    else format(
      'select=%s delete=%s update=%s insert=%s',
      has_table_privilege('authenticated', 'public.circle_friends', 'SELECT'),
      has_table_privilege('authenticated', 'public.circle_friends', 'DELETE'),
      has_table_privilege('authenticated', 'public.circle_friends', 'UPDATE'),
      has_table_privilege('authenticated', 'public.circle_friends', 'INSERT')
    )
  end as summary;

-- 3) RPCs com filtro amigos vivo vs as_of
-- (ilike '%revoked_at%' é match em TEXTO da definição — não referencia a coluna)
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

-- 6) Volume leve — SEM referências estáticas a revoked_at/edge_id
-- Contagens só via EXECUTE depois de confirmar a coluna no catálogo.
do $vol$
declare
  has_cf boolean := to_regclass('public.circle_friends') is not null;
  has_revoked boolean := false;
  has_any boolean := false;
  active_n bigint := 0;
  revoked_n bigint := 0;
begin
  create temporary table if not exists _diag_friends_as_of_vol (
    check_id text primary key,
    summary text not null
  ) on commit preserve rows;

  delete from _diag_friends_as_of_vol;

  if not has_cf then
    insert into _diag_friends_as_of_vol (check_id, summary) values
      ('friends_row_exists', 'N/A — circle_friends ausente'),
      ('friends_active_vs_revoked', 'N/A — circle_friends ausente');
    return;
  end if;

  execute 'select exists (select 1 from public.circle_friends limit 1)' into has_any;
  insert into _diag_friends_as_of_vol (check_id, summary)
  values ('friends_row_exists', format('has_any_friend_edge=%s', has_any));

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'circle_friends'
      and column_name = 'revoked_at'
  ) into has_revoked;

  if not has_revoked then
    insert into _diag_friends_as_of_vol (check_id, summary)
    values ('friends_active_vs_revoked', 'N/A — sem revoked_at');
  else
    -- SQL text with revoked_at is built only in this branch (column exists).
    execute 'select count(*) from public.circle_friends where revoked_at is null'
      into active_n;
    execute 'select count(*) from public.circle_friends where revoked_at is not null'
      into revoked_n;
    insert into _diag_friends_as_of_vol (check_id, summary)
    values (
      'friends_active_vs_revoked',
      format('active=%s revoked=%s', active_n, revoked_n)
    );
  end if;
end;
$vol$;

select check_id, summary
from _diag_friends_as_of_vol
order by check_id;

-- 7) Backfill honesty
select
  'backfill_honesty' as check_id,
  'Arestas hard-deleted antes do APPLY são irrecuperáveis. Arestas ativas usam created_at atual como bound inferior. Soft-delete vale from-now-on.' as note;
