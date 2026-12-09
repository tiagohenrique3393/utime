-- UTime | DIAGNÓSTICO READ-ONLY — legal-consent
-- Cole no SQL Editor ANTES de aplicar supabase/legal-consent.sql.
-- NÃO altera dados. Sem secrets necessários além do acesso ao SQL Editor.

-- A) Tabela profiles existe?
select
  'A_profiles_table' as check_id,
  to_regclass('public.profiles') is not null as profiles_exists,
  case when to_regclass('public.profiles') is not null then 'PASS' else 'FAIL: profiles ausente' end as verdict;

-- B) Quais colunas de aceite já existem?
select
  'B_consent_columns' as check_id,
  c.column_name,
  c.data_type,
  c.is_nullable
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
  'B_consent_columns_summary' as check_id,
  (
    select count(*)
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.table_name = 'profiles'
      and c.column_name in (
        'terms_version', 'privacy_version', 'terms_accepted_at', 'privacy_acknowledged_at'
      )
  ) as present_count,
  case
    when (
      select count(*)
      from information_schema.columns c
      where c.table_schema = 'public'
        and c.table_name = 'profiles'
        and c.column_name in (
          'terms_version', 'privacy_version', 'terms_accepted_at', 'privacy_acknowledged_at'
        )
    ) = 4 then 'INFO: colunas já presentes — reaplicar legal-consent.sql é idempotente'
    when (
      select count(*)
      from information_schema.columns c
      where c.table_schema = 'public'
        and c.table_name = 'profiles'
        and c.column_name in (
          'terms_version', 'privacy_version', 'terms_accepted_at', 'privacy_acknowledged_at'
        )
    ) = 0 then 'PASS: prontas para ADD COLUMN'
    else 'INFO: parcialmente presentes — revisar antes de APPLY'
  end as verdict;

-- C) RLS em profiles (não deve ser desligado pela migração)
select
  'C_profiles_rls' as check_id,
  c.relrowsecurity as rls_enabled,
  case when c.relrowsecurity then 'PASS' else 'RISK: RLS off em profiles' end as verdict
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'profiles';

-- D) Contagem informativa de nulos (só se as 4 colunas existirem)
do $$
declare
  present int;
  total int;
  terms_null int;
  privacy_null int;
begin
  select count(*) into present
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'profiles'
    and c.column_name in (
      'terms_version', 'privacy_version', 'terms_accepted_at', 'privacy_acknowledged_at'
    );

  if present < 4 then
    raise notice 'D_null_legacy_info: SKIP — colunas ainda não existem (esperado pré-APPLY)';
    return;
  end if;

  execute $q$
    select count(*),
           count(*) filter (where terms_version is null),
           count(*) filter (where privacy_version is null)
    from public.profiles
  $q$ into total, terms_null, privacy_null;

  raise notice 'D_null_legacy_info total=% terms_version_null=% privacy_version_null=% (legado nulo é esperado)',
    total, terms_null, privacy_null;
end $$;
