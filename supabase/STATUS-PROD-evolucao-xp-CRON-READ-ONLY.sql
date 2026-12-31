-- UTime: situação do fechamento automático de XP (SOMENTE LEITURA). Não mostra dados de pessoas.
-- Rode depois do APPLY do agendamento. A linha "contas com dia pendente" volta a 0 logo após 00:15 de Brasília.

with today as (
  select public.challenge_sao_paulo_date(now()) as day
),
linhas as (
  select 1 as ordem, 'sistema de XP' as item,
    case when paused then 'PAUSADO' when activated_on is null then 'DESLIGADO'
         when activated_on > today.day then 'AGUARDANDO ' || to_char(activated_on, 'DD/MM/YYYY')
         else 'ATIVO desde ' || to_char(activated_on, 'DD/MM/YYYY') end as situacao
  from public.experience_settings, today
  union all
  select 2, 'agendamento ' || wanted.name,
    coalesce((
      select (case when job.active then 'ligado' else 'PAUSADO' end) || ', ' || job.schedule || ' GMT'
      from cron.job job where job.jobname = wanted.name limit 1
    ), 'NÃO EXISTE')
  from (values ('experience-close-all'), ('settle-challenge-contracts'), ('circle-close-brasilia')) wanted(name)
  union all
  select 3, 'falhas do agendador em 7 dias',
    (select count(*)::text || coalesce(', última: ' || left(max(run.return_message), 200), '')
     from cron.job_run_details run join cron.job job on job.jobid = run.jobid
     where job.jobname = 'experience-close-all' and run.status = 'failed' and run.start_time > now() - interval '7 days')
  union all
  select 4, 'última execução com o XP ativo',
    coalesce((
      select to_char(run.started_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || ' de Brasília: '
        || run.processed || ' contas, ' || run.failed || ' erros, '
        || round(extract(epoch from run.finished_at - run.started_at)::numeric, 1) || ' s'
        || case when run.finished_all then '' else ', continua na próxima' end
      from public.experience_runs run order by run.id desc limit 1
    ), 'nenhuma ainda')
  union all
  select 5, 'erros por conta em 7 dias',
    (select coalesce(sum(run.failed), 0)::text || coalesce(', exemplo: ' || max(run.error), '')
     from public.experience_runs run where run.started_at > now() - interval '7 days')
  union all
  select 6, 'contas com dia pendente',
    (select count(*)::text
     from public.user_experience account, today
     where account.last_closed_on < today.day - 1)
)
select item, situacao from linhas order by ordem, item;
