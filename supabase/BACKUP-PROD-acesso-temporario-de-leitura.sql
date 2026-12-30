-- UTime: cria um acesso TEMPORÁRIO, só de leitura, para o agente fazer uma cópia fora do projeto.
-- OPCIONAL. NÃO execute sem autorização explícita do owner (SIM).
-- RISCO: durante 24 horas, quem tiver a senha lê TODOS os dados, inclusive e-mails e senhas cifradas.
-- Não permite gravar, apagar nem mudar a estrutura. A senha aparece uma única vez, no resultado:
-- copie direto para Cursor Dashboard > Cloud Agents > Secrets. Nunca para o chat.
-- Depois da cópia, rode só esta linha para encerrar:
--   drop role utime_leitura;

begin;
create temporary table utime_acesso (senha text) on commit preserve rows;
do $acesso$
declare
  senha text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'utime_leitura') then
    raise exception 'PAROU, nada mudou: o acesso temporário já existe. Encerre o anterior antes.';
  end if;
  execute format('create role utime_leitura login bypassrls connection limit 3 password %L valid until %L', senha, now() + interval '24 hours');
  grant pg_read_all_data to utime_leitura;
  alter role utime_leitura set default_transaction_read_only = on;
  insert into utime_acesso values (senha);
end;
$acesso$;
commit;

select 'ACESSO CRIADO' as resultado, 'utime_leitura' as usuario, senha, 'expira em 24 horas' as validade from utime_acesso;
