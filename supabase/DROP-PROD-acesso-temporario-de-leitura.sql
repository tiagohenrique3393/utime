-- UTime: ENCERRA o acesso temporário criado por BACKUP-PROD-acesso-temporario-de-leitura.sql.
-- NÃO execute sem autorização explícita do owner (SIM). Rode logo depois da cópia. Pode ser repetido.
-- O editor avisa que o comando é destrutivo: ele só apaga o papel utime_leitura e o esquema utime_saida.
-- Nenhuma tabela do aplicativo é tocada.
--
-- Resultados possíveis:
--   ACESSO ENCERRADO  acabou.
--   LEITURA CORTADA   o papel já não lê nada, mas o pooler ainda guarda uma conexão dele. Rode de novo em alguns minutos.
--
-- Não derrube essa conexão à força nem troque a senha do papel: o pooler tentaria reconectar com a
-- credencial recusada, e o Supabase bloquearia o pooler inteiro por 30 minutos ou mais.

begin;
set local lock_timeout = '8s';
do $corta$
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') then
    grant utime_leitura to current_user with inherit true, set false;
    drop owned by utime_leitura;
  end if;
end;
$corta$;
commit;

begin;
set local lock_timeout = '8s';
do $apaga$
begin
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
