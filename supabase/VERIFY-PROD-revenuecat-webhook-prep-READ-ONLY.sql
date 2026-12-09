-- UTime | VERIFY READ-ONLY pós revenuecat-webhook-prep.sql
-- Rodar após APPLY. NÃO altera dados. NÃO processa eventos.

-- 1) Tabela e colunas-chave
select
  '1_table' as check_id,
  to_regclass('public.revenuecat_webhook_events') is not null as table_exists,
  case when to_regclass('public.revenuecat_webhook_events') is not null then 'PASS' else 'FAIL' end as verdict;

select
  '1_columns' as check_id,
  c.column_name,
  c.data_type,
  c.is_nullable
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'revenuecat_webhook_events'
  and c.column_name in (
    'dedupe_key', 'event_id', 'app_user_id', 'environment', 'event_type', 'product_id', 'payload', 'processed_at'
  )
order by c.column_name;

select
  '1_columns_count' as check_id,
  count(*) as present_count,
  case when count(*) = 8 then 'PASS' else 'FAIL: esperado 8 colunas-chave' end as verdict
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'revenuecat_webhook_events'
  and c.column_name in (
    'dedupe_key', 'event_id', 'app_user_id', 'environment', 'event_type', 'product_id', 'payload', 'processed_at'
  );

-- 2) PK em dedupe_key
select
  '2_primary_key' as check_id,
  tc.constraint_type,
  kcu.column_name,
  case when tc.constraint_type = 'PRIMARY KEY' and kcu.column_name = 'dedupe_key' then 'PASS' else 'FAIL' end as verdict
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu
  on tc.constraint_name = kcu.constraint_name
 and tc.table_schema = kcu.table_schema
where tc.table_schema = 'public'
  and tc.table_name = 'revenuecat_webhook_events'
  and tc.constraint_type = 'PRIMARY KEY';

-- 3) Check environment sandbox|production
select
  '3_environment_check' as check_id,
  cc.check_clause,
  case
    when cc.check_clause ilike '%sandbox%' and cc.check_clause ilike '%production%' then 'PASS'
    else 'FAIL'
  end as verdict
from information_schema.check_constraints cc
join information_schema.constraint_column_usage ccu
  on cc.constraint_name = ccu.constraint_name
 and cc.constraint_schema = ccu.constraint_schema
where ccu.table_schema = 'public'
  and ccu.table_name = 'revenuecat_webhook_events'
  and ccu.column_name = 'environment';

-- 4) RLS on
select
  '4_rls' as check_id,
  c.relrowsecurity as rls_enabled,
  case when c.relrowsecurity then 'PASS' else 'FAIL' end as verdict
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'revenuecat_webhook_events';

-- 5) Sem grants amplos a anon/authenticated (revoke all esperado)
select
  '5_grants' as check_id,
  g.grantee,
  g.privilege_type,
  case
    when g.grantee in ('anon', 'authenticated', 'PUBLIC') then 'FAIL: privilégio inesperado'
    else 'INFO'
  end as verdict
from information_schema.role_table_grants g
where g.table_schema = 'public'
  and g.table_name = 'revenuecat_webhook_events'
  and g.grantee in ('anon', 'authenticated', 'PUBLIC');

-- Se 5 retornar 0 rows → PASS (nenhum grant aberto)

-- 6) Vitalícios intactos (não alterados por esta migração)
select
  '6_lifetime_untouched' as check_id,
  to_regprocedure('public.protect_profile_plan()') is not null as protect_still_present,
  case
    when to_regprocedure('public.protect_profile_plan()') is not null then 'PASS/INFO'
    else 'WARN: protect ausente — independente desta migração'
  end as verdict;
