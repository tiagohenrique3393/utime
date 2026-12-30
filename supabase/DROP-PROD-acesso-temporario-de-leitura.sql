-- UTime: ENCERRA o acesso temporário criado por BACKUP-PROD-acesso-temporario-de-leitura.sql.
-- NÃO execute sem autorização explícita do owner (SIM). Rode logo depois da cópia. Pode ser repetido.
-- O editor avisa que o comando é destrutivo: ele só apaga o papel utime_leitura e o esquema utime_saida.
-- Nenhuma tabela do aplicativo é tocada. Resultado esperado: ACESSO ENCERRADO.
--
-- A validade de 24 horas só impede entradas novas. Uma sessão aberta continuaria, e o pooler do
-- Supabase guarda sessões depois que o cliente sai. Por isso elas são encerradas aqui.

begin;
set local lock_timeout = '8s';
do $tranca$
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') then
    alter role utime_leitura nologin password null;
  end if;
end;
$tranca$;
commit;

-- Só depois de a tranca valer, para nenhuma sessão nova entrar no lugar da encerrada.
select count(pg_catalog.pg_terminate_backend(pid, 5000)) as sessoes_encerradas
from pg_catalog.pg_stat_activity
where usename = 'utime_leitura';

begin;
set local lock_timeout = '8s';
do $encerra$
begin
  drop schema if exists utime_saida cascade;
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') then
    grant utime_leitura to current_user with inherit true, set false;
    drop owned by utime_leitura;
    drop role utime_leitura;
  end if;
end;
$encerra$;
commit;

select case when not exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura')
             and not exists (select 1 from pg_catalog.pg_stat_activity where usename = 'utime_leitura')
             and to_regnamespace('utime_saida') is null
            then 'ACESSO ENCERRADO' else 'CONFERIR: envie esta tela ao agente' end as resultado;
