-- UTime: cria um acesso TEMPORÁRIO, só de leitura, para o agente fazer uma cópia fora do projeto.
-- NÃO execute sem autorização explícita do owner (SIM).
-- RISCO: durante 24 horas, quem tiver a senha lê os dados do aplicativo, os e-mails e as senhas cifradas.
-- Não lê sessões abertas, o Vault nem as senhas do banco. Não grava, não apaga, não agenda e não muda a estrutura.
-- A senha aparece uma única vez, no resultado: copie direto para
-- Cursor Dashboard > Cloud Agents > Secrets. Nunca para o chat.
-- Depois da cópia, encerre com DROP-PROD-acesso-temporario-de-leitura.sql.
--
-- O papel não usa pg_read_all_data: ele abriria todos os esquemas, inclusive o do pg_cron,
-- onde qualquer papel pode criar agendamentos e apagar o histórico de execuções.

begin;
set local lock_timeout = '8s';
create temporary table utime_acesso (senha text) on commit preserve rows;
do $acesso$
declare
  senha text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  item record;
  fora text;
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') or to_regnamespace('utime_saida') is not null then
    raise exception 'PAROU, nada mudou: o acesso temporário já existe. Encerre o anterior antes.';
  end if;
  execute format('create role utime_leitura login bypassrls connection limit 3 password %L valid until %L', senha, now() + interval '24 hours');
  alter role utime_leitura set default_transaction_read_only = on;
  grant usage on schema public, storage to utime_leitura;
  grant select on all tables in schema public to utime_leitura;
  grant select on all sequences in schema public to utime_leitura;
  grant select on storage.buckets, storage.objects to utime_leitura;

  -- O dono do projeto não pode repassar o esquema auth. As visões mostram só o que uma conta precisa para voltar.
  create schema utime_saida;
  revoke all on schema utime_saida from public;
  for item in
    select c.relname, string_agg(quote_ident(a.attname), ', ' order by a.attnum) as colunas
    from pg_catalog.pg_class c
    join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
    where c.relnamespace = 'auth'::regnamespace and c.relkind = 'r' and c.relname in ('users', 'identities', 'mfa_factors')
    group by c.relname
  loop
    execute format('create view utime_saida.%1$I as select %2$s from auth.%1$I', item.relname, item.colunas);
  end loop;
  if to_regclass('cron.job') is not null then
    create view utime_saida.agendamentos as select jobname, schedule, active, command from cron.job;
  end if;
  -- Só o nome e o número de linhas do que não será copiado, para a cópia não omitir nada em silêncio.
  select string_agg(format('select %L::text as tabela, count(*) as linhas from auth.%I', 'auth.' || c.relname, c.relname), ' union all ' order by c.relname) into fora
  from pg_catalog.pg_class c
  where c.relnamespace = 'auth'::regnamespace and c.relkind = 'r'
    and c.relname not in ('users', 'identities', 'mfa_factors', 'schema_migrations')
    and has_table_privilege(c.oid, 'select');
  execute 'create view utime_saida.fora_da_copia as ' || coalesce(fora, 'select null::text as tabela, 0::bigint as linhas where false');
  revoke all on all tables in schema utime_saida from public, anon, authenticated, service_role;
  grant usage on schema utime_saida to utime_leitura;
  grant select on all tables in schema utime_saida to utime_leitura;
  insert into utime_acesso values (senha);
end;
$acesso$;
commit;

select 'ACESSO CRIADO' as resultado, 'utime_leitura' as usuario, senha, 'expira em 24 horas' as validade from utime_acesso;
