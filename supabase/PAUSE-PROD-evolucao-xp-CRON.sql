-- UTime: PAUSA só do fechamento automático de XP. Nada é apagado.
-- NÃO execute sem autorização explícita do owner (SIM).
-- O aplicativo continua funcionando e cada pessoa ainda recebe o próprio XP ao abrir o UTime.
-- Para voltar, rode APPLY-PROD-evolucao-xp-CRON.sql: os dias pendentes entram na primeira execução.
-- Para esconder todo o XP, use ROLLBACK-PROD-evolucao-xp.sql.

select cron.alter_job(jobid, active := false)
from cron.job
where jobname = 'experience-close-all';

select 'PAUSADO' as resultado, jobname, active as ligado
from cron.job
where jobname = 'experience-close-all';
