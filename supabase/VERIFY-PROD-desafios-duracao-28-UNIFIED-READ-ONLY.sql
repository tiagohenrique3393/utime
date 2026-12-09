-- UTime | VERIFY READ-ONLY UNIFICADO — desafios duração 28 (+ legado 30)
-- NÃO altera dados. Sem DDL/DML de escrita.
-- Uma query → row_id | detail | verdict (paste único para M2).
-- Esperado pós-APPLY: D01–D05 PASS; migration row presente.
-- Se D01/D02 FAIL → APPLY `APPLY-PROD-desafios-duracao-28.sql` só com autorização.

with
contracts_ck as (
  select pg_get_constraintdef(oid) as def
  from pg_constraint
  where conrelid = 'public.challenge_contracts'::regclass
    and conname = 'challenge_contracts_duration'
  limit 1
),
drafts_ck as (
  select pg_get_constraintdef(oid) as def
  from pg_constraint
  where conrelid = 'public.challenge_drafts'::regclass
    and conname = 'challenge_drafts_duration'
  limit 1
),
fn_bits as (
  select
    case
      when to_regprocedure('public.challenge_build_obligations(date,integer,jsonb)') is null
        then null
      else pg_get_functiondef('public.challenge_build_obligations(date,integer,jsonb)'::regprocedure)
    end as def
),
contract_counts as (
  select
    count(*) filter (where duration_days = 30)::int as n30,
    count(*) filter (where duration_days = 28)::int as n28,
    count(*) filter (where duration_days not in (7, 14, 21, 28, 30))::int as n_invalid
  from public.challenge_contracts
),
draft_counts as (
  select
    count(*) filter (where duration_days = 30)::int as n30,
    count(*) filter (where duration_days = 28)::int as n28
  from public.challenge_drafts
),
migration as (
  select id, applied_at
  from public.utime_schema_migrations
  where id = 'desafios-duracao-28-2026-12-07'
  limit 1
)
select * from (
  select
    'D01_contracts_constraint'::text as row_id,
    coalesce((select def from contracts_ck), '(ausente)')::text as detail,
    case
      when (select def from contracts_ck) is null then 'FAIL'
      when (select def from contracts_ck) like '%28%'
       and (select def from contracts_ck) like '%30%'
        then 'PASS'
      else 'FAIL'
    end::text as verdict
  union all
  select
    'D02_drafts_constraint',
    coalesce((select def from drafts_ck), '(ausente)'),
    case
      when (select def from drafts_ck) is null then 'FAIL'
      when (select def from drafts_ck) like '%28%'
       and (select def from drafts_ck) not like '%30%'
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'D03_build_obligations_fn',
    format(
      'present=%s rejects_outside_new=%s message_28=%s message_still_30=%s',
      ((select def from fn_bits) is not null),
      coalesce((select def from fn_bits) like '%duration_days not in (7, 14, 21, 28)%', false),
      coalesce((select def from fn_bits) like '%7, 14, 21 ou 28 dias%', false),
      coalesce((select def from fn_bits) like '%ou 30 dias%', false)
    ),
    case
      when (select def from fn_bits) is null then 'FAIL'
      when (select def from fn_bits) like '%duration_days not in (7, 14, 21, 28)%'
       and (select def from fn_bits) like '%7, 14, 21 ou 28 dias%'
       and (select def from fn_bits) not like '%ou 30 dias%'
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'D04_contract_counts',
    format(
      'contracts_30=%s contracts_28=%s contracts_invalid=%s (legado 30 OK se >0)',
      (select n30 from contract_counts),
      (select n28 from contract_counts),
      (select n_invalid from contract_counts)
    ),
    case when (select n_invalid from contract_counts) = 0 then 'PASS' else 'FAIL' end
  union all
  select
    'D05_draft_counts',
    format(
      'drafts_still_30=%s drafts_28=%s (esperado drafts_still_30=0 pós-APPLY)',
      (select n30 from draft_counts),
      (select n28 from draft_counts)
    ),
    case when (select n30 from draft_counts) = 0 then 'PASS' else 'FAIL' end
  union all
  select
    'D06_migration_marker',
    format(
      'id=%s applied_at=%s',
      coalesce((select id from migration), '(ausente)'),
      coalesce((select applied_at::text from migration), 'n/a')
    ),
    case when (select id from migration) is not null then 'PASS' else 'FAIL' end
) q
order by row_id;
