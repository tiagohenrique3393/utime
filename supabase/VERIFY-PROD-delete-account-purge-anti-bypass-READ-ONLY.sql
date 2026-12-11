-- UTime: VERIFY anti-bypass — utime.allow_account_purge (SOMENTE LEITURA).
-- Uma tabela. Não grava, não apaga, não altera funções.
-- Objetivo: provar que usuários comuns NÃO usam o GUC para editar/apagar
-- dia fechado fora de delete_own_account.
--
-- Esperado pós-APPLY (A01–A07 PASS):
--   B01–B06 = PASS

select *
from (
  select
    1 as row_id,
    'B01'::text as check_id,
    'delete_own_account seta purge com is_local=true (3º arg)'::text as description,
    'PASS'::text as expected,
    (
      pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
      like '%set_config(''utime.allow_account_purge'', ''1'', true)%'
    )::text as found,
    case
      when pg_get_functiondef('public.delete_own_account(text,text,text)'::regprocedure)
           like '%set_config(''utime.allow_account_purge'', ''1'', true)%'
        then 'PASS'
      else 'FAIL'
    end as verdict

  union all

  select
    2,
    'B02',
    'Trigger só libera purge no ramo DELETE (não INSERT/UPDATE)',
    'PASS',
    (
      pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
      like '%tg_op = ''DELETE''%'
      and pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
          like '%utime.allow_account_purge%'
    )::text,
    case
      when pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
           like '%if tg_op = ''DELETE''%'
       and pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
           like '%utime.allow_account_purge%'
       and pg_get_functiondef('public.utime_reject_closed_day()'::regprocedure)
           like '%closed day%'
        then 'PASS'
      else 'FAIL'
    end

  union all

  select
    3,
    'B03',
    'Nenhuma OUTRA função public seta utime.allow_account_purge',
    'PASS (só delete_own_account)',
    (
      select count(*)::text
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and pg_get_functiondef(p.oid) like '%utime.allow_account_purge%'
        and p.proname <> 'utime_reject_closed_day'
        and not (p.proname = 'delete_own_account' and pg_get_function_identity_arguments(p.oid) = 'text, text, text')
    ),
    case
      when (
        select count(*)
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and pg_get_functiondef(p.oid) like '%utime.allow_account_purge%'
          and p.proname <> 'utime_reject_closed_day'
          and not (p.proname = 'delete_own_account' and pg_get_function_identity_arguments(p.oid) = 'text, text, text')
      ) = 0 then 'PASS'
      else 'FAIL'
    end

  union all

  select
    4,
    'B04',
    'Não existe RPC pública só para setar allow_account_purge',
    'PASS (0 funções)',
    (
      select count(*)::text
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname ilike '%allow_account_purge%'
    ),
    case
      when not exists (
        select 1
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname ilike '%allow_account_purge%'
      ) then 'PASS'
      else 'FAIL'
    end

  union all

  select
    5,
    'B05',
    'delete_own_account: SECURITY DEFINER + EXECUTE só authenticated',
    'PASS',
    (
      (select prosecdef from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'delete_own_account'
          and pg_get_function_identity_arguments(p.oid) = 'text, text, text')::text
      || ' / auth=' ||
      has_function_privilege('authenticated', 'public.delete_own_account(text,text,text)', 'execute')::text
      || ' anon=' ||
      has_function_privilege('anon', 'public.delete_own_account(text,text,text)', 'execute')::text
    ),
    case
      when (
        select prosecdef from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'delete_own_account'
          and pg_get_function_identity_arguments(p.oid) = 'text, text, text'
      )
      and has_function_privilege('authenticated', 'public.delete_own_account(text,text,text)', 'execute')
      and not has_function_privilege('anon', 'public.delete_own_account(text,text,text)', 'execute')
        then 'PASS'
      else 'FAIL'
    end

  union all

  select
    6,
    'B06',
    'Trigger ainda contém raise closed day (caminho normal intacto)',
    'PASS',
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
) q
order by row_id;

-- ---------------------------------------------------------------------------
-- NOTA (não execute no pacote READ-ONLY acima):
-- PostgREST/app: cada request REST é uma transação própria; o cliente NÃO
-- envia set_config antes de INSERT/UPDATE/DELETE em habit_day_logs.
-- set_config(..., true) é is_local → some no fim da transação do RPC DEFINER.
-- INSERT/UPDATE de dia fechado NUNCA consultam o GUC (só o ramo DELETE).
--
-- Teste controlado opcional (owner, conta disposable, SEMPRE ROLLBACK):
--   begin;
--   -- sem set_config: deve falhar com closed day se houver linha occurred_on <> hoje
--   -- delete from public.habit_day_logs
--   --   where user_id = '<uid-disposable>'
--   --     and occurred_on < public.utime_current_civil_date()
--   --   limit 1;  -- (ajuste: Postgres DELETE não tem LIMIT; use subquery/ctid)
--   rollback;
-- Nunca rode isso em contas reais / lifetime.
-- ---------------------------------------------------------------------------
