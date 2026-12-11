-- UTime: VERIFY AFTER — exclusão vs dia fechado (SOMENTE LEITURA).
-- Esperado após APPLY: ambas as funções mencionam utime.allow_account_purge;
-- triggers continuam ativos; JWT/auth.uid preservados no delete_own_account.

select 'A01_reject_allows_purge_flag' as check_id,
       (
         pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
         like '%utime.allow_account_purge%'
       ) as pass;

select 'A02_reject_still_blocks_normal_closed_day' as check_id,
       (
         pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
         like '%closed day%'
       ) as pass;

select 'A03_delete_sets_purge_flag' as check_id,
       (
         pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
         like '%utime.allow_account_purge%'
       ) as pass;

select 'A04_delete_still_auth_uid_only' as check_id,
       (
         pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
         like '%uid uuid := auth.uid()%'
       ) as pass;

select 'A05_delete_still_jwt_10_min' as check_id,
       (
         pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
         like '%interval ''10 minutes''%'
       ) as pass;

select 'A06_triggers_still_present' as check_id,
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
       ) as pass;

select 'A07_execute_only_authenticated' as check_id,
       has_function_privilege('authenticated', 'public.delete_own_account(text,text,text)', 'execute')
       and not has_function_privilege('anon', 'public.delete_own_account(text,text,text)', 'execute') as pass;
