-- UTime: ENCERRA o acesso temporário antigo, CONFERE que acabou e, só então, abre um código novo.
-- NÃO execute sem autorização explícita do owner (SIM). Rode UMA vez. Rodar de novo troca o código.
--
-- Use este arquivo quando o código anterior se perdeu, ou quando não se sabe se o acesso antigo ainda existe.
-- Se o acesso já estava encerrado, ele só cria o código novo.
--
-- O que muda na produção: apaga a função public.utime_copia_externa e, se existirem, o papel utime_leitura e o
-- esquema utime_saida da versão antiga. Em seguida cria de novo só a função public.utime_copia_externa(text).
-- Nenhuma tabela ou linha do aplicativo é criada ou alterada.
--
-- Antes de apagar, o arquivo confere o alcance da limpeza. Para e não muda nada se utime_leitura for dono de
-- objeto fora de utime_saida, ou se uma visão ou função de fora depender desse esquema.
-- A concessão do papel a postgres dura só a limpeza: é revogada na mesma transação.
--
-- Se o encerramento não terminar nesta execução (a versão antiga ainda tem uma conexão), o arquivo PARA antes de
-- criar o código e diz o que rodar. Não fica acesso pela metade: o código novo só nasce depois da conferência.
--
-- O código vale 24 horas e aparece uma única vez, na última linha. O banco guarda só o resumo SHA-256 dele.
-- Copie o código direto para os Secrets do Cursor. NUNCA para o chat. As outras linhas podem ser enviadas.
--
-- Se o editor avisar sobre RLS na tabela temporária: toque em "Run without RLS". "Run and enable RLS" acrescenta
-- um comando depois do COMMIT e falha, porque a tabela temporária já foi apagada.
--
-- Encerrar depois da cópia: DROP-PROD-acesso-temporario-de-leitura.sql.
-- Os arquivos separados de encerrar, conferir e criar continuam valendo.

-- 1. Conferir o alcance e só então encerrar o que existir. A função some na hora.
-- A versão antiga só é apagada se não houver conexão dela.
begin;
set local lock_timeout = '8s';
do $guarda$
declare
  papel oid := (select oid from pg_catalog.pg_roles where rolname = 'utime_leitura');
  problemas text;
begin
  if papel is not null then
    select string_agg(x.nome, ', ' order by x.nome) into problemas from (
      select 'esquema ' || nspname as nome from pg_catalog.pg_namespace where nspowner = papel and nspname <> 'utime_saida'
      union all
      select 'relação ' || n.nspname || '.' || c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where c.relowner = papel and n.nspname <> 'utime_saida'
      union all
      select 'função ' || p.oid::regprocedure::text from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where p.proowner = papel and n.nspname <> 'utime_saida'
      union all
      select 'tipo ' || t.oid::regtype::text from pg_catalog.pg_type t join pg_catalog.pg_namespace n on n.oid = t.typnamespace where t.typowner = papel and n.nspname <> 'utime_saida' and not exists (select 1 from pg_catalog.pg_class c where c.reltype = t.oid)
    ) x;
    if problemas is not null then
      raise exception 'PAROU, nada mudou: utime_leitura é dono de objeto fora do backup temporário: %', problemas;
    end if;
  end if;
  if to_regnamespace('utime_saida') is not null then
    select string_agg(x.nome, ', ' order by x.nome) into problemas from (
      select 'visão ' || n.nspname || '.' || c.relname as nome
      from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('v', 'm') and n.nspname <> 'utime_saida' and pg_catalog.pg_get_viewdef(c.oid, true) ilike '%utime_saida%'
      union all
      select 'função ' || p.oid::regprocedure::text
      from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname <> 'utime_saida' and p.prosrc ilike '%utime_saida%'
    ) x;
    if problemas is not null then
      raise exception 'PAROU, nada mudou: há objeto fora do backup que depende de utime_saida: %', problemas;
    end if;
  end if;
end;
$guarda$;
drop function if exists public.utime_copia_externa(text);
do $corta$
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') then
    -- O nome escrito, e não current_user: com current_user, o Postgres 17.6 do Supabase cai.
    -- A concessão é só para o DROP OWNED. Sem ela, o editor do Supabase não é superusuário e o comando falha.
    grant utime_leitura to postgres with inherit true, set false;
    drop owned by utime_leitura;
    revoke utime_leitura from postgres;
  end if;
end;
$corta$;
notify pgrst, 'reload schema';
commit;

