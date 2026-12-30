-- UTIME: confere a correção do perfil. SOMENTE LEITURA, uma única consulta, sem dados pessoais.
-- Antes da correção, só a linha 1 deve mostrar FALHA. Depois, todas devem mostrar OK.

with fn as (
  select p.oid, p.prosecdef, p.proowner, p.prosrc, coalesce(p.proconfig, '{}') as config,
    replace(regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '\s', '', 'g'), 'has_lifetime_email(', 'has_lifetime(') as code
  from (select to_regprocedure('public.protect_profile_plan()') as id) target
  left join pg_proc p on p.oid = target.id
),
helpers as (
  select p.oid, p.proname
  from pg_proc p
  where p.pronamespace = to_regnamespace('public')
    and p.proname in ('utime_user_has_lifetime', 'utime_user_has_lifetime_email')
),
own_rules as (
  select policy.cmd,
    regexp_replace(policy.qual, 'SELECT| AS uid|[\s()]', '', 'g') in ('auth.uid=user_id', 'user_id=auth.uid') as reads_own,
    regexp_replace(coalesce(policy.with_check, policy.qual), 'SELECT| AS uid|[\s()]', '', 'g') in ('auth.uid=user_id', 'user_id=auth.uid') as writes_own
  from pg_policies policy
  where policy.schemaname = 'public'
    and policy.tablename = 'profiles'
    and policy.permissive = 'PERMISSIVE'
    and policy.roles && array['public', 'anon', 'authenticated']::name[]
),
checks (linha, item, ok) as (
  select 1, 'O gatilho roda com a permissão do dono', prosecdef from fn
  union all
  select 2, 'O dono é postgres', pg_get_userbyid(proowner) = 'postgres' from fn
  union all
  select 3, 'O search_path é fixo', config && array['search_path=""', 'search_path=pg_catalog', 'search_path=pg_catalog, pg_temp'] from fn
  union all
  select 4, 'A pessoa não muda o próprio plano, e o vitalício é mantido', code = regexp_replace($known$
    begin
      if new.plan is null or new.plan not in ('free', 'premium') then
        new.plan := 'free';
      end if;
      if tg_op = 'UPDATE'
         and old.plan = 'premium'
         and new.plan is distinct from 'premium'
         and public.utime_user_has_lifetime(new.user_id) then
        new.plan := 'premium';
        return new;
      end if;
      if auth.uid() is null
         or current_setting('utime.allow_plan_change', true) = 'on' then
        return new;
      end if;
      if tg_op = 'INSERT' then
        new.plan := 'free';
        return new;
      end if;
      new.plan := old.plan;
      return new;
    end;
  $known$, '\s', '', 'g') from fn
  union all
  select 5, 'A decisão não depende do usuário do banco',
    prosrc !~* '\m(current_user|session_user|current_role|user|role|row_security|session_authorization|is_superuser|has_\w+_privilege)\M' from fn
  union all
  select 6, 'O gatilho está ligado em profiles, ao criar e ao alterar', exists (
    select 1
    from pg_trigger t
    where t.tgrelid = to_regclass('public.profiles')
      and t.tgfoid = fn.oid
      and not t.tgisinternal
      and t.tgenabled in ('O', 'A')
      and (t.tgtype & 23) = 23
      and t.tgqual is null
      and t.tgattr::text = ''
  ) from fn
  union all
  select 7, 'O dono consegue consultar o Premium vitalício', (
    select has_function_privilege(fn.proowner, helpers.oid, 'execute')
    from helpers
    where helpers.proname = substring(fn.prosrc from 'utime_user_has_lifetime(?:_email)?')
  ) from fn
  union all
  select 8, 'A consulta do vitalício segue fechada para o aplicativo', (
    select bool_and(not has_function_privilege('anon', oid, 'execute') and not has_function_privilege('authenticated', oid, 'execute'))
    from helpers
  )
  union all
  select 9, 'Visitante sem login não executa o gatilho', not has_function_privilege('anon', oid, 'execute') from fn
  union all
  select 10, 'A segurança por linha (RLS) de profiles está ligada',
    (select relrowsecurity from pg_class where oid = to_regclass('public.profiles'))
  union all
  select 11, 'Há regras para a pessoa ler, criar e alterar o próprio perfil', (
    select count(*) filter (where cmd in ('SELECT', 'ALL') and reads_own) > 0
      and count(*) filter (where cmd in ('INSERT', 'ALL') and writes_own) > 0
      and count(*) filter (where cmd in ('UPDATE', 'ALL') and reads_own and writes_own) > 0
    from own_rules
  )
  union all
  select 12, 'Nenhuma regra deixa gravar no perfil de outra pessoa', (
    select coalesce(bool_and(writes_own and (cmd = 'INSERT' or reads_own)), false)
    from own_rules
    where cmd in ('INSERT', 'UPDATE', 'ALL')
  )
)
select linha, item, case when ok then 'OK' else 'FALHA' end as resultado
from checks
order by linha;
