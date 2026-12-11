-- UTime: VERIFY BEFORE — exclusão vs trigger de dia fechado (SOMENTE LEITURA).
-- Uma única tabela (UNION ALL). Cole no SQL Editor e envie TODAS as 5 linhas.
-- Não grava, não apaga, não troca funções.
--
-- Interpretação ANTES do APPLY (bug ainda presente):
--   V01/V02  expected PASS  → triggers de dia fechado existem
--   V03/V04  expected WARN  → bug_present (sem allow_account_purge) = true
--   V05      expected PASS  → delete_own_account ainda apaga habit_day_logs
--
-- Depois do APPLY, use VERIFY-AFTER (não este arquivo).

select *
from (
  select
    1 as row_id,
    'V01'::text as check_id,
    'Trigger habit_day_logs_closed_day existe'::text as description,
    'PASS (true)'::text as expected,
    exists (
      select 1
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = 'habit_day_logs'
        and t.tgname = 'habit_day_logs_closed_day'
        and not t.tgisinternal
    )::text as found,
    case
      when exists (
        select 1
        from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relname = 'habit_day_logs'
          and t.tgname = 'habit_day_logs_closed_day'
          and not t.tgisinternal
      ) then 'PASS'
      else 'FAIL'
    end as verdict

  union all

  select
    2,
    'V02',
    'Trigger hydration_days_closed_day existe',
    'PASS (true)',
    exists (
      select 1
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = 'hydration_days'
        and t.tgname = 'hydration_days_closed_day'
        and not t.tgisinternal
    )::text,
    case
      when exists (
        select 1
        from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relname = 'hydration_days'
          and t.tgname = 'hydration_days_closed_day'
          and not t.tgisinternal
      ) then 'PASS'
      else 'FAIL'
    end

  union all

  select
    3,
    'V03',
    'utime_reject_closed_day bloqueia closed day e AINDA NÃO tem allow_account_purge',
    'WARN (bug_present=true antes do fix)',
    (
      (pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure) like '%closed day%')
      and (pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure) not like '%utime.allow_account_purge%')
    )::text,
    case
      when (pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure) like '%closed day%')
       and (pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure) not like '%utime.allow_account_purge%')
        then 'WARN'
      when pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure) like '%utime.allow_account_purge%'
        then 'ALREADY_FIXED'
      else 'FAIL'
    end

  union all

  select
    4,
    'V04',
    'delete_own_account AINDA NÃO seta utime.allow_account_purge',
    'WARN (bug_present=true antes do fix)',
    (
      pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
      not like '%utime.allow_account_purge%'
    )::text,
    case
      when pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
           not like '%utime.allow_account_purge%'
        then 'WARN'
      else 'ALREADY_FIXED'
    end

  union all

  select
    5,
    'V05',
    'delete_own_account ainda contém DELETE habit_day_logs where user_id = uid',
    'PASS (true)',
    (
      pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
      like '%delete from public.habit_day_logs where user_id = uid%'
    )::text,
    case
      when pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
           like '%delete from public.habit_day_logs where user_id = uid%'
        then 'PASS'
      else 'FAIL'
    end
) q
order by row_id;
