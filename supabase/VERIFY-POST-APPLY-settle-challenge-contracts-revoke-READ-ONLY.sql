-- UTime | VERIFY POST-APPLY READ-ONLY — settle_challenge_contracts least-privilege
-- Rodar SOMENTE após APPLY autorizado de PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql
-- NÃO altera dados / funções. Sem mutação (grant/revoke/drop/alter/delete).
-- Esperado: authenticated SEM execute; função presente; challenge_state ainda
-- chama settle; challenge_sign/checkin ainda existem.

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
)
select * from (
  select
    'T01_present'::text as row_id,
    format('present=%s', (select present from settle))::text as detail,
    case when (select present from settle) then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'T02_no_client_execute',
    format('auth_exec=%s anon_exec=%s', (select auth_exec from settle), (select anon_exec from settle)),
    case
      when not (select auth_exec from settle) and not (select anon_exec from settle)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'T03_state_still_settles',
    format(
      'state_calls_settle=%s',
      coalesce((select def from state_def) ilike '%settle_challenge_contracts%', false)
    ),
    case
      when (select def from state_def) is null then 'FAIL'
      when coalesce((select def from state_def) ilike '%settle_challenge_contracts%', false) then 'PASS'
      else 'WARN'
    end
) q
order by row_id;
