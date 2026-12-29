-- UTime: VERIFY AFTER — evolução pessoal (SOMENTE LEITURA).
-- Cole no SQL Editor depois do APPLY e envie TODAS as linhas. Nenhuma pode estar FAIL.
-- A08 e A09 mostram INATIVO/0 até a ativação ser autorizada.

with expected(name) as (
  values ('experience_settings'), ('user_experience'), ('experience_events'), ('user_level_history'),
         ('user_contract_seals'), ('experience_days'), ('experience_presentations')
),
routines as (
  select p.oid, p.proname, p.prosecdef, p.proconfig, p.prorettype
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and (p.proname like 'experience\_%' or p.proname like 'evolution\_%')
)
select 'A01' as check_id, 'Sete tabelas criadas' as description,
       count(*) filter (where to_regclass('public.' || name) is not null)::text as found,
       case when count(*) filter (where to_regclass('public.' || name) is null) = 0 then 'PASS' else 'FAIL' end as verdict
from expected
union all
select 'A02', 'RLS ligado em todas',
       count(*) filter (where c.relrowsecurity)::text,
       case when count(*) filter (where c.relrowsecurity) = 7 then 'PASS' else 'FAIL' end
from expected join pg_class c on c.oid = to_regclass('public.' || name)
union all
select 'A03', 'Cliente sem acesso direto às tabelas',
       count(*)::text,
       case when count(*) = 0 then 'PASS' else 'FAIL' end
from expected
cross join (values ('anon'), ('authenticated')) as r(role_name)
cross join (values ('select'), ('insert'), ('update'), ('delete')) as p(privilege)
where has_table_privilege(r.role_name, 'public.' || name, p.privilege)
union all
select 'A04', 'Funções internas fechadas para o cliente',
       count(*)::text,
       case when count(*) = 0 then 'PASS' else 'FAIL' end
from routines
where proname like 'experience\_%'
  and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))
union all
select 'A05', 'Sete leituras abertas só para usuário autenticado',
       count(*) filter (where has_function_privilege('authenticated', oid, 'execute'))::text,
       case when count(*) filter (where has_function_privilege('authenticated', oid, 'execute')) = 7
             and count(*) filter (where has_function_privilege('anon', oid, 'execute')) = 0 then 'PASS' else 'FAIL' end
from routines where proname like 'evolution\_%'
union all
select 'A06', 'search_path fixo em todas as funções',
       count(*)::text, case when count(*) = 0 then 'PASS' else 'FAIL' end
from routines where not ('search_path=""' = any (coalesce(proconfig, '{}')))
union all
select 'A07', 'Vínculos com auth.users em cascata',
       count(*)::text, case when count(*) = 0 then 'PASS' else 'FAIL' end
from pg_constraint k join expected on k.conrelid = to_regclass('public.' || name)
where k.contype = 'f' and k.confdeltype <> 'c'
union all
select 'A08', 'Estado do sistema',
       (select coalesce('ativo desde ' || activated_on::text, 'INATIVO') || case when paused then ' (pausado)' else '' end from public.experience_settings),
       'INFO'
union all
select 'A09', 'Créditos registrados', (select count(*)::text from public.experience_events), 'INFO'
union all
select 'A10', 'Saldo igual à soma do extrato',
       (select count(*)::text from public.user_experience u
        where u.balance <> coalesce((select sum(e.xp) from public.experience_events e where e.user_id = u.user_id), 0)),
       case when not exists (select 1 from public.user_experience u
        where u.balance <> coalesce((select sum(e.xp) from public.experience_events e where e.user_id = u.user_id), 0)) then 'PASS' else 'FAIL' end
union all
select 'A11', 'Nenhum crédito anterior à ativação',
       (select count(*)::text from public.experience_events e, public.experience_settings s where e.reference_date < s.activated_on),
       case when not exists (select 1 from public.experience_events e, public.experience_settings s where e.reference_date < s.activated_on) then 'PASS' else 'FAIL' end
order by check_id;
