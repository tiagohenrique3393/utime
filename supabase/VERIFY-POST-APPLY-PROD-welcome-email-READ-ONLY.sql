-- UTime | VERIFY-POST-APPLY READ-ONLY — welcome_emails (após APPLY + SIM)
-- NÃO altera dados. Esperado: W00=EXISTS, W01=RLS_ON, W02=0 policies cliente.

select * from (
  select
    'W00_table'::text as row_id,
    case
      when to_regclass('public.welcome_emails') is null then 'MISSING'
      else 'EXISTS'
    end::text as detail,
    case
      when to_regclass('public.welcome_emails') is null then 'FAIL'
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
      when (
        select count(*) from pg_policies
        where schemaname = 'public' and tablename = 'welcome_emails'
      ) = 0 then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'W03_grants_hint',
    'anon/authenticated sem privilégios; service_role com SELECT+INSERT+UPDATE+DELETE (retry do welcome). Conferir se W02≠PASS',
    'INFO'
  union all
  select
    'W04_row_count',
    (select count(*)::text from public.welcome_emails),
    'INFO'
) q
order by row_id;
