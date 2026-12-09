-- UTime | VERIFY READ-ONLY pós legal-consent.sql
-- Rodar no SQL Editor após APPLY. NÃO altera dados.

-- 1) Quatro colunas presentes, tipos corretos, nullable
select
  '1_columns' as check_id,
  c.column_name,
  c.data_type,
  c.is_nullable,
  case
    when c.column_name in ('terms_version', 'privacy_version') and c.data_type = 'text' and c.is_nullable = 'YES'
      then 'PASS'
    when c.column_name in ('terms_accepted_at', 'privacy_acknowledged_at')
      and c.data_type = 'timestamp with time zone' and c.is_nullable = 'YES'
      then 'PASS'
    else 'FAIL'
  end as verdict
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'profiles'
  and c.column_name in (
    'terms_version',
    'privacy_version',
    'terms_accepted_at',
    'privacy_acknowledged_at'
  )
order by c.column_name;

select
  '1_columns_count' as check_id,
  count(*) as present_count,
  case when count(*) = 4 then 'PASS' else 'FAIL: esperado 4 colunas' end as verdict
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'profiles'
  and c.column_name in (
    'terms_version',
    'privacy_version',
    'terms_accepted_at',
    'privacy_acknowledged_at'
  );

-- 2) RLS permanece ligado
select
  '2_rls' as check_id,
  c.relrowsecurity as rls_enabled,
  case when c.relrowsecurity then 'PASS' else 'FAIL: RLS off' end as verdict
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'profiles';

-- 3) Legado: nulos permitidos (não bloqueia existentes)
select
  '3_legacy_nulls_ok' as check_id,
  count(*) as total_profiles,
  count(*) filter (where terms_version is null) as terms_null,
  count(*) filter (where privacy_acknowledged_at is null) as privacy_ack_null,
  'PASS: nulos em legado são esperados' as verdict
from public.profiles;

-- 4) Comentários de coluna (informativo)
select
  '4_comments' as check_id,
  a.attname as column_name,
  col_description(a.attrelid, a.attnum) as comment
from pg_attribute a
join pg_class c on c.oid = a.attrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'profiles'
  and a.attname in (
    'terms_version',
    'privacy_version',
    'terms_accepted_at',
    'privacy_acknowledged_at'
  )
  and a.attnum > 0
  and not a.attisdropped
order by a.attname;
