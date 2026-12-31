-- UTime: agendamento do fechamento automático de XP.
-- NÃO execute sem autorização explícita do owner (SIM). Rode depois do ACTIVATE.
-- Cole o arquivo inteiro. Resultado esperado: AGENDADO. Pode ser repetido: nunca cria um segundo agendamento.
--
-- Um único agendamento, no minuto 15 de cada hora:
--   00:00 e 00:05 de Brasília  circle_close_elapsed fecha a semana do ranking (já existe);
--   minuto 5 de cada hora      settle_challenge_contracts conclui contratos (já existe);
--   minuto 15 de cada hora     experience_run lê esses resultados e credita o XP.
-- O pg_cron usa o horário GMT. Como roda em toda hora cheia e quinze, a execução de
-- 00:15 de Brasília sempre acontece, e a data vem de America/Sao_Paulo dentro da função.
--
-- Hora perdida, banco parado ou erro: a execução seguinte fecha todos os dias pendentes,
-- na ordem, e cada crédito tem chave única. Antes da data de ativação ele não faz nada.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '30s';

do $cron$
declare
  other text;
  job bigint;
begin
  if to_regprocedure('public.experience_run(timestamptz)') is null
     or to_regprocedure('public.evolution_state()') is null then
    raise exception 'PAROU, nada mudou: o pacote de XP não está instalado por completo.';
  end if;
  if not exists (select 1 from public.experience_settings where activated_on is not null) then
    raise exception 'PAROU, nada mudou: registre antes a data de ativação (ACTIVATE).';
  end if;
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'PAROU, nada mudou: ligue o pg_cron em Integrations > Cron e rode este arquivo de novo.';
  end if;

  select string_agg(jobname, ', ') into other
  from cron.job
  where command ~* '\mexperience_' and jobname is distinct from 'experience-close-all';
  if other is not null then
    raise exception 'PAROU, nada mudou: já existe outro agendamento de XP (%).', other;
  end if;

  -- Com o mesmo nome, cron.schedule atualiza em vez de criar outro.
  job := cron.schedule('experience-close-all', '15 * * * *', 'select public.experience_run()');
  perform cron.alter_job(job, active := true);
end;
$cron$;

commit;

select case when count(*) = 1 then 'AGENDADO' else 'CONFERIR: envie esta tela ao agente' end as resultado,
       min(schedule) as quando, bool_and(active) as ligado
from cron.job
where command ~* '\mexperience_';
