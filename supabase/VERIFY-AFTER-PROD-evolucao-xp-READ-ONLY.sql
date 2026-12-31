-- UTime: VERIFY AFTER — evolução pessoal (SOMENTE LEITURA).
-- Cole no SQL Editor depois do APPLY e envie TODAS as linhas. A primeira deve dizer PODE SEGUIR.
-- A08 e A09 mostram DESLIGADO e 0 até a data de ativação.

with expected(name) as (
  values ('experience_settings'), ('user_experience'), ('experience_events'), ('user_level_history'),
         ('user_contract_seals'), ('experience_days'), ('experience_presentations'), ('experience_runs')
),
routines as (
  select p.oid, p.proname, p.prosecdef, p.proconfig, p.prorettype
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and (p.proname like 'experience\_%' or p.proname like 'evolution\_%')
),
checks as (
  select 'A01' as check_id, 'Oito tabelas criadas' as description,
         count(*) filter (where to_regclass('public.' || name) is not null)::text as found,
         case when count(*) filter (where to_regclass('public.' || name) is null) = 0 then 'OK' else 'FALHA' end as verdict
  from expected
  union all
  select 'A02', 'RLS ligado em todas',
         count(*) filter (where c.relrowsecurity)::text,
         case when count(*) filter (where c.relrowsecurity) = 8 then 'OK' else 'FALHA' end
  from expected join pg_class c on c.oid = to_regclass('public.' || name)
  union all
  select 'A03', 'Cliente sem acesso direto às tabelas',
         count(*)::text,
         case when count(*) = 0 then 'OK' else 'FALHA' end
  from expected
  cross join (values ('anon'), ('authenticated')) as r(role_name)
  cross join (values ('select'), ('insert'), ('update'), ('delete'), ('truncate'), ('references'), ('trigger')) as p(privilege)
  where has_table_privilege(r.role_name, 'public.' || name, p.privilege)
  union all
  select 'A04', 'Funções internas fechadas para o cliente',
         count(*)::text,
         case when count(*) = 0 then 'OK' else 'FALHA' end
  from routines
  where proname like 'experience\_%'
    and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))
  union all
  select 'A05', 'Sete leituras abertas só para usuário autenticado',
         count(*) filter (where has_function_privilege('authenticated', oid, 'execute'))::text,
         case when count(*) filter (where has_function_privilege('authenticated', oid, 'execute')) = 7
               and count(*) filter (where has_function_privilege('anon', oid, 'execute')) = 0 then 'OK' else 'FALHA' end
  from routines where proname like 'evolution\_%'
  union all
  select 'A06', 'search_path fixo em todas as funções',
         count(*)::text, case when count(*) = 0 then 'OK' else 'FALHA' end
  from routines where not ('search_path=""' = any (coalesce(proconfig, '{}')))
  union all
  select 'A07', 'Vínculos com auth.users em cascata',
         count(*)::text, case when count(*) = 0 then 'OK' else 'FALHA' end
  from pg_constraint k join expected on k.conrelid = to_regclass('public.' || name)
  where k.contype = 'f' and k.confdeltype <> 'c'
  union all
  select 'A08', 'Estado do sistema',
         (select coalesce('data de ativação ' || to_char(activated_on, 'DD/MM/YYYY'), 'DESLIGADO') || case when paused then ' (pausado)' else '' end from public.experience_settings),
         'INFO'
  union all
  select 'A09', 'Créditos registrados', (select count(*)::text from public.experience_events), 'INFO'
  union all
  select 'A10', 'Saldo igual à soma do extrato',
         (select count(*)::text from public.user_experience u
          where u.balance <> coalesce((select sum(e.xp) from public.experience_events e where e.user_id = u.user_id), 0)),
         case when not exists (select 1 from public.user_experience u
          where u.balance <> coalesce((select sum(e.xp) from public.experience_events e where e.user_id = u.user_id), 0)) then 'OK' else 'FALHA' end
  union all
  select 'A11', 'Nenhum crédito anterior à ativação',
         (select count(*)::text from public.experience_events e, public.experience_settings s where e.reference_date < s.activated_on),
         case when not exists (select 1 from public.experience_events e, public.experience_settings s where e.reference_date < s.activated_on) then 'OK' else 'FALHA' end
  union all
  select 'A12', 'Perfil: cliente só lê, cria, edita e apaga',
         coalesce(string_agg(coalesce(r.rolname, 'PUBLIC') || ' ' || a.privilege_type, ', ' order by r.rolname, a.privilege_type), 'sem excesso'),
         case when count(*) = 0 then 'OK' else 'FALHA' end
  from pg_class c
  cross join lateral aclexplode(c.relacl) a
  left join pg_roles r on r.oid = a.grantee
  where c.oid = to_regclass('public.profiles')
    and (a.grantee = 0 or r.rolname in ('anon', 'authenticated'))
    and a.privilege_type not in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
)
select 'A00' as check_id, 'RESULTADO GERAL' as description, count(*) filter (where verdict = 'FALHA')::text || ' falhas' as found,
       case when count(*) filter (where verdict = 'FALHA') = 0 then 'PODE SEGUIR' else 'PARE' end as verdict
from checks
union all
select * from checks
order by check_id;
