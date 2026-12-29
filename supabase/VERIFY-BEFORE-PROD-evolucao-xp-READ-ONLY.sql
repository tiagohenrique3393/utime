-- UTime: VERIFY BEFORE — evolução pessoal (SOMENTE LEITURA).
-- Cole no SQL Editor e envie TODAS as linhas. Não grava, não apaga, não troca funções.
-- Só siga para o APPLY se nenhuma linha estiver FAIL.
-- V09 em WARN significa que o pacote já foi aplicado (o APPLY pode ser repetido).

with required(name) as (
  values ('habit_day_logs'), ('user_habits'), ('habit_routines'), ('habit_catalog'), ('profiles'),
         ('challenge_contracts'), ('challenge_commitments'), ('challenge_obligations'), ('challenge_checkins'),
         ('circle_results'), ('circle_closures'), ('circle_events'), ('circle_memberships')
),
needed(signature) as (
  values ('public.settle_challenge_contracts(timestamptz)'), ('public.challenge_is_premium(uuid)'),
         ('public.challenge_sao_paulo_date(timestamptz)'), ('public.circle_close_elapsed()'),
         ('public.circle_period_start(text,date)'), ('public.circle_today()'),
         ('public.circle_day_points(integer,integer,integer)'), ('public.utime_require_premium()'),
         ('public.delete_own_account(text,text,text)')
)
select 'V01' as check_id, 'Tabelas usadas pelo pacote existem' as description,
       coalesce(string_agg(name, ', ') filter (where to_regclass('public.' || name) is null), 'todas') as found,
       case when count(*) filter (where to_regclass('public.' || name) is null) = 0 then 'PASS' else 'FAIL' end as verdict
from required
union all
select 'V02', 'Funções usadas pelo pacote existem',
       coalesce(string_agg(signature, ', ') filter (where to_regprocedure(signature) is null), 'todas'),
       case when count(*) filter (where to_regprocedure(signature) is null) = 0 then 'PASS' else 'FAIL' end
from needed
union all
select 'V03', 'Contratos aceitam 7, 14, 21 e 28 dias',
       coalesce((select pg_get_constraintdef(oid) from pg_constraint where conname = 'challenge_contracts_duration'), 'ausente'),
       case when (select pg_get_constraintdef(oid) from pg_constraint where conname = 'challenge_contracts_duration') ~ '28' then 'PASS' else 'FAIL' end
union all
select 'V04', 'Contratos só concluem depois do último dia (regra original)',
       (select (position('today > contract.ends_on' in prosrc) > 0)::text from pg_proc where oid = to_regprocedure('public.settle_challenge_contracts(timestamptz)')),
       case when (select position('today > contract.ends_on' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.settle_challenge_contracts(timestamptz)')) then 'PASS' else 'WARN' end
union all
select 'V05', 'delete_own_account libera o histórico na exclusão',
       (select (position('utime.allow_account_purge' in prosrc) > 0)::text from pg_proc where oid = to_regprocedure('public.delete_own_account(text,text,text)')),
       case when (select position('utime.allow_account_purge' in prosrc) > 0 from pg_proc where oid = to_regprocedure('public.delete_own_account(text,text,text)')) then 'PASS' else 'FAIL' end
union all
select 'V06', 'Semana oficial começa na segunda-feira',
       to_char(date '2026-12-28', 'YYYY-MM-DD'),
       case when date '2026-12-28' = (date_trunc('week', date '2026-12-30'))::date then 'PASS' else 'FAIL' end
union all
select 'V07', 'pg_cron disponível',
       (select count(*)::text from pg_extension where extname = 'pg_cron'),
       case when exists (select 1 from pg_extension where extname = 'pg_cron') then 'PASS' else 'WARN' end
union all
select 'V08', 'Nomes do pacote livres de conflito com outro sistema',
       (select count(*)::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
          and c.relname in ('experience_settings', 'user_experience', 'experience_events', 'user_level_history', 'user_contract_seals', 'experience_days', 'experience_presentations')),
       case when to_regclass('public.user_experience') is null
              or to_regprocedure('public.experience_rules()') is not null then 'PASS' else 'FAIL' end
union all
select 'V09', 'Pacote ainda não aplicado',
       (to_regclass('public.experience_events') is null)::text,
       case when to_regclass('public.experience_events') is null then 'PASS' else 'WARN' end
order by check_id;