begin;
set local lock_timeout = '8s';
do $guarda$
declare
  papel oid := (select oid from pg_catalog.pg_roles where rolname = 'utime_leitura');
  problemas text;
begin
  if papel is not null then
    select string_agg(x.nome, ', ' order by x.nome) into problemas from (
      select 'esquema ' || nspname as nome from pg_catalog.pg_namespace where nspowner = papel and nspname <> 'utime_saida'
      union all
      select 'relação ' || n.nspname || '.' || c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where c.relowner = papel and n.nspname <> 'utime_saida'
      union all
      select 'função ' || p.oid::regprocedure::text from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where p.proowner = papel and n.nspname <> 'utime_saida'
      union all
      select 'tipo ' || t.oid::regtype::text from pg_catalog.pg_type t join pg_catalog.pg_namespace n on n.oid = t.typnamespace where t.typowner = papel and n.nspname <> 'utime_saida' and not exists (select 1 from pg_catalog.pg_class c where c.reltype = t.oid)
    ) x;
    if problemas is not null then
      raise exception 'PAROU, nada mudou: utime_leitura é dono de objeto fora do backup temporário: %', problemas;
    end if;
  end if;
  if to_regnamespace('utime_saida') is not null then
    select string_agg(x.nome, ', ' order by x.nome) into problemas from (
      select 'visão ' || n.nspname || '.' || c.relname as nome
      from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('v', 'm') and n.nspname <> 'utime_saida' and pg_catalog.pg_get_viewdef(c.oid, true) ilike '%utime_saida%'
      union all
      select 'função ' || p.oid::regprocedure::text
      from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname <> 'utime_saida' and p.prosrc ilike '%utime_saida%'
    ) x;
    if problemas is not null then
      raise exception 'PAROU, nada mudou: há objeto fora do backup que depende de utime_saida: %', problemas;
    end if;
  end if;
end;
$guarda$;
do $apaga$
begin
  if exists (
    select 1 from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles r on r.oid = m.roleid
    join pg_catalog.pg_roles u on u.oid = m.member
    where r.rolname = 'utime_leitura' and u.rolname = 'postgres'
  ) then
    raise exception 'PAROU: a concessão temporária do papel a postgres ainda existe. Envie esta tela ao agente.';
  end if;
  if not exists (select 1 from pg_catalog.pg_stat_activity where usename = 'utime_leitura') then
    drop schema if exists utime_saida cascade;
    drop role if exists utime_leitura;
  end if;
end;
$apaga$;
commit;

-- 2. Conferir. 3. Criar o código novo só se a conferência deu zero. Tudo isto é uma transação:
-- se falhar ou a colagem vier cortada antes do COMMIT, o código novo não fica criado.
begin;
set local lock_timeout = '8s';
set local statement_timeout = '110s';
set local search_path = '';
create temporary table utime_resultado (ordem integer, item text, valor text) on commit drop;

do $confere$
declare
  papel bigint;
  sessoes bigint;
  esquema bigint;
  agenda bigint;
  permissoes bigint;
  funcao bigint;
  copias bigint;
  total bigint;
  recado text;
begin
  papel := (select count(*) from pg_catalog.pg_roles where rolname = 'utime_leitura');
  sessoes := (
    select count(*) from pg_catalog.pg_stat_activity s
    where s.usename = 'utime_leitura'
       or (s.usesysid is not null and not exists (select 1 from pg_catalog.pg_roles r where r.oid = s.usesysid)));
  esquema := (select count(*) from pg_catalog.pg_namespace where nspname = 'utime_saida');
  agenda := case when to_regclass('cron.job') is null then 0 else
    (xpath('/row/n/text()', query_to_xml('select count(*) as n from cron.job where username = ''utime_leitura''', true, true, '')))[1]::text::bigint end;
  permissoes := (
    select count(*) from (
      select unnest(c.relacl)::text as entrada from pg_catalog.pg_class c
      union all select unnest(n.nspacl)::text from pg_catalog.pg_namespace n
    ) permissoes_restantes
    where entrada like 'utime\_leitura=%' or entrada ~ '^"?\d+"?=');
  funcao := (select count(*) from pg_catalog.pg_proc where proname = 'utime_copia_externa');
  copias := (
    select count(*) from pg_catalog.pg_stat_activity
    where state = 'active' and pid <> pg_backend_pid() and query like '%utime\_copia\_externa%');
  total := papel + sessoes + esquema + agenda + permissoes + funcao + copias;
  if total = 0 then
    return;
  end if;
  recado := case
    when papel + esquema + agenda + permissoes + funcao = 0 then 'ESPERE 1 MINUTO e rode este arquivo de novo'
    when agenda + permissoes + funcao = 0 then 'LEITURA CORTADA: rode DROP-PROD-acesso-temporario-de-leitura.sql de novo em alguns minutos. Não crie código novo enquanto isso.'
    else 'AINDA ABERTO: envie esta tela ao agente. Nenhum código novo foi criado.'
  end;
  insert into utime_resultado values
    (1, 'RESULTADO', 'PAROU: ' || recado),
    (2, 'papel utime_leitura', papel::text),
    (3, 'sessões abertas do papel ou de papel já apagado', sessoes::text),
    (4, 'esquema temporário utime_saida', esquema::text),
    (5, 'agendamentos criados pelo papel', agenda::text),
    (6, 'permissões que sobraram', permissoes::text),
    (7, 'função utime_copia_externa', funcao::text),
    (8, 'cópias ainda em andamento', copias::text);
