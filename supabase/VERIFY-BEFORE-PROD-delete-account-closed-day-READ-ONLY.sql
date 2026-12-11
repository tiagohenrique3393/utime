-- UTime: VERIFY BEFORE — exclusão vs trigger de dia fechado (SOMENTE LEITURA).
-- Não grava, não apaga, não troca funções.
-- Esperado se o bug existir: trigger ativo + delete_own_account SEM set_config allow_account_purge.

select 'V01_trigger_habit_day_logs' as check_id,
       exists (
         select 1 from pg_trigger t
         join pg_class c on c.oid = t.tgrelid
         join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public'
           and c.relname = 'habit_day_logs'
           and t.tgname = 'habit_day_logs_closed_day'
           and not t.tgisinternal
       ) as pass;

select 'V02_trigger_hydration_days' as check_id,
       exists (
         select 1 from pg_trigger t
         join pg_class c on c.oid = t.tgrelid
         join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public'
           and c.relname = 'hydration_days'
           and t.tgname = 'hydration_days_closed_day'
           and not t.tgisinternal
       ) as pass;

select 'V03_reject_fn_blocks_closed_delete' as check_id,
       (
         pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
         like '%closed day%'
       )
       and (
         pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
         not like '%utime.allow_account_purge%'
       ) as bug_present_expected_true_before_fix;

select 'V04_delete_own_account_lacks_purge_flag' as check_id,
       (
         pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
         not like '%utime.allow_account_purge%'
       ) as bug_present_expected_true_before_fix;

select 'V05_delete_own_account_still_deletes_habit_day_logs' as check_id,
       (
         pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
         like '%delete from public.habit_day_logs where user_id = uid%'
       ) as pass;
