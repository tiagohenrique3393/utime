-- UTime: ENCERRA o acesso temporário criado por BACKUP-PROD-acesso-temporario-de-leitura.sql.
-- NÃO execute sem autorização explícita do owner (SIM). Rode logo depois da cópia, ou para desistir. Pode ser repetido.
-- O editor avisa que o comando é destrutivo: ele só apaga a função public.utime_copia_externa e, se existirem,
-- o papel utime_leitura e o esquema utime_saida da versão antiga. Nenhuma tabela ou linha do aplicativo é tocada.
--
-- Resultados possíveis:
--   ACESSO ENCERRADO  o código não abre mais nada. Uma cópia já em andamento termina em até 60 segundos.
--   LEITURA CORTADA   só na versão antiga: o papel já não lê nada, mas ainda há uma conexão. Rode de novo em alguns minutos.

begin;
set local lock_timeout = '8s';
drop function if exists public.utime_copia_externa(text);
do $corta$
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') then
    -- O nome escrito, e não current_user: com current_user, o Postgres 17.6 do Supabase cai.
    grant utime_leitura to postgres with inherit true, set false;
    drop owned by utime_leitura;
  end if;
end;
$corta$;
notify pgrst, 'reload schema';
commit;

-- Versão antiga: derrubar a conexão à força faria o pooler insistir com a senha recusada e ser bloqueado.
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