end;
$confere$;

do $acesso$
declare
  codigo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  -- Só estas colunas saem de auth e storage. Ficam de fora os códigos de confirmação, recuperação e troca de e-mail.
  permitidas constant jsonb := '{
    "auth.users": ["instance_id", "id", "aud", "role", "email", "encrypted_password", "email_confirmed_at", "invited_at", "last_sign_in_at", "raw_app_meta_data", "raw_user_meta_data", "is_super_admin", "created_at", "updated_at", "phone", "phone_confirmed_at", "banned_until", "is_sso_user", "deleted_at", "is_anonymous"],
    "auth.identities": ["provider_id", "user_id", "identity_data", "provider", "last_sign_in_at", "created_at", "updated_at", "id"],
    "storage.buckets": ["id", "name", "owner", "owner_id", "public", "avif_autodetection", "file_size_limit", "allowed_mime_types", "created_at", "updated_at"],
    "storage.objects": ["id", "bucket_id", "name", "owner", "owner_id", "version", "metadata", "user_metadata", "created_at", "updated_at", "last_accessed_at"]
  }';
  conhecidas constant text[] := string_to_array('account_exit_survey challenge_checkins challenge_commitments challenge_contracts challenge_drafts challenge_obligations challenge_rescissions checkin_prompt_state circle_closures circle_events circle_friend_requests circle_friends circle_lookup_guard circle_memberships circle_personal_habits circle_results circle_setup day_celebrations habit_catalog habit_completion_events habit_day_logs habit_routines hydration_days journey_days journey_state mood_checkins profiles sleep_checkins sleep_preferences user_habits experience_days experience_events experience_presentations experience_runs experience_settings user_contract_seals user_experience user_level_history utime_schema_migrations', ' ');
  agendamentos_conhecidos constant text[] := array['circle-close-brasilia', 'circle-close-brasilia-retry', 'settle-challenge-contracts', 'purge-account-exit-survey', 'experience-close-all'];
  problemas text;
  tabelas text;
  sequencias text;
  fora text;
  agenda text := $$'[]'::json$$;
  estrutura text;
  resposta json;
  inicio timestamptz := clock_timestamp();
