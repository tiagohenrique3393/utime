-- UTime: acrescenta só o fechamento do ranking às 00:00 de Brasília.
-- NÃO execute sem autorização explícita do owner (SIM).
-- O job utime-circle-close-daily, às 00:05, já existe e não é alterado.
-- Este arquivo não cria circle-close-brasilia-retry, não repete o ACTIVATE
-- e não mexe em experience-close-all, settle-challenge-contracts nem dados de usuários.
--
-- Cole o arquivo inteiro. Resultado esperado: AGENDADO, com 2 fechamentos.
-- Se o job das 00:00 já estiver igual, nada muda e o resultado continua AGENDADO.
-- Pode ser repetido: nunca cria um segundo fechamento no mesmo horário.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '30s';

do $cron$
declare
  close_jobs integer;
  midnight record;
  retry record;
  job bigint;
  command_ok boolean;
begin
  if to_regprocedure('public.circle_close_elapsed()') is null then
    raise exception 'PAROU, nada mudou: a função de fechamento do ranking não está instalada.';
  end if;
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'PAROU, nada mudou: o pg_cron não está ligado.';
  end if;

  select count(*) into close_jobs
  from cron.job
  where command ~* 'circle_close_elapsed';

  select job.jobid, job.jobname, job.schedule, job.active, job.command
    into retry
  from cron.job job
  where job.jobname = 'utime-circle-close-daily';

  if retry.jobid is null
     or retry.schedule is distinct from '5 3 * * *'
     or retry.active is not true
     or regexp_replace(lower(retry.command), '\s|;', '', 'g') is distinct from 'selectpublic.circle_close_elapsed()' then
    raise exception 'PAROU, nada mudou: o fechamento das 00:05 não está como utime-circle-close-daily, ligado, 5 3 * * *.';
  end if;

  if exists (
    select 1 from cron.job
    where jobname = 'circle-close-brasilia-retry'
  ) then
    raise exception 'PAROU, nada mudou: circle-close-brasilia-retry já existe e duplicaria as 00:05.';
  end if;

  select job.jobid, job.jobname, job.schedule, job.active, job.command
    into midnight
  from cron.job job
  where job.jobname = 'circle-close-brasilia';

  if midnight.jobid is not null then
    command_ok := regexp_replace(lower(midnight.command), '\s|;', '', 'g') = 'selectpublic.circle_close_elapsed()';
    if midnight.schedule is distinct from '0 3 * * *' or midnight.active is not true or not command_ok then
      raise exception 'PAROU, nada mudou: circle-close-brasilia já existe com outro horário, comando ou estado.';
    end if;
    if close_jobs <> 2 then
      raise exception 'PAROU, nada mudou: há % agendamentos de circle_close_elapsed, e o esperado é 2.', close_jobs;
    end if;
    return;
  end if;

  if close_jobs <> 1 then
    raise exception 'PAROU, nada mudou: há % agendamentos de circle_close_elapsed. Esperado só o das 00:05 antes desta correção.', close_jobs;
  end if;

  if exists (
    select 1 from cron.job
    where schedule = '0 3 * * *'
      and command ~* 'circle_close_elapsed'
  ) then
    raise exception 'PAROU, nada mudou: já existe outro fechamento do ranking às 00:00.';
  end if;

  job := cron.schedule(
    'circle-close-brasilia',
    '0 3 * * *',
    'select public.circle_close_elapsed()'
  );
  perform cron.alter_job(job, active := true);
end;
$cron$;

commit;

select case
         when count(*) filter (where jobname = 'circle-close-brasilia' and schedule = '0 3 * * *' and active) = 1
          and count(*) filter (where jobname = 'utime-circle-close-daily' and schedule = '5 3 * * *' and active) = 1
          and count(*) = 2
         then 'AGENDADO'
         else 'CONFERIR: envie esta tela ao agente'
       end as resultado,
       count(*) as fechamentos,
       string_agg(jobname || ' ' || schedule || case when active then ' ligado' else ' pausado' end, ' | ' order by schedule, jobname) as jobs
from cron.job
where command ~* 'circle_close_elapsed';
