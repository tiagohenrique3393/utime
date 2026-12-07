-- VERIFY read-only: Desafios duração 28 (+ legado 30)
-- Esperado: contracts constraint inclui 28 e 30; drafts só 7/14/21/28; função aceita 28 e não 30.

select conname, pg_get_constraintdef(oid) as def
from pg_constraint
where conrelid = 'public.challenge_contracts'::regclass
  and conname = 'challenge_contracts_duration';

select conname, pg_get_constraintdef(oid) as def
from pg_constraint
where conrelid = 'public.challenge_drafts'::regclass
  and conname = 'challenge_drafts_duration';

select
  pg_get_functiondef('public.challenge_build_obligations(date,integer,jsonb)'::regprocedure)
    like '%duration_days not in (7, 14, 21, 28)%' as rejects_outside_new,
  pg_get_functiondef('public.challenge_build_obligations(date,integer,jsonb)'::regprocedure)
    like '%7, 14, 21 ou 28 dias%' as message_28,
  pg_get_functiondef('public.challenge_build_obligations(date,integer,jsonb)'::regprocedure)
    like '%ou 30 dias%' as message_still_30;

select
  count(*) filter (where duration_days = 30) as contracts_30,
  count(*) filter (where duration_days = 28) as contracts_28,
  count(*) filter (where duration_days not in (7, 14, 21, 28, 30)) as contracts_invalid
from public.challenge_contracts;

select
  count(*) filter (where duration_days = 30) as drafts_still_30,
  count(*) filter (where duration_days = 28) as drafts_28
from public.challenge_drafts;

select id, applied_at
from public.utime_schema_migrations
where id = 'desafios-duracao-28-2026-12-07';
