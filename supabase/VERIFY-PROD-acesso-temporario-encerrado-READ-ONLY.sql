-- UTime: confirma que o acesso temporário de leitura foi encerrado (SOMENTE LEITURA).
-- Rode depois de DROP-PROD-acesso-temporario-de-leitura.sql, numa consulta nova. A primeira linha deve dizer ENCERRADO.

with checks(ordem, item, achados) as (
  values
    (1, 'papel utime_leitura', (select count(*) from pg_catalog.pg_roles where rolname = 'utime_leitura')),
    (2, 'sessões abertas do papel ou de papel já apagado', (
      select count(*) from pg_catalog.pg_stat_activity s
      where s.usename = 'utime_leitura'
         or (s.usesysid is not null and not exists (select 1 from pg_catalog.pg_roles r where r.oid = s.usesysid)))),
    (3, 'esquema temporário utime_saida', (select count(*) from pg_catalog.pg_namespace where nspname = 'utime_saida')),
    (4, 'agendamentos criados pelo papel', case when to_regclass('cron.job') is null then 0 else
      (xpath('/row/n/text()', query_to_xml('select count(*) as n from cron.job where username = ''utime_leitura''', true, true, '')))[1]::text::bigint end),
    (5, 'permissões que sobraram', (
      select count(*) from (
        select unnest(c.relacl)::text as entrada from pg_catalog.pg_class c
        union all select unnest(n.nspacl)::text from pg_catalog.pg_namespace n
      ) permissoes
      where entrada like 'utime\_leitura=%' or entrada ~ '^"?\d+"?=')),
    (6, 'função utime_copia_externa', (select count(*) from pg_catalog.pg_proc where proname = 'utime_copia_externa')),
    (7, 'cópias ainda em andamento', (
      select count(*) from pg_catalog.pg_stat_activity
      where state = 'active' and pid <> pg_backend_pid() and query like '%utime\_copia\_externa%'))
)
select 0 as ordem, 'RESULTADO GERAL' as item, sum(achados) as achados,
       case when sum(achados) = 0 then 'ENCERRADO'
            when sum(achados) filter (where ordem <> 7) = 0 then 'ESPERE 1 MINUTO e rode de novo'
            when sum(achados) filter (where ordem in (4, 5, 6)) = 0 then 'LEITURA CORTADA: rode o DROP de novo em alguns minutos'
            else 'AINDA ABERTO: envie esta tela ao agente' end as resultado
from checks
union all
select ordem, item, achados, case when achados = 0 then 'OK' else 'SOBROU' end from checks
order by ordem;
