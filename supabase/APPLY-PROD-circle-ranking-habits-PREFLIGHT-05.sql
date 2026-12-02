-- UTime | PREFLIGHT-05 — D premium helpers (informativo)
-- Rode SOZINHO. Read-only. Timeout 5s.
-- RPCs usam gate condicional; ausência de utime_require_premium não bloqueia apply.

begin;
set local statement_timeout = '5s';
set local lock_timeout = '3s';

select
  'PREFLIGHT-05_D_premium' as check_id,
  to_regprocedure('public.utime_require_premium()') is not null as has_utime_require_premium,
  to_regprocedure('public.challenge_is_premium(uuid)') is not null as has_challenge_is_premium,
  case
    when to_regprocedure('public.utime_require_premium()') is not null then 'PASS: gate premium disponível'
    else 'WARNING: utime_require_premium ausente — UNIFIED-SAFE ainda aplica (gate condicional)'
  end as verdict;

commit;
