-- UTime | VERIFY — circle_close_elapsed close_limit-aware (pós FIX)
-- =====================================================================
-- Read-only. Rode SOZINHO no SQL Editor após APPLY-PROD-circle-close-limit-FIX.sql.
-- Sem count(*) em tabelas de negócio; só catálogo (pg_proc / pg_get_functiondef).
-- Timeout 8s / lock 3s — falha alto em vez de hanguear.
--
-- PASS esperado (1 linha):
--   has_close=true
--   close_limit_aware=true
--   body_reads_close_limit=true
--   body_has_batch_counter=true
--   body_early_return_on_limit=true
--   grants_ok=true
--   verdict='PASS'
--
-- Depois: re-rodar PREFLIGHT-01 (deve PASS). NÃO aplicar UNIFIED-SAFE até lá.

begin;
set local statement_timeout = '8s';
set local lock_timeout = '3s';

with
fn as (
  select
    to_regprocedure('public.circle_close_elapsed()') as reg,
    (
      select p.oid
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = 'circle_close_elapsed'
        and pg_get_function_identity_arguments(p.oid) = ''
      limit 1
    ) as oid
),
def as (
  select
    case
      when (select reg from fn) is null then null
      else pg_get_functiondef((select reg from fn))
    end as body
),
acl as (
  -- proacl NULL = privilégio default (EXECUTE para PUBLIC) → tratar como público.
  select
    case
      when p.proacl is null then true
      else coalesce((
        select bool_or(acl.grantee = 0)
        from aclexplode(p.proacl) as acl(grantor, grantee, privilege_type, is_grantable)
        where acl.privilege_type = 'EXECUTE'
      ), false)
    end as exec_to_public,
    case
      when p.proacl is null then false
      else coalesce((
        select bool_or(r.rolname = 'anon')
        from aclexplode(p.proacl) as acl(grantor, grantee, privilege_type, is_grantable)
        join pg_roles r on r.oid = acl.grantee
        where acl.privilege_type = 'EXECUTE'
      ), false)
    end as exec_to_anon,
    case
      when p.proacl is null then false
      else coalesce((
        select bool_or(r.rolname = 'authenticated')
        from aclexplode(p.proacl) as acl(grantor, grantee, privilege_type, is_grantable)
        join pg_roles r on r.oid = acl.grantee
        where acl.privilege_type = 'EXECUTE'
      ), false)
    end as exec_to_authenticated
  from pg_proc p
  where p.oid = (select oid from fn)
)
select
  'VERIFY_close_limit_FIX' as check_id,
  (select reg from fn) is not null as has_close,
  case
    when (select reg from fn) is null then false
    else (select body from def) ilike '%utime.close_limit%'
  end as close_limit_aware,
  case
    when (select body from def) is null then false
    else (select body from def) ilike '%current_setting%utime.close_limit%'
      or (select body from def) ilike '%current_setting(''utime.close_limit''%'
  end as body_reads_close_limit,
  case
    when (select body from def) is null then false
    else (select body from def) ilike '%closed_count%'
      and (select body from def) ilike '%limit_periods%'
  end as body_has_batch_counter,
  case
    when (select body from def) is null then false
    else (select body from def) ilike '%closed_count >= limit_periods%'
      and (select body from def) ilike '%return%'
  end as body_early_return_on_limit,
  case
    when (select oid from fn) is null then false
    else not coalesce((select exec_to_public from acl), false)
      and not coalesce((select exec_to_anon from acl), false)
      and coalesce((select exec_to_authenticated from acl), false)
  end as grants_ok,
  case
    when (select reg from fn) is null
      then 'FAIL: circle_close_elapsed ausente — aplique FIX'
    when (select body from def) not ilike '%utime.close_limit%'
      then 'FAIL: close_elapsed sem close_limit — reaplicar FIX'
    when (select body from def) not ilike '%closed_count%'
      or (select body from def) not ilike '%limit_periods%'
      then 'FAIL: batch counter ausente — corpo não é friends-fix'
    when (select body from def) not ilike '%closed_count >= limit_periods%'
      then 'FAIL: early return de batch ausente'
    when coalesce((select exec_to_public from acl), false)
      or coalesce((select exec_to_anon from acl), false)
      then 'FAIL: EXECUTE ainda em public/anon'
    when not coalesce((select exec_to_authenticated from acl), false)
      then 'FAIL: authenticated sem EXECUTE'
    else 'PASS'
  end as verdict;

commit;
