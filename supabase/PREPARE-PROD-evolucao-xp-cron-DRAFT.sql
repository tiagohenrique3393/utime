-- UTime: RASCUNHO do agendamento do fechamento de XP. NÃO EXECUTADO.
-- Só execute depois da ativação autorizada, removendo o bloco de comentário.
--
-- Minuto 15 de cada hora. Vem depois dos processos que já existem:
--   settle-challenge-contracts  minuto 5 de cada hora (contratos);
--   circle_close_elapsed        00:00 e 00:05 de Brasília (semana do ranking).
-- 00:15 de Brasília fecha o dia de todos. As outras horas só completam o que
-- ficou pendente e terminam sem trabalho quando não há nada.
-- O aplicativo também fecha a própria conta ao abrir, então uma falha do
-- agendamento atrasa o crédito, mas não o perde nem o duplica.

/*
do $cron$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'pg_cron não está instalado.';
  end if;
  if not exists (select 1 from cron.job where jobname = 'experience-close-all') then
    perform cron.schedule('experience-close-all', '15 * * * *', 'select public.experience_close_all()');
  end if;
end;
$cron$;
*/

-- Para desligar:
-- select cron.unschedule(jobid) from cron.job where jobname = 'experience-close-all';
