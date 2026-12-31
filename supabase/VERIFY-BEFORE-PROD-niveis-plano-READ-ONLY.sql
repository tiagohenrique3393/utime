-- UTime: VERIFY BEFORE — limite de níveis por plano (SOMENTE LEITURA).
-- Cole no SQL Editor do projeto oficial, rode o arquivo inteiro e envie TODAS as linhas.
-- Não grava, não apaga e não mostra dados de pessoas.
-- A primeira linha deve dizer PODE SEGUIR. Se disser PARE, não rode o APPLY.
--
-- Antes deste arquivo, abra Database → Backups no mesmo projeto e confirme que existe uma cópia.
-- Se não houver cópia acessível, pare e não aplique a migração.

begin transaction read only;
do $trava$
begin
  if current_setting('transaction_read_only') <> 'on' then
    raise exception 'PAROU, nada foi consultado: a trava de leitura não ligou. Rode o arquivo inteiro de uma vez.';
  end if;
end;
$trava$;

with expected(signature) as (
  values
    ('public.experience_level_for(bigint)'),
    ('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'),
    ('public.evolution_state()'),
    ('public.evolution_public_levels(uuid[])'),
    ('public.challenge_is_premium(uuid)'),
    ('public.utime_ensure_lifetime_plan(uuid)'),
    ('public.challenge_sao_paulo_date(timestamp with time zone)'),
    ('public.experience_active_on(timestamp with time zone)'),
    ('public.settle_challenge_contracts(timestamp with time zone)'),
    ('public.experience_reconcile_user(uuid,timestamp with time zone)'),
    ('public.utime_require_premium()'),
    ('public.experience_rules()')
),
checks as (
  select 'B01' as check_id, 'Tabelas do XP e do histórico de migração' as description,
         concat_ws(', ',
           case when to_regclass('public.user_experience') is null then 'user_experience' end,
           case when to_regclass('public.experience_events') is null then 'experience_events' end,
           case when to_regclass('public.user_level_history') is null then 'user_level_history' end,
           case when to_regclass('public.experience_presentations') is null then 'experience_presentations' end,
           case when to_regclass('public.utime_schema_migrations') is null then 'utime_schema_migrations' end,
           case when to_regclass('public.profiles') is null then 'profiles' end
         ) as found,
         case when to_regclass('public.user_experience') is not null
                and to_regclass('public.experience_events') is not null
                and to_regclass('public.user_level_history') is not null
                and to_regclass('public.experience_presentations') is not null
                and to_regclass('public.utime_schema_migrations') is not null
                and to_regclass('public.profiles') is not null
              then 'OK' else 'FALHA' end as verdict
  union all
  select 'B02', 'Funções exigidas pela migração, com a assinatura atual',
         count(*) filter (where to_regprocedure(signature) is null)::text || ' ausentes',
         case when count(*) filter (where to_regprocedure(signature) is null) = 0 then 'OK' else 'FALHA' end
  from expected
  union all
  select 'B03', 'Uma única experience_grant, a que o arquivo substitui',
         count(*)::text,
         case when count(*) = 1 then 'OK' else 'FALHA' end
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'experience_grant'
  union all
  select 'B04', 'Premium e vitalício continuam em challenge_is_premium',
         case when pg_get_functiondef(to_regprocedure('public.challenge_is_premium(uuid)')) ilike '%utime_ensure_lifetime_plan%' then 'lifetime' else 'texto diferente' end,
         case when to_regprocedure('public.challenge_is_premium(uuid)') is not null
                and pg_get_functiondef(to_regprocedure('public.challenge_is_premium(uuid)')) ilike '%utime_ensure_lifetime_plan%'
              then 'OK' else 'FALHA' end
  union all
  select 'B05', 'Limites de XP dos níveis continuam os mesmos',
         concat_ws(', ',
           public.experience_level_for(249),
           public.experience_level_for(250),
           public.experience_level_for(749),
           public.experience_level_for(750),
           public.experience_level_for(60000)
         ),
         case when public.experience_level_for(249) = 1
                and public.experience_level_for(250) = 2
                and public.experience_level_for(749) = 2
                and public.experience_level_for(750) = 3
                and public.experience_level_for(60000) = 10
              then 'OK' else 'FALHA' end
  union all
  select 'B06', 'Migração de níveis ainda não aplicada',
         case when exists (select 1 from public.utime_schema_migrations where id = 'niveis-plano-1') then 'niveis-plano-1 já existe' else 'ainda não aplicada' end,
         case when to_regclass('public.utime_schema_migrations') is not null
                and not exists (select 1 from public.utime_schema_migrations where id = 'niveis-plano-1')
              then 'OK' else 'FALHA' end
  union all
  select 'B07', 'Cliente continua sem executar experience_grant',
         case when has_function_privilege('authenticated', to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'), 'execute')
                or has_function_privilege('anon', to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'), 'execute')
              then 'cliente executa' else 'fechada' end,
         case when to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)') is not null
                and not has_function_privilege('authenticated', to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'), 'execute')
                and not has_function_privilege('anon', to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'), 'execute')
              then 'OK' else 'FALHA' end
  union all
  select 'B08', 'Totais atuais, só para comparar depois do APPLY',
         concat(
           'contas=', (select count(*) from public.user_experience),
           ' saldo=', (select coalesce(sum(balance), 0) from public.user_experience),
           ' eventos=', (select count(*) from public.experience_events),
           ' historico=', (select count(*) from public.user_level_history),
           ' perfis=', (select count(*) from public.profiles)
         ),
         'OK'
)
select 'B00' as check_id, 'RESULTADO GERAL' as description,
       count(*) filter (where verdict = 'FALHA')::text || ' falhas' as found,
       case when count(*) filter (where verdict = 'FALHA') = 0 then 'PODE SEGUIR' else 'PARE' end as verdict
from checks
union all
select * from checks
order by check_id;

rollback;
