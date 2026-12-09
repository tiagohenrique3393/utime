-- UTime | DIAGNÓSTICO READ-ONLY — revenuecat-webhook-prep
-- Cole no SQL Editor ANTES de aplicar supabase/revenuecat-webhook-prep.sql.
-- NÃO altera dados. NÃO conecta webhook. Sem secrets de RevenueCat neste script.

-- A) Tabela já existe?
select
  'A_table' as check_id,
  to_regclass('public.revenuecat_webhook_events') is not null as table_exists,
  case
    when to_regclass('public.revenuecat_webhook_events') is null
      then 'PASS: tabela ausente — pronta para CREATE'
    else 'INFO: tabela já existe — reaplicar é idempotente (IF NOT EXISTS)'
  end as verdict;

-- B) Proteções de plano/vitalício (pré-requisito arquitetural; não criadas por esta migração)
select
  'B_lifetime_guards' as check_id,
  to_regprocedure('public.protect_profile_plan()') is not null as has_protect_trigger_fn,
  to_regprocedure('public.utime_user_has_lifetime(uuid)') is not null as has_lifetime_uuid,
  to_regprocedure('public.utime_user_has_lifetime_email(uuid)') is not null as has_lifetime_email,
  to_regprocedure('public.utime_lifetime_emails()') is not null as has_lifetime_emails,
  case
    when to_regprocedure('public.protect_profile_plan()') is null
      then 'WARN: protect_profile_plan ausente — aplicar premium-plan-rpc antes de webhook real'
    else 'PASS/INFO: guards vitalício presentes ou parcialmente presentes'
  end as verdict;

-- C) profiles.plan (informativo)
select
  'C_profiles_plan_column' as check_id,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'plan'
  ) as has_plan_column,
  case
    when exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'plan'
    ) then 'PASS'
    else 'WARN: profiles.plan ausente'
  end as verdict;

-- D) Se a tabela já existe: RLS e grants
select
  'D_existing_rls' as check_id,
  c.relname,
  c.relrowsecurity as rls,
  case
    when to_regclass('public.revenuecat_webhook_events') is null then 'SKIP'
    when c.relrowsecurity then 'PASS'
    else 'FAIL: RLS off'
  end as verdict
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'revenuecat_webhook_events';

-- E) Lembrete operacional
select
  'E_ops_reminder' as check_id,
  'NÃO conectar webhook RevenueCat em produção até auth do webhook, secrets, sandbox e testes' as reminder,
  'INFO' as verdict;
