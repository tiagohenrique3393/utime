-- UTime: DIAGNÓSTICO das funções de Premium do banco oficial (SOMENTE LEITURA).
-- Cole o arquivo inteiro no SQL Editor, execute e envie TODAS as linhas do resultado.
--
-- Por que existe: o VERIFY-BEFORE encontrou texto diferente do repositório em
-- challenge_is_premium(uuid) e utime_require_premium(). Aqui aparece o texto real, para comparar.
--
-- O que mostra: texto, dono, permissões e dependências dessas funções; colunas, políticas e
-- gatilhos das tabelas que elas usam. Nenhuma linha de tabela de usuários é lida.
-- E-mails, identificadores (UUID) e valores longos com cara de chave saem mascarados.
-- Nenhuma função do aplicativo é chamada: só o catálogo do Postgres é consultado.
--
-- Tudo roda numa única transação somente leitura, encerrada com ROLLBACK.

begin transaction read only;

with recursive known(name, codes) as (
  -- Versões guardadas no repositório. O texto das dependências só aparece quando difere delas.
  values
    ('challenge_is_premium', '7d355001e848 61b49c9c0847'),
    ('utime_require_premium', '9d2f2e8da02a'),
    ('utime_lifetime_emails', '48244b27d54d'),
    ('utime_user_has_lifetime_email', '0098dbc46373'),
    ('utime_ensure_lifetime_plan', 'ce4831fe3fc4'),
    ('utime_lifetime_user_ids', '405de73475ce'),
    ('utime_user_has_lifetime', '0760d97867ee'),
    ('protect_profile_plan', 'af0b43881caa 598322e05f54 2fe9c9d50a66'),
    ('utime_my_plan', '9b679f06281d')
),
functions as (
  select p.oid, n.nspname, p.proname, p.oid::regprocedure::text as signature, p.prosrc, p.proowner, p.prolang,
         p.provolatile, p.prosecdef, p.proconfig, p.proacl,
         left(md5(regexp_replace(regexp_replace(regexp_replace(p.prosrc, '/\*.*?\*/', '', 'g'), '--[^\n]*', '', 'g'), '\s', '', 'g')), 12) as code
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where p.prokind = 'f'
    and n.nspname !~ '^pg_'
    and n.nspname not in ('information_schema', 'auth', 'storage', 'extensions', 'graphql', 'graphql_public', 'realtime', 'vault', 'net', 'cron', 'pgsodium', 'pgsodium_masks', 'supabase_functions', 'supabase_migrations')
),
reached(oid) as (
  select f.oid from functions f
  where f.nspname = 'public' and f.proname in ('challenge_is_premium', 'utime_require_premium', 'protect_profile_plan', 'utime_my_plan')
  union
  select f.oid
  from reached r
  join functions caller on caller.oid = r.oid
  join functions f on caller.prosrc ~* ('\m' || f.nspname || '\.' || f.proname || '\s*\(')
),
chosen as (
  select f.*,
         case f.proname when 'challenge_is_premium' then 1 when 'utime_require_premium' then 2 else 3 end as place,
         coalesce(f.code = any (string_to_array(k.codes, ' ')), false) as same
  from reached r
  join functions f on f.oid = r.oid
  left join known k on f.nspname = 'public' and k.name = f.proname
),
tables as (
  select distinct c.oid, n.nspname || '.' || c.relname as name, c.relkind, c.relrowsecurity, c.relforcerowsecurity
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join chosen f on f.prosrc ~* ('\m' || n.nspname || '\.' || c.relname || '\M')
  where c.relkind in ('r', 'p', 'v', 'm') and n.nspname !~ '^pg_' and n.nspname not in ('information_schema', 'auth')
  union
  select c.oid, 'public.profiles', c.relkind, c.relrowsecurity, c.relforcerowsecurity
  from pg_catalog.pg_class c where c.oid = to_regclass('public.profiles')
),
lines as (
  select f.place * 100 as part, f.signature as object, 0 as line, 'FUNÇÃO' as kind,
         'código ' || f.code || case when f.same then ' (igual ao repositório)' else ' (DIFERENTE do repositório)' end
         || ' | devolve ' || pg_catalog.pg_get_function_result(f.oid)
         || ' | argumentos ' || coalesce(nullif(pg_catalog.pg_get_function_arguments(f.oid), ''), 'nenhum')
         || ' | ' || (select l.lanname from pg_catalog.pg_language l where l.oid = f.prolang)
         || ' | ' || case f.provolatile when 'v' then 'volatile' when 's' then 'stable' else 'immutable' end
         || ' | ' || case when f.prosecdef then 'SECURITY DEFINER' else 'SECURITY INVOKER' end
         || ' | dono ' || pg_catalog.pg_get_userbyid(f.proowner)
         || ' | ' || coalesce(array_to_string(f.proconfig, ', '), 'sem search_path fixo')
         || ' | executam: ' || coalesce(nullif(concat_ws(', ',
              case when has_function_privilege('anon', f.oid, 'execute') then 'anon' end,
              case when has_function_privilege('authenticated', f.oid, 'execute') then 'authenticated' end,
              case when has_function_privilege('service_role', f.oid, 'execute') then 'service_role' end), ''), 'nenhum papel do aplicativo')
         || ' | acl ' || coalesce(f.proacl::text, 'padrão (PUBLIC executa)') as content
  from chosen f
  union all
  select f.place * 100, f.signature, source.line::integer, 'TEXTO', source.content
  from chosen f
  cross join lateral regexp_split_to_table(f.prosrc, '\r?\n') with ordinality as source(content, line)
  where (f.place < 3 or not f.same) and btrim(source.content) <> ''
  union all
  select 400, target.name, 0, 'QUEM CHAMA', coalesce(string_agg(f.proname, ', ' order by f.proname), 'ninguém')
  from (values ('challenge_is_premium'), ('utime_require_premium')) target(name)
  left join functions f on f.prosrc ~* ('\m' || target.name || '\s*\(')
  group by target.name
  union all
  select 500, t.name, 0, 'TABELA',
         'RLS ' || case when t.relrowsecurity then 'ligado' else 'DESLIGADO' end
         || ' | anon: ' || coalesce((select string_agg(p, ', ') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p where has_table_privilege('anon', t.oid, p)), 'nada')
         || ' | authenticated: ' || coalesce((select string_agg(p, ', ') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p where has_table_privilege('authenticated', t.oid, p)), 'nada')
  from tables t
  union all
  select 500, t.name, 1, 'COLUNAS',
         (select string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod), ', ' order by a.attnum)
          from pg_catalog.pg_attribute a where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped)
  from tables t
  union all
  select 500, t.name, 2, 'POLÍTICA',
         p.polname || ' | ' || case p.polcmd when 'r' then 'select' when 'a' then 'insert' when 'w' then 'update' when 'd' then 'delete' else 'all' end
         || ' | ' || case when p.polpermissive then 'permissiva' else 'restritiva' end
         || ' | papéis ' || coalesce((select string_agg(r.rolname, ', ') from pg_catalog.pg_roles r where r.oid = any (p.polroles)), 'PUBLIC')
         || ' | using ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-')
         || ' | check ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-')
  from tables t join pg_catalog.pg_policy p on p.polrelid = t.oid
  union all
  select 500, t.name, 3, 'GATILHO',
         g.tgname || ' | ' || g.tgfoid::regprocedure::text || ' | ' || case g.tgenabled when 'D' then 'DESLIGADO' else 'ligado' end
  from tables t join pg_catalog.pg_trigger g on g.tgrelid = t.oid and not g.tgisinternal
  union all
  select 600, 'supabase_migrations.schema_migrations', 0, 'HISTÓRICO',
         case when to_regclass('supabase_migrations.schema_migrations') is null then 'não existe: as mudanças foram coladas no SQL Editor'
              else 'existe' end
),
masked as (
  select part, object, line, kind,
    regexp_replace(
      regexp_replace(
        regexp_replace(content, '[[:alnum:]._%+-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)+', '<e-mail>', 'g'),
        '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '<uuid>', 'g'),
      '(eyJ|sk_|sb_|whsec_|rcat_)[A-Za-z0-9_.-]{8,}|[A-Za-z0-9+/=]{32,}', '<valor oculto>', 'g') as content
  from lines
)
select row_number() over (order by part, object, line, kind, content) as n,
       object as objeto, kind as tipo, content as conteudo
from masked
union all
select 0, 'trava de somente leitura', 'INFO',
       case when current_setting('transaction_read_only') = 'on' then 'ligada' else 'DESLIGADA' end
       || ' | Postgres ' || current_setting('server_version')
order by n;

rollback;
