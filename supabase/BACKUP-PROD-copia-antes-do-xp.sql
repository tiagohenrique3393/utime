-- UTime: CÓPIA DE SEGURANÇA das tabelas do aplicativo dentro do próprio projeto.
-- NÃO execute sem autorização explícita do owner (SIM). Rode antes da PARTE 1 do XP.
-- Só lê as tabelas atuais e grava uma cópia em "utime_copia", um lugar que o aplicativo não enxerga.
-- Resultado esperado: COPIA PRONTA. Se aparecer COPIA BLOQUEADA, nada foi criado.
--
-- Cobre: perfis, hábitos, conclusões, contratos, círculo, check-ins e todo o resto de "public".
-- NÃO cobre: contas de login (auth), arquivos de fotos (Storage) nem a perda do projeto inteiro.
-- Contém dados pessoais: apague com DROP-PROD-copia-antes-do-xp.sql depois da publicação.

begin transaction isolation level repeatable read;
set local lock_timeout = '5s';
set local statement_timeout = '110s';

do $copia$
declare
  item record;
  tamanho bigint;
  linhas bigint;
begin
  if to_regnamespace('utime_copia') is not null then
    raise exception 'COPIA BLOQUEADA, nada mudou: já existe uma cópia. Envie esta tela ao agente.';
  end if;
  select coalesce(sum(pg_catalog.pg_table_size(oid)), 0) into tamanho
  from pg_catalog.pg_class where relnamespace = 'public'::regnamespace and relkind = 'r';
  -- O plano gratuito vira somente leitura perto de 500 MB.
  if pg_catalog.pg_database_size(current_database()) + tamanho > 400 * 1024 * 1024 then
    raise exception 'COPIA BLOQUEADA, nada mudou: o banco ficaria grande demais (% + %). Envie esta tela ao agente.',
      pg_catalog.pg_size_pretty(pg_catalog.pg_database_size(current_database())), pg_catalog.pg_size_pretty(tamanho);
  end if;

  create schema utime_copia;
  revoke all on schema utime_copia from public;
  create table utime_copia._resumo (tabela text primary key, linhas bigint not null, copiada_em timestamptz not null default now());
  for item in
    select relname from pg_catalog.pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'
    order by relname
  loop
    execute format('create table utime_copia.%1$I as table public.%1$I', item.relname);
    get diagnostics linhas = row_count;
    execute format('alter table utime_copia.%I enable row level security', item.relname);
    insert into utime_copia._resumo (tabela, linhas) values (item.relname, linhas);
  end loop;
  alter table utime_copia._resumo enable row level security;
  revoke all on all tables in schema utime_copia from public, anon, authenticated, service_role;
end;
$copia$;

commit;

select 'COPIA PRONTA' as resultado, count(*) as tabelas, sum(linhas) as linhas,
       to_char(min(copiada_em) at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') as feita_em
from utime_copia._resumo;
