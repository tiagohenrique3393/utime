-- UTime | VERIFY READ-ONLY — welcome_emails + readiness
-- NÃO altera dados. Cole no SQL Editor antes do APPLY.

select * from (
  select
    'W00_table'::text as row_id,
    case
      when to_regclass('public.welcome_emails') is null then 'MISSING'
      else 'EXISTS'
    end::text as detail,
    case
      when to_regclass('public.welcome_emails') is null then 'PENDING'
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
      when to_regclass('public.welcome_emails') is null then 'PENDING'
      when exists (
        select 1
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'welcome_emails' and c.relrowsecurity
      ) then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'W02_policy_count_client',
    (
      select count(*)::text
      from pg_policies
      where schemaname = 'public' and tablename = 'welcome_emails'
    ),
    case
      when to_regclass('public.welcome_emails') is null then 'PENDING'
      when (
        select count(*) from pg_policies
        where schemaname = 'public' and tablename = 'welcome_emails'
      ) = 0 then 'PASS'
      else 'INFO'
    end
  union all
  select
    'W03_row_count',
    coalesce(
      (
        select count(*)::text from public.welcome_emails
      ),
      '0'
    ),
    'INFO'
) q
order by row_id;