begin
  if exists (select 1 from utime_resultado) then
    return;
  end if;
  if exists (select 1 from pg_catalog.pg_proc where proname = 'utime_copia_externa')
     or exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') or to_regnamespace('utime_saida') is not null then
    raise exception 'PAROU, nada mudou: o acesso antigo ainda existe. Nenhum código novo foi criado. Rode DROP-PROD-acesso-temporario-de-leitura.sql.';
  end if;

  -- Tipo de objeto que a cópia não sabe recriar: parar é melhor que omitir em silêncio.
  select string_agg(x.nome, ', ' order by x.nome) into problemas from (
    select 'relação ' || c.relname as nome from pg_catalog.pg_class c
    where c.relnamespace = 'public'::regnamespace and (c.relkind in ('p', 'm', 'f') or (c.relkind = 'r' and (c.relpersistence <> 'p' or c.relispartition or c.relreplident = 'i'))
      or c.relkind = 'c' and exists (select 1 from pg_catalog.pg_type t where t.typrelid = c.oid))
    union all select 'herança ' || i.inhrelid::regclass from pg_catalog.pg_inherits i join pg_catalog.pg_class c on c.oid = i.inhrelid where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    union all select 'função especial ' || p.proname from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind in ('a', 'w') and not exists (select 1 from pg_catalog.pg_depend d where d.objid = p.oid and d.deptype = 'e')
    union all select 'tipo ' || t.typname from pg_catalog.pg_type t where t.typnamespace = 'public'::regnamespace and t.typtype in ('d', 'r') and not exists (select 1 from pg_catalog.pg_depend d where d.objid = t.oid and d.deptype = 'e')
    union all select 'regra ' || r.rulename from pg_catalog.pg_rewrite r join pg_catalog.pg_class c on c.oid = r.ev_class where c.relnamespace = 'public'::regnamespace and r.rulename <> '_RETURN'
    union all select 'espaço de arquivos com versões: ' || o.bucket_id from storage.objects o where to_jsonb(o) ->> 'archived_at' is not null or to_jsonb(o) ->> 'is_delete_marker' = 'true' group by o.bucket_id
    union all select 'estatística ' || s.stxname from pg_catalog.pg_statistic_ext s where s.stxnamespace = 'public'::regnamespace
  ) x;
  if problemas is not null then
    raise exception 'PAROU, nada mudou: a cópia ainda não sabe recriar isto: %. Envie esta tela ao agente.', problemas;
  end if;

  -- Cada tabela entra pelo nome e com a lista de colunas escrita no texto da função: nada é escolhido por quem chama.
  select string_agg(format('select %L::text as nome, %L::json as colunas, count(*) as linhas, coalesce(md5(string_agg(md5(l), %L order by md5(l))), %L) as resumo, coalesce(json_agg(l), %L::json) as conteudo from (select row(%s)::text as l from %s) x',
      a.nome, a.definicao, '', '-', '[]', a.colunas, a.fonte), ' union all ' order by a.nome) into tabelas
  from (
    select n.nspname || '.' || c.relname as nome, format('%I.%I', n.nspname, c.relname) as fonte,
           string_agg(quote_ident(a.attname), ', ' order by a.attnum) as colunas,
           json_agg(json_build_array(a.attname, format_type(a.atttypid, a.atttypmod)) order by a.attnum) as definicao
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
    where c.relkind = 'r' and (n.nspname = 'public' or permitidas -> (n.nspname || '.' || c.relname) ? a.attname)
    group by 1, 2
  ) a;

  select coalesce(string_agg(format('select %L::text as nome, last_value as valor, is_called as usada from %s', c.oid::regclass::text, format('public.%I', c.relname)), ' union all '), 'select null::text as nome, null::bigint as valor, null::boolean as usada where false') into sequencias
  from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'S';

  -- Só o nome e o número de linhas do que fica de fora.
  select string_agg(format('select %L::text as tabela, count(*) as linhas from %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname), ' union all ' order by n.nspname, c.relname) into fora
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and (n.nspname = 'auth' and c.relname not in ('users', 'identities', 'schema_migrations') or n.nspname = 'vault' and c.relname = 'secrets')
    and has_schema_privilege(n.oid, 'usage') and has_table_privilege(c.oid, 'select');
  fora := coalesce(fora, 'select null::text as tabela, 0::bigint as linhas where false');

  -- O comando de um agendamento pode ter chave dentro: só nome, horário e situação.
  if to_regclass('cron.job') is not null then
    agenda := format($$(select coalesce(json_agg(json_build_object('nome', coalesce(jobname, 'sem nome'), 'quando', schedule, 'ligado', active, 'conhecido', coalesce(jobname, '') = any (%L::text[])) order by jobname), '[]') from cron.job)$$, agendamentos_conhecidos);
  end if;

  estrutura := $estrutura$
  with propria as (select d.objid, d.classid from pg_catalog.pg_depend d where d.deptype = 'e'),
  rel as (
    select c.*, format('public.%I', c.relname) as nome from pg_catalog.pg_class c
    where c.relnamespace = 'public'::regnamespace and not exists (select 1 from propria e where e.objid = c.oid and e.classid = 'pg_class'::regclass)
  ),
  fun as (
    select p.*, p.oid::regprocedure::text as nome from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind in ('f', 'p') and p.proname <> 'utime_copia_externa'
      and not exists (select 1 from propria e where e.objid = p.oid and e.classid = 'pg_proc'::regclass)
  ),
  seq as (
    select rel.oid, rel.nome, d.deptype, d.refobjid, d.refobjsubid,
           format('start with %s increment by %s minvalue %s maxvalue %s cache %s%s', s.seqstart, s.seqincrement, s.seqmin, s.seqmax, s.seqcache, case when s.seqcycle then ' cycle' else '' end) as ajuste, format_type(s.seqtypid, null) as tipo
    from rel join pg_catalog.pg_sequence s on s.seqrelid = rel.oid
    left join pg_catalog.pg_depend d on d.objid = rel.oid and d.classid = 'pg_class'::regclass and d.refclassid = 'pg_class'::regclass and d.deptype in ('a', 'i')
  ),
  gatilho as (
    select t.oid, t.tgname, t.tgenabled, format('%I.%I', n.nspname, c.relname) as tabela, f.pronamespace = 'public'::regnamespace as nosso
    from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid = t.tgrelid join pg_catalog.pg_namespace n on n.oid = c.relnamespace join pg_catalog.pg_proc f on f.oid = t.tgfoid
    where not t.tgisinternal and (n.nspname = 'public' or n.nspname in ('auth', 'storage') and f.pronamespace = 'public'::regnamespace)
  ),
  acesso as (
    select case when relkind = 'S' then 'sequence' else 'table' end as tipo, nome, relowner as dono, coalesce(relacl, acldefault(case when relkind = 'S' then 's' else 'r' end::"char", relowner)) as acl from rel where relkind in ('r', 'v', 'S')
    union all select 'routine', nome, proowner, coalesce(proacl, acldefault('f', proowner)) from fun
    union all select 'schema', 'public', nspowner, coalesce(nspacl, acldefault('n', nspowner)) from pg_catalog.pg_namespace where nspname = 'public'
  ),
  passo(fase, ordem, sql) as (
    select 1, 1, format('create extension if not exists %I%s;', e.extname, case when n.nspname = 'pg_catalog' then '' else format(' with schema %I', n.nspname) end)
      from pg_catalog.pg_extension e join pg_catalog.pg_namespace n on n.oid = e.extnamespace where e.extname <> 'plpgsql'
    union all select 1, 2, format('create type public.%I as enum (%s);', t.typname, (select string_agg(quote_literal(l.enumlabel), ', ' order by l.enumsortorder) from pg_catalog.pg_enum l where l.enumtypid = t.oid))
      from pg_catalog.pg_type t where t.typnamespace = 'public'::regnamespace and t.typtype = 'e' and not exists (select 1 from propria e where e.objid = t.oid and e.classid = 'pg_type'::regclass)
    union all select 1, 3, format('create sequence %s as %s %s;', nome, tipo, ajuste) from seq where deptype is distinct from 'i'
    union all select 1, 4, format(E'create table %s (\n  %s\n)%s;', rel.nome, string_agg(concat_ws(' ', quote_ident(a.attname), format_type(a.atttypid, a.atttypmod),
          case when a.attcollation <> t.typcollation then (select format('collate %I.%I', cn.nspname, co.collname) from pg_catalog.pg_collation co join pg_catalog.pg_namespace cn on cn.oid = co.collnamespace where co.oid = a.attcollation) end,
          case when a.attgenerated = 's' then format('generated always as (%s) stored', pg_get_expr(d.adbin, d.adrelid)) end,
          case when a.attidentity <> '' then format('generated %s as identity (sequence name %s %s)', case a.attidentity when 'a' then 'always' else 'by default' end, seq.nome, seq.ajuste) end,
          case when a.attnotnull then 'not null' end), E',\n  ' order by a.attnum), coalesce(' with (' || array_to_string(rel.reloptions, ', ') || ')', ''))
      from rel join pg_catalog.pg_attribute a on a.attrelid = rel.oid and a.attnum > 0 and not a.attisdropped join pg_catalog.pg_type t on t.oid = a.atttypid
      left join pg_catalog.pg_attrdef d on d.adrelid = rel.oid and d.adnum = a.attnum left join seq on seq.deptype = 'i' and seq.refobjid = rel.oid and seq.refobjsubid = a.attnum
      where rel.relkind = 'r' group by rel.nome, rel.reloptions
    union all select 1, 5, rtrim(pg_get_functiondef(oid), E'\n') || ';' from fun
    union all select 2, 1, format('alter table %s alter column %I set default %s;', rel.nome, a.attname, pg_get_expr(d.adbin, d.adrelid))
      from rel join pg_catalog.pg_attrdef d on d.adrelid = rel.oid join pg_catalog.pg_attribute a on a.attrelid = rel.oid and a.attnum = d.adnum where rel.relkind = 'r' and a.attgenerated = ''
    union all select 2, 2, format('alter sequence %s owned by %s.%I;', seq.nome, rel.nome, a.attname) from seq join rel on rel.oid = seq.refobjid join pg_catalog.pg_attribute a on a.attrelid = rel.oid and a.attnum = seq.refobjsubid where seq.deptype = 'a'
    union all select 2, case k.contype when 'f' then 5 when 'c' then 4 else 3 end, format('alter table %s add constraint %I %s;', rel.nome, k.conname, pg_get_constraintdef(k.oid)) from pg_catalog.pg_constraint k join rel on rel.oid = k.conrelid where k.contype in ('p', 'u', 'x', 'c', 'f')
    union all select 2, 6, pg_get_indexdef(i.indexrelid) || ';' from pg_catalog.pg_index i join rel on rel.oid = i.indrelid where not exists (select 1 from pg_catalog.pg_constraint k where k.conindid = i.indexrelid and k.contype in ('p', 'u', 'x'))
    union all select 2, 7, format('create view %s%s as %s', nome, coalesce(' with (' || array_to_string(reloptions, ', ') || ')', ''), pg_get_viewdef(oid)) from rel where relkind = 'v'
    union all select 2, 8, pg_get_triggerdef(oid) || ';' from gatilho where nosso
    union all select 2, 9, format('alter table %s %s trigger %I;', tabela, case tgenabled when 'D' then 'disable' when 'A' then 'enable always' else 'enable replica' end, tgname) from gatilho where nosso and tgenabled <> 'O'
    union all select 2, 9, format('alter table %s replica identity %s;', nome, case relreplident when 'f' then 'full' else 'nothing' end) from rel where relkind = 'r' and relreplident in ('f', 'n')
    union all select 2, 10, format('alter table %s enable row level security;', nome) from rel where relkind = 'r' and relrowsecurity
    union all select 2, 10, format('alter table %s force row level security;', nome) from rel where relkind = 'r' and relforcerowsecurity
    union all select 2, 11, format('create policy %I on %I.%I as %s for %s to %s%s%s;', policyname, schemaname, tablename, lower(permissive), lower(cmd), (select string_agg(quote_ident(papel), ', ' order by papel) from unnest(roles) papel), ' using (' || qual || ')', ' with check (' || with_check || ')')
      from pg_catalog.pg_policies where schemaname in ('public', 'auth', 'storage')
    union all select 2, 12, format('alter %s %s owner to %I;', case when relkind = 'v' then 'view' when relkind = 'S' then 'sequence' else 'table' end, nome, relowner::regrole::text) from rel where (relkind in ('r', 'v') or relkind = 'S' and not exists (select 1 from seq where seq.oid = rel.oid and seq.deptype is not null))
    union all select 2, 12, format('alter routine %s owner to %I;', nome, proowner::regrole::text) from fun
    union all select 2, 13, format('revoke all on %s %s from public, anon, authenticated, service_role;', tipo, nome) from acesso
    union all select 2, 14, format('grant %s on %s %s to %s%s;', string_agg(lower(g.privilege_type), ', ' order by g.privilege_type), tipo, nome, coalesce(quote_ident(r.rolname), 'public'), case when g.is_grantable then ' with grant option' else '' end)
      from acesso cross join lateral aclexplode(acl) g left join pg_catalog.pg_roles r on r.oid = g.grantee
      where g.grantee <> dono and (g.grantee = 0 or r.rolname ~ '^(postgres|anon|authenticated|service_role|authenticator|dashboard_user|supabase_.*)$') group by tipo, nome, r.rolname, g.is_grantable
    union all select 2, 15, format('grant %s (%I) on table %s to %s;', lower(g.privilege_type), a.attname, rel.nome, coalesce(quote_ident(r.rolname), 'public')) from rel join pg_catalog.pg_attribute a on a.attrelid = rel.oid and a.attacl is not null and not a.attisdropped cross join lateral aclexplode(a.attacl) g left join pg_catalog.pg_roles r on r.oid = g.grantee where g.grantee <> rel.relowner
    union all select 2, 16, format('alter default privileges for role postgres in schema public revoke all on %s from anon, authenticated, service_role;', case defaclobjtype when 'r' then 'tables' when 'S' then 'sequences' else 'functions' end) from pg_catalog.pg_default_acl where defaclrole = 'postgres'::regrole and defaclnamespace = 'public'::regnamespace and defaclobjtype in ('r', 'S', 'f')
    union all select 2, 17, format('alter default privileges for role postgres in schema public grant %s on %s to %s;', string_agg(lower(g.privilege_type), ', ' order by g.privilege_type), case defaclobjtype when 'r' then 'tables' when 'S' then 'sequences' else 'functions' end, coalesce(quote_ident(r.rolname), 'public'))
      from pg_catalog.pg_default_acl cross join lateral aclexplode(defaclacl) g left join pg_catalog.pg_roles r on r.oid = g.grantee where defaclrole = 'postgres'::regrole and defaclnamespace = 'public'::regnamespace and defaclobjtype in ('r', 'S', 'f') and g.grantee <> defaclrole group by defaclobjtype, r.rolname
    union all select 2, 18, case when d.classoid = 'pg_proc'::regclass then format('comment on routine %s is %L;', fun.nome, d.description) when d.objsubid > 0 then format('comment on column %s.%I is %L;', rel.nome, a.attname, d.description) else format('comment on %s %s is %L;', case rel.relkind when 'v' then 'view' when 'S' then 'sequence' when 'i' then 'index' else 'table' end, rel.nome, d.description) end
      from pg_catalog.pg_description d left join rel on rel.oid = d.objoid and d.classoid = 'pg_class'::regclass left join fun on fun.oid = d.objoid and d.classoid = 'pg_proc'::regclass left join pg_catalog.pg_attribute a on a.attrelid = rel.oid and a.attnum = d.objsubid where rel.oid is not null or fun.oid is not null
    union all select 2, 19, format('alter publication %I add table %I.%I;', pubname, schemaname, tablename) from pg_catalog.pg_publication_tables where schemaname = 'public' and pubname = 'supabase_realtime'
    union all select 2, 20, format('create event trigger %I on %s%s execute function %s();', v.evtname, v.evtevent, coalesce(' when tag in (' || (select string_agg(quote_literal(x), ', ') from unnest(v.evttags) x) || ')', ''), format('public.%I', p.proname)) from pg_catalog.pg_event_trigger v join pg_catalog.pg_proc p on p.oid = v.evtfoid where p.pronamespace = 'public'::regnamespace
  )
  $estrutura$;

  execute 'create function public.utime_copia_externa(codigo text) returns json language plpgsql stable security definer '
    || $$set search_path = '' set timezone = 'UTC' set datestyle = 'ISO, YMD' set intervalstyle = 'postgres' set bytea_output = 'hex' set extra_float_digits = 1 set statement_timeout = '60s' as $$
    || quote_literal(format($corpo$
begin
  if now() > %L::timestamptz or encode(sha256(convert_to(coalesce(codigo, ''), 'UTF8')), 'hex') <> %L then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  return json_build_object(
    'formato', 2, 'feitaEm', now(), 'servidor', current_setting('server_version'),
    'tabelas', (select json_agg(x order by x.nome) from (%s) x),
    'sequencias', (select coalesce(json_agg(x order by x.nome), '[]') from (%s) x),
    'estrutura', (%s select json_agg(json_build_array(fase, sql) order by fase, ordem, sql) from passo),
    'agendamentos', %s,
    'espacos', (select coalesce(json_agg(json_build_object('id', id, 'publico', public) order by id), '[]') from storage.buckets),
    'arquivos', (select coalesce(json_agg(json_build_object('bucket', bucket_id, 'nome', name, 'tamanho', metadata ->> 'size', 'etiqueta', metadata ->> 'eTag', 'tipo', metadata ->> 'mimetype', 'cache', metadata ->> 'cacheControl') order by bucket_id, name), '[]') from storage.objects),
    'gatilhosDeFora', (select coalesce(json_agg(c.relname || '.' || t.tgname), '[]') from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid = t.tgrelid join pg_catalog.pg_proc f on f.oid = t.tgfoid where not t.tgisinternal and c.relnamespace = 'public'::regnamespace and f.pronamespace <> 'public'::regnamespace),
    'papeisProprios', (select coalesce(json_agg(rolname order by rolname), '[]') from pg_catalog.pg_roles where rolname !~ '^(pg_.*|postgres|anon|authenticated|service_role|authenticator|dashboard_user|pgbouncer|pgsodium_.*|supabase_.*|cli_login_.*)$'),
    'ajustesProprios', (select coalesce(json_agg(split_part(a, '=', 1)), '[]') from pg_catalog.pg_db_role_setting s, unnest(s.setconfig) a where s.setrole = 0),
    'esquemasDeFora', (select coalesce(json_agg(distinct n.nspname), '[]') from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p') and n.nspname !~ '^(pg_.*|information_schema|public|auth|storage|cron|net|vault|realtime|_realtime|extensions|graphql.*|pgsodium.*|pgbouncer|supabase_.*|utime_copia|utime_teste)$'),
    'fora', (select coalesce(json_agg(x order by x.tabela), '[]') from (%s) x where x.linhas > 0));
end;
$corpo$, now() + interval '24 hours', encode(sha256(convert_to(codigo, 'UTF8')), 'hex'), tabelas, sequencias, estrutura, agenda, fora));
  revoke all on function public.utime_copia_externa(text) from public, anon, authenticated, service_role;
  grant execute on function public.utime_copia_externa(text) to anon;

  -- Ensaio da própria função, na mesma transação. Qualquer erro desfaz tudo.
  resposta := public.utime_copia_externa(codigo);
  begin
    perform public.utime_copia_externa(codigo || 'x');
    raise exception 'PAROU, nada mudou: a função aceitou um código errado.' using errcode = 'P0002';
  exception when insufficient_privilege then null;
  end;
  if exists (select 1 from pg_catalog.pg_roles r where r.rolname in ('authenticated', 'service_role') and has_function_privilege(r.oid, 'public.utime_copia_externa(text)', 'execute')) then
    raise exception 'PAROU, nada mudou: a função ficou aberta a outro papel.';
  end if;
  if octet_length(resposta::text) > 40 * 1024 * 1024 then
    raise exception 'PAROU, nada mudou: a cópia teria %. Envie esta tela ao agente.', pg_size_pretty(octet_length(resposta::text)::bigint);
  end if;

  insert into utime_resultado
  with t as (select x ->> 'nome' as nome, (x ->> 'linhas')::bigint as linhas from json_array_elements(resposta -> 'tabelas') x)
  select 1, 'RESULTADO', 'ACESSO CRIADO'
  union all select 2, 'Tabelas do aplicativo', count(*) || ', com ' || sum(linhas) || ' linhas' from t where nome like 'public.%'
  union all select 3, 'Tabelas que o repositório não conhece', coalesce(string_agg(nome || ' (' || linhas || ')', ', ' order by nome), 'nenhuma') from t where nome like 'public.%' and substr(nome, 8) <> all (conhecidas)
  union all select 4, 'Contas', coalesce(sum(linhas) filter (where nome = 'auth.users'), 0) || ' contas, ' || coalesce(sum(linhas) filter (where nome = 'auth.identities'), 0) || ' formas de entrar' from t
  union all select 5, 'Contas com verificação em duas etapas', coalesce((select x ->> 'linhas' from json_array_elements(resposta -> 'fora') x where x ->> 'tabela' = 'auth.mfa_factors'), '0')
  union all select 6, 'Fotos e arquivos', coalesce((select string_agg(b.name || ' (' || case when b.public then 'público' else 'PRIVADO' end || '): ' || (select count(*) from storage.objects o where o.bucket_id = b.id), ', ' order by b.name) from storage.buckets b), 'nenhum espaço')
  union all select 7, 'Agendamentos desconhecidos', coalesce((select string_agg(x ->> 'nome', ', ') from json_array_elements(resposta -> 'agendamentos') x where not (x ->> 'conhecido')::boolean), 'nenhum')
  union all select 8, 'Fora da cópia: esquemas, papéis e gatilhos de terceiros', coalesce((select string_agg(x, ', ') from (select json_array_elements_text(resposta -> 'esquemasDeFora') union all select json_array_elements_text(resposta -> 'papeisProprios') union all select json_array_elements_text(resposta -> 'gatilhosDeFora')) y(x)), 'nada')
  union all select 9, 'Tamanho e tempo', pg_size_pretty(octet_length(resposta::text)::bigint) || ', ' || round(extract(epoch from clock_timestamp() - inicio)::numeric, 1) || ' s'
  union all select 10, 'Validade', '24 horas'
  union all select 11, 'CÓDIGO: só para os Secrets do Cursor, NUNCA no chat', codigo;
end;
$acesso$;

notify pgrst, 'reload schema';
select item, valor from utime_resultado order by ordem;
commit;
