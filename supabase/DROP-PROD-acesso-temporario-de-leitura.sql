-- UTime: ENCERRA o acesso temporário criado por BACKUP-PROD-acesso-temporario-de-leitura.sql.
-- NÃO execute sem autorização explícita do owner (SIM). Rode logo depois da cópia, ou para desistir. Pode ser repetido.
-- O editor avisa que o comando é destrutivo: ele só apaga a função public.utime_copia_externa e, se existirem,
-- o papel utime_leitura e o esquema utime_saida da versão antiga. Nenhuma tabela ou linha do aplicativo é tocada.
-- Antes de apagar, confere o alcance. Para e não muda nada se utime_leitura for dono de objeto fora de utime_saida,
-- ou se uma visão ou função de fora depender desse esquema. A concessão do papel a postgres é revogada na mesma transação.
--
-- Resultados possíveis:
--   ACESSO ENCERRADO  o código não abre mais nada. Uma cópia já em andamento termina em até 60 segundos.
--   LEITURA CORTADA   só na versão antiga: o papel já não lê nada, mas ainda há uma conexão. Rode de novo em alguns minutos.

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
    grant utime_leitura to postgres with inherit true, set false;
    drop owned by utime_leitura;
    revoke utime_leitura from postgres;
  end if;
end;
$corta$;
notify pgrst, 'reload schema';
commit;

-- Versão antiga: derrubar a conexão à força faria o pooler insistir com a senha recusada e ser bloqueado.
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

select case when exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura')
            then 'LEITURA CORTADA: rode este arquivo de novo em alguns minutos'
            else 'ACESSO ENCERRADO' end as resultado;
