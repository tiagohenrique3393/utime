-- UTime | VERIFY UNIFICADO READ-ONLY — welcome_emails (ANTES e DEPOIS do APPLY)
-- NÃO altera dados. Rodar no SQL Editor do Dashboard.
-- BEFORE esperado: W00=MISSING / PENDING_APPLY
-- AFTER esperado:  W00=EXISTS PASS, W01=RLS_ON PASS, W02=0 policies PASS

select * from (
  select
    'W00_table'::text as row_id,
    case
      when to_regclass('public.welcome_emails') is null then 'MISSING'
      else 'EXISTS'
    end::text as detail,
    case
      when to_regclass('public.welcome_emails') is null then 'PENDING_APPLY'
      else 'PASS'
    end::text as verdict
  union all
  select
    'W01_rls',
    coalesce(
      (
        select case when c.relrowsecurity then 'RLS_ON' else 'RLS_OFF' end
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'welcome_emails'
      ),
      'MISSING'
    ),
    case
      when to_regclass('public.welcome_emails') is null then 'PENDING_APPLY'
      when exists (
        select 1 from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'welcome_emails' and c.relrowsecurity
      ) then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'W02_client_policies',
    (
      select count(*)::text from pg_policies
      where schemaname = 'public' and tablename = 'welcome_emails'
    ),
    case
      when to_regclass('public.welcome_emails') is null then 'PENDING_APPLY'
      when (
        select count(*) from pg_policies
        where schemaname = 'public' and tablename = 'welcome_emails'
      ) = 0 then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'W03_row_count',
    case
      when to_regclass('public.welcome_emails') is null then 'n/a'
      else (select count(*)::text from public.welcome_emails)
    end,
    'INFO'
  union all
  select
    'W04_phase_hint',
    case
      when to_regclass('public.welcome_emails') is null then 'BEFORE — rode APPLY-PROD-welcome-email-DRAFT.sql'
      else 'AFTER — se W01/W02=PASS, ledger OK; seguir secrets Resend + deploy function'
    end,
    'INFO'
) q
order by row_id;
