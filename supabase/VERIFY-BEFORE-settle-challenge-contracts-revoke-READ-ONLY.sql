-- UTime | VERIFY BEFORE READ-ONLY — Pacote D (settle_challenge_contracts)
-- Colar NO SQL Editor ANTES de autorizar APPLY de
--   PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql
-- NÃO altera dados / funções. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
--
-- Estado esperado HOJE (prod pré-APPLY D):
--   * função presente; authenticated TEM EXECUTE → D02 = WARN (motivo do fix)
--   * challenge_state / sign / checkin ainda chamam settle internamente
--   * cron (se visível) ainda referencia settle_challenge_contracts
-- Se D02 já PASS → NÃO re-APPLY D.

with
settle as (
  select
    to_regprocedure('public.settle_challenge_contracts(timestamptz)') is not null as present,
    case
      when to_regprocedure('public.settle_challenge_contracts(timestamptz)') is null then false
      else has_function_privilege('authenticated', 'public.settle_challenge_contracts(timestamptz)', 'EXECUTE')
    end as auth_exec,
    case
      when to_regprocedure('public.settle_challenge_contracts(timestamptz)') is null then false
      else has_function_privilege('anon', 'public.settle_challenge_contracts(timestamptz)', 'EXECUTE')
    end as anon_exec
),
state_def as (
  select
    case
      when to_regprocedure('public.challenge_state()') is null then null
      else pg_get_functiondef('public.challenge_state()'::regprocedure)
    end as def
),
sign_def as (
  select (
    select pg_get_functiondef(p.oid)
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'challenge_sign'
    order by p.oid
    limit 1
  ) as def
),
checkin_def as (
  select
    case
      when to_regprocedure('public.challenge_checkin(uuid,text)') is null then null
      else pg_get_functiondef('public.challenge_checkin(uuid,text)'::regprocedure)
    end as def
),
cron_meta as (
  select
    exists (select 1 from pg_namespace where nspname = 'cron') as has_schema,
    to_regclass('cron.job') is not null as has_job
)
select * from (
  select
    'D00_present'::text as row_id,
    format('present=%s', (select present from settle))::text as detail,
    case when (select present from settle) then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'D01_anon_no_exec',
    format('anon_exec=%s', (select anon_exec from settle)),
    case when not (select anon_exec from settle) then 'PASS' else 'WARN' end
  union all
  select
    'D02_auth_exec_pre_apply',
    format('auth_exec=%s', (select auth_exec from settle)),
    case when not (select auth_exec from settle) then 'PASS' else 'WARN' end
  union all
  select
    'D03_state_calls_settle',
    format(
      'state_calls=%s',
      coalesce((select def from state_def) ilike '%settle_challenge_contracts%', false)
    ),
    case
      when (select def from state_def) is null then 'FAIL'
      when coalesce((select def from state_def) ilike '%settle_challenge_contracts%', false) then 'PASS'
      else 'WARN'
    end
  union all
  select
    'D04_sign_or_checkin_settle',
    format(
      'sign_calls=%s checkin_calls=%s',
      coalesce((select def from sign_def) ilike '%settle_challenge_contracts%', false),
      coalesce((select def from checkin_def) ilike '%settle_challenge_contracts%', false)
    ),
    case
      when coalesce((select def from sign_def) ilike '%settle_challenge_contracts%', false)
        or coalesce((select def from checkin_def) ilike '%settle_challenge_contracts%', false)
        then 'PASS'
      when (select def from sign_def) is null and (select def from checkin_def) is null then 'INFO'
      else 'WARN'
    end
  union all
  select
    'D05_cron_schema',
    format(
      'cron_schema=%s cron_job_rel=%s note=confirm_job_settle-challenge-contracts_in_Dashboard',
      (select has_schema from cron_meta),
      (select has_job from cron_meta)
    ),
    case
      when (select has_schema from cron_meta) and (select has_job from cron_meta) then 'PASS'
      else 'INFO'
    end
) q
order by row_id;
