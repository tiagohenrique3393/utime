-- UTime: VERIFY AFTER — limite de níveis por plano (SOMENTE LEITURA).
-- Cole no SQL Editor depois do APPLY e envie TODAS as linhas.
-- Não grava, não apaga e não mostra dados de pessoas.
-- A primeira linha deve dizer PODE SEGUIR. Se disser PARE, não faça o merge.
-- Compare os totais de A09 com os totais de B08. Saldo, eventos e perfis devem ser os mesmos.
-- O histórico pode subir só se uma conta Premium já tinha XP de um nível ainda não registrado.

begin transaction read only;
do $trava$
begin
  if current_setting('transaction_read_only') <> 'on' then
    raise exception 'PAROU, nada foi consultado: a trava de leitura não ligou. Rode o arquivo inteiro de uma vez.';
  end if;
end;
$trava$;

with checks as (
  select 'A01' as check_id, 'Migração niveis-plano-1 registrada' as description,
         case when exists (select 1 from public.utime_schema_migrations where id = 'niveis-plano-1') then 'registrada' else 'ausente' end as found,
         case when exists (select 1 from public.utime_schema_migrations where id = 'niveis-plano-1') then 'OK' else 'FALHA' end as verdict
  union all
  select 'A02', 'Funções novas do limite por plano',
         concat_ws(', ',
           case when to_regprocedure('public.experience_plan_level(uuid,bigint)') is null then 'experience_plan_level' end,
           case when to_regprocedure('public.experience_sync_plan_level(uuid,timestamp with time zone)') is null then 'experience_sync_plan_level' end
         ),
         case when to_regprocedure('public.experience_plan_level(uuid,bigint)') is not null
                and to_regprocedure('public.experience_sync_plan_level(uuid,timestamp with time zone)') is not null
              then 'OK' else 'FALHA' end
  union all
  select 'A03', 'Nível liberado usa o Premium oficial e para no Bronze',
         case when pg_get_functiondef(to_regprocedure('public.experience_plan_level(uuid,bigint)')) ilike '%challenge_is_premium%'
                and pg_get_functiondef(to_regprocedure('public.experience_plan_level(uuid,bigint)')) ilike '%least(earned, 2)%'
              then 'limite presente' else 'texto diferente' end,
         case when to_regprocedure('public.experience_plan_level(uuid,bigint)') is not null
                and pg_get_functiondef(to_regprocedure('public.experience_plan_level(uuid,bigint)')) ilike '%challenge_is_premium%'
                and pg_get_functiondef(to_regprocedure('public.experience_plan_level(uuid,bigint)')) ilike '%least(earned, 2)%'
              then 'OK' else 'FALHA' end
  union all
  select 'A04', 'Leitura do estado devolve o nível do plano',
         case when pg_get_functiondef(to_regprocedure('public.evolution_state()')) ilike '%experience_plan_level%'
                and pg_get_functiondef(to_regprocedure('public.evolution_state()')) ilike '%experience_sync_plan_level%'
              then 'limite presente' else 'texto diferente' end,
         case when pg_get_functiondef(to_regprocedure('public.evolution_state()')) ilike '%experience_plan_level%'
                and pg_get_functiondef(to_regprocedure('public.evolution_state()')) ilike '%experience_sync_plan_level%'
              then 'OK' else 'FALHA' end
  union all
  select 'A05', 'Nível público também respeita o plano',
         case when pg_get_functiondef(to_regprocedure('public.evolution_public_levels(uuid[])')) ilike '%experience_plan_level%' then 'limite presente' else 'texto diferente' end,
         case when pg_get_functiondef(to_regprocedure('public.evolution_public_levels(uuid[])')) ilike '%experience_plan_level%' then 'OK' else 'FALHA' end
  union all
  select 'A06', 'Crédito de XP não sobe o gratuito acima do Bronze',
         case when pg_get_functiondef(to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)')) ilike '%challenge_is_premium%'
                and pg_get_functiondef(to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)')) ilike '%least(greatest(current_level, earned), 2)%'
              then 'limite presente' else 'texto diferente' end,
         case when pg_get_functiondef(to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)')) ilike '%challenge_is_premium%'
                and pg_get_functiondef(to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)')) ilike '%least(greatest(current_level, earned), 2)%'
              then 'OK' else 'FALHA' end
  union all
  select 'A07', 'Uma única experience_grant depois da troca',
         count(*)::text,
         case when count(*) = 1 then 'OK' else 'FALHA' end
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'experience_grant'
  union all
  select 'A08', 'Funções internas fechadas e leituras só para autenticado',
         concat_ws(', ',
           case when has_function_privilege('authenticated', to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'), 'execute') then 'grant aberto' end,
           case when has_function_privilege('authenticated', to_regprocedure('public.experience_plan_level(uuid,bigint)'), 'execute') then 'plan_level aberto' end,
           case when has_function_privilege('authenticated', to_regprocedure('public.experience_sync_plan_level(uuid,timestamp with time zone)'), 'execute') then 'sync aberto' end,
           case when not has_function_privilege('authenticated', to_regprocedure('public.evolution_state()'), 'execute') then 'estado fechado' end,
           case when not has_function_privilege('authenticated', to_regprocedure('public.evolution_public_levels(uuid[])'), 'execute') then 'nivel publico fechado' end,
           case when has_function_privilege('anon', to_regprocedure('public.evolution_state()'), 'execute') then 'estado anon' end
         ),
         case when not has_function_privilege('anon', to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'), 'execute')
                and not has_function_privilege('authenticated', to_regprocedure('public.experience_grant(uuid,text,text,integer,date,date,date,timestamp with time zone,timestamp with time zone,uuid,jsonb)'), 'execute')
                and not has_function_privilege('authenticated', to_regprocedure('public.experience_plan_level(uuid,bigint)'), 'execute')
                and not has_function_privilege('authenticated', to_regprocedure('public.experience_sync_plan_level(uuid,timestamp with time zone)'), 'execute')
                and has_function_privilege('authenticated', to_regprocedure('public.evolution_state()'), 'execute')
                and has_function_privilege('authenticated', to_regprocedure('public.evolution_public_levels(uuid[])'), 'execute')
                and not has_function_privilege('anon', to_regprocedure('public.evolution_state()'), 'execute')
                and not has_function_privilege('anon', to_regprocedure('public.evolution_public_levels(uuid[])'), 'execute')
              then 'OK' else 'FALHA' end
  union all
  select 'A09', 'Totais depois do APPLY, para comparar com B08',
         concat(
           'contas=', (select count(*) from public.user_experience),
           ' saldo=', (select coalesce(sum(balance), 0) from public.user_experience),
           ' eventos=', (select count(*) from public.experience_events),
           ' historico=', (select count(*) from public.user_level_history),
           ' perfis=', (select count(*) from public.profiles)
         ),
         'OK'
  union all
  select 'A10', 'Limites de XP dos níveis continuam os mesmos',
         concat_ws(', ',
           public.experience_level_for(250),
           public.experience_level_for(750),
           public.experience_level_for(60000)
         ),
         case when public.experience_level_for(250) = 2
                and public.experience_level_for(750) = 3
                and public.experience_level_for(60000) = 10
              then 'OK' else 'FALHA' end
  union all
  select 'A11', 'Premium e vitalício continuam em challenge_is_premium',
         case when pg_get_functiondef(to_regprocedure('public.challenge_is_premium(uuid)')) ilike '%utime_ensure_lifetime_plan%' then 'lifetime' else 'texto diferente' end,
         case when pg_get_functiondef(to_regprocedure('public.challenge_is_premium(uuid)')) ilike '%utime_ensure_lifetime_plan%' then 'OK' else 'FALHA' end
)
select 'A00' as check_id, 'RESULTADO GERAL' as description,
       count(*) filter (where verdict = 'FALHA')::text || ' falhas' as found,
       case when count(*) filter (where verdict = 'FALHA') = 0 then 'PODE SEGUIR' else 'PARE' end as verdict
from checks
union all
select * from checks
order by check_id;

rollback;
