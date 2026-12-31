-- UTime: apaga SÓ a cópia de segurança em "utime_copia". As tabelas do aplicativo não são tocadas.
-- NÃO execute sem autorização explícita do owner (SIM). Rode quando a publicação estiver estável.
-- O editor do Supabase avisa que o comando é destrutivo: ele se refere à cópia.

begin;
set local lock_timeout = '8s';
drop schema if exists utime_copia cascade;
commit;

select case when to_regnamespace('utime_copia') is null then 'COPIA APAGADA' else 'CONFERIR' end as resultado;
