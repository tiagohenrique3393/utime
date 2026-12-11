-- UTime: VERIFY AFTER — exclusão vs dia fechado (SOMENTE LEITURA).
-- Uma única tabela (UNION ALL). Cole após APPLY e envie TODAS as linhas.
-- Esperado: A01–A07 = PASS.

select *
from (
  select
    1 as row_id,
    'A01'::text as check_id,
    'utime_reject_closed_day contém utime.allow_account_purge'::text as description,
    'PASS (true)'::text as expected,
    (
      pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
      like '%utime.allow_account_purge%'
    )::text as found,
    case
      when pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
           like '%utime.allow_account_purge%'
        then 'PASS'
      else 'FAIL'
    end as verdict

  union all

  select
    2,
    'A02',
    'utime_reject_closed_day ainda bloqueia closed day no caminho normal',
    'PASS (true)',
    (
      pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
      like '%closed day%'
    )::text,
    case
      when pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
           like '%closed day%'
        then 'PASS'
      else 'FAIL'
    end

  union all

  select
    3,
    'A03',
    'delete_own_account seta utime.allow_account_purge',
    'PASS (true)',
    (
      pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
      like '%utime.allow_account_purge%'
    )::text,
    case
      when pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
           like '%utime.allow_account_purge%'
        then 'PASS'
      else 'FAIL'
    end

  union all

  select
    4,
    'A04',
    'delete_own_account ainda usa só auth.uid()',
    'PASS (true)',
    (
      pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
      like '%uid uuid := auth.uid()%'
    )::text,
    case
      when pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
           like '%uid uuid := auth.uid()%'
        then 'PASS'
      else 'FAIL'
    end

  union all

  select
    5,
    'A05',
    'delete_own_account ainda exige JWT iat ≤ 10 minutes',
    'PASS (true)',
    (
      pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
      like '%interval ''10 minutes''%'
    )::text,
    case
      when pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
           like '%interval ''10 minutes''%'
        then 'PASS'
      else 'FAIL'
    end

  union all

  select
    6,
    'A06',
    'Triggers closed_day ainda presentes em habit_day_logs e hydration_days',
    'PASS (true)',
    (
      exists (
        select 1 from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'habit_day_logs'
          and t.tgname = 'habit_day_logs_closed_day' and not t.tgisinternal
      )
      and exists (
        select 1 from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'hydration_days'
          and t.tgname = 'hydration_days_closed_day' and not t.tgisinternal
      )
    )::text,
    case
      when exists (
        select 1 from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'habit_day_logs'
          and t.tgname = 'habit_day_logs_closed_day' and not t.tgisinternal
      )
      and exists (
        select 1 from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = 'hydration_days'
          and t.tgname = 'hydration_days_closed_day' and not t.tgisinternal
      ) then 'PASS'
      else 'FAIL'
    end

  union all

  select
    7,
    'A07',
    'EXECUTE delete_own_account: authenticated sim, anon não',
    'PASS (true)',
    (
      has_function_privilege('authenticated', 'public.delete_own_account(text,text,text)', 'execute')
      and not has_function_privilege('anon', 'public.delete_own_account(text,text,text)', 'execute')
    )::text,
    case
      when has_function_privilege('authenticated', 'public.delete_own_account(text,text,text)', 'execute')
       and not has_function_privilege('anon', 'public.delete_own_account(text,text,text)', 'execute')
        then 'PASS'
      else 'FAIL'
    end
) q
order by row_id;
