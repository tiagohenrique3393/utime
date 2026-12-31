-- UTime: ROLLBACK — evolução pessoal, SEM perda de dados.
-- NÃO execute sem autorização explícita do owner (SIM).
--
-- Pausa o processamento, tira o agendamento e remove só as funções que o
-- aplicativo chama. O aplicativo passa a esconder a área de XP e todo o resto
-- continua igual. Saldo, níveis, selos e extrato permanecem guardados.
-- Para voltar, execute de novo APPLY-PROD-evolucao-xp.sql e o agendamento.
-- Os dias passados durante a pausa são processados na volta.
-- Este arquivo não apaga tabelas de propósito.
-- As permissões sem uso que o APPLY retirou de public.profiles (TRUNCATE, REFERENCES, TRIGGER,
-- MAINTAIN) não voltam: nada no aplicativo depende delas e devolvê-las só reabriria o excesso.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '120s';

update public.experience_settings set paused = true, updated_at = now();

do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $job$select cron.unschedule(jobid) from cron.job where jobname = 'experience-close-all'$job$;
  end if;
end;
$cron$;

drop function if exists public.evolution_state();
drop function if exists public.evolution_history(bigint, integer);
drop function if exists public.evolution_period(date, date);
drop function if exists public.evolution_seals();
drop function if exists public.evolution_mark_seen(bigint[]);
drop function if exists public.evolution_public_levels(uuid[]);
drop function if exists public.evolution_weekly_bonus(date);

delete from public.utime_schema_migrations where id = 'evolucao-xp-1';

notify pgrst, 'reload schema';

commit;
