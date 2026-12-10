-- UTime | VERIFY READ-ONLY — M3 segurança complementar
-- NÃO altera dados / policies / funções. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
-- Uma query → row_id | detail | verdict
-- Complementa V01–V07 avatars e o Advisor Dashboard (export owner obrigatório).
-- NÃO declara M3 fechado sozinho.

with
definer_fn as (
  select
    p.proname,
    pg_get_userbyid(p.proowner) as owner_name,
    p.prosecdef as security_definer,
    coalesce(p.proconfig::text, '') as config,
    has_function_privilege('anon', p.oid, 'EXECUTE') as anon_exec,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef is true
),
definer_stats as (
  select
    count(*)::int as n_definer,
    count(*) filter (where config not ilike '%search_path%')::int as n_missing_search_path,
    count(*) filter (where anon_exec)::int as n_anon_exec,
    count(*) filter (
      where proname = 'circle_close_elapsed' and auth_exec
    )::int as close_elapsed_auth_exec,
    count(*) filter (
      where proname = 'circle_are_friends_as_of' and auth_exec
    )::int as friends_as_of_auth_exec,
    count(*) filter (
      where proname = 'settle_challenge_contracts' and auth_exec
    )::int as settle_auth_exec,
    count(*) filter (
      where proname = 'utime_ranking' and auth_exec
    )::int as ranking_auth_exec,
    count(*) filter (
      where proname = 'delete_own_account' and auth_exec and not anon_exec
    )::int as delete_own_ok,
    count(*) filter (
      where proname = 'utime_my_plan' and auth_exec and not anon_exec
    )::int as my_plan_ok,
    count(*) filter (
      where proname = 'circle_avatars' and security_definer and auth_exec and not anon_exec
    )::int as circle_avatars_ok
  from definer_fn
),
close_def as (
  select
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then null
      else pg_get_functiondef('public.circle_close_elapsed()'::regprocedure)
    end as def
),
protect_plan as (
  select to_regprocedure('public.protect_profile_plan()') is not null as ok
),
protect_avatar as (
  select to_regprocedure('public.protect_avatar_path()') is not null as ok
),
lifetime_fns as (
  select
    to_regprocedure('public.utime_lifetime_emails()') is not null as emails,
    to_regprocedure('public.utime_user_has_lifetime(uuid)') is not null as has_lt,
    to_regprocedure('public.utime_ensure_lifetime_plan(uuid)') is not null as ensure
),
avatar_policies as (
  select
    count(*) filter (where policyname = 'avatars_public_read')::int as public_read,
    count(*) filter (where policyname = 'avatars_select_own')::int as select_own,
    count(*) filter (where policyname = 'avatars_insert_own')::int as insert_own,
    count(*) filter (where policyname = 'avatars_update_own')::int as update_own,
    count(*) filter (where policyname = 'avatars_delete_own')::int as delete_own,
    max(case when policyname = 'avatars_public_read' then coalesce(qual::text, '') end) as public_read_qual,
    max(case when policyname = 'avatars_public_read' then coalesce(roles::text, '') end) as public_read_roles,
    max(case when policyname = 'avatars_select_own' then coalesce(qual::text, '') end) as select_own_qual,
    count(*) filter (
      where cmd = 'SELECT'
        and (
          coalesce(qual::text, '') ~* 'bucket_id\s*=\s*''avatars'''
          or coalesce(qual::text, '') ilike '%avatars%'
        )
        and coalesce(qual::text, '') !~* 'foldername|auth\.uid'
    )::int as broad_select
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and (
      policyname ilike '%avatar%'
      or coalesce(qual::text, '') ilike '%avatars%'
      or coalesce(with_check::text, '') ilike '%avatars%'
    )
),
rls_no_policy as (
  select count(*)::int as n
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relrowsecurity is true
    and not exists (
      select 1 from pg_policies p
      where p.schemaname = n.nspname and p.tablename = c.relname
    )
),
premium_gate_sample as (
  select
    case
      when to_regprocedure('public.circle_board(text,date,text)') is null then null
      else pg_get_functiondef('public.circle_board(text,date,text)'::regprocedure)
    end as board_def,
    case
      when to_regprocedure('public.utime_ranking()') is null then null
      else pg_get_functiondef('public.utime_ranking()'::regprocedure)
    end as ranking_def
)
select * from (
  select
    'S01_definer_inventory'::text as row_id,
    format(
      'n_definer=%s missing_search_path_cfg=%s anon_exec=%s',
      (select n_definer from definer_stats),
      (select n_missing_search_path from definer_stats),
      (select n_anon_exec from definer_stats)
    )::text as detail,
    case
      when (select n_definer from definer_stats) >= 1
       and (select n_anon_exec from definer_stats) = 0
        then 'PASS'
      when (select n_anon_exec from definer_stats) > 0 then 'FAIL'
      else 'INFO'
    end::text as verdict
  union all
  select
    'S02_circle_close_elapsed_auth',
    format(
      'auth_exec=%s has_close_limit_guc=%s has_auth_uid_check=%s has_premium_gate=%s',
      (select close_elapsed_auth_exec from definer_stats),
      coalesce((select def from close_def) ilike '%utime.close_limit%', false),
      coalesce((select def from close_def) ilike '%auth.uid()%', false),
      coalesce((select def from close_def) ilike '%challenge_is_premium%', false)
    ),
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then 'FAIL'
      -- Pós-hardening ideal: cliente sem EXECUTE.
      when (select close_elapsed_auth_exec from definer_stats) = 0 then 'PASS'
      -- Pré-hardening / parcial: EXECUTE autenticado sem gate de sessão = residual.
      when (select close_elapsed_auth_exec from definer_stats) >= 1
       and coalesce((select def from close_def) not ilike '%auth.uid()%', true)
        then 'WARN'
      -- EXECUTE autenticado com gate (mitigação parcial; preferir REVOKE).
      when (select close_elapsed_auth_exec from definer_stats) >= 1
       and coalesce((select def from close_def) ilike '%auth.uid()%', false)
       and coalesce((select def from close_def) ilike '%challenge_is_premium%', false)
        then 'INFO'
      else 'WARN'
    end
  union all
  select
    'S03_avatars_list_policy',
    format(
      'public_read=%s select_own=%s broad_select=%s insert=%s update=%s delete=%s roles=%s qual=%s',
      (select public_read from avatar_policies),
      (select select_own from avatar_policies),
      (select broad_select from avatar_policies),
      (select insert_own from avatar_policies),
      (select update_own from avatar_policies),
      (select delete_own from avatar_policies),
      left(coalesce((select public_read_roles from avatar_policies), ''), 60),
      left(coalesce((select public_read_qual from avatar_policies), (select select_own_qual from avatar_policies), ''), 120)
    ),
    case
      -- WARN: SELECT amplo (sem foldername/auth.uid) — enumera UUIDs
      when (select broad_select from avatar_policies) > 0 then 'WARN'
      -- PASS: public_read endurecido (Dashboard 2026-12-09) — exige QUAL, não só nome
      when (select public_read from avatar_policies) >= 1
       and coalesce((select public_read_qual from avatar_policies), '') ~* 'foldername'
       and coalesce((select public_read_qual from avatar_policies), '') ~* 'auth\.uid'
       and coalesce((select public_read_roles from avatar_policies), '') !~* 'anon'
        then 'PASS'
      -- PASS: legado DRAFT drop+rename (select_own, sem public_read)
      when (select select_own from avatar_policies) >= 1
       and (select public_read from avatar_policies) = 0
       and coalesce((select select_own_qual from avatar_policies), '') ~* 'auth\.uid|foldername'
        then 'PASS'
      else 'INFO'
    end
  union all
  select
    'S04_protect_plan_avatar',
    format(
      'protect_profile_plan=%s protect_avatar_path=%s',
      (select ok::text from protect_plan),
      (select ok::text from protect_avatar)
    ),
    case
      when (select ok from protect_plan) and (select ok from protect_avatar) then 'PASS'
      when (select ok from protect_plan) then 'INFO'
      else 'FAIL'
    end
  union all
  select
    'S05_lifetime_stack',
    format(
      'emails=%s has_lifetime=%s ensure=%s my_plan_grant_ok=%s',
      (select emails::text from lifetime_fns),
      (select has_lt::text from lifetime_fns),
      (select ensure::text from lifetime_fns),
      (select my_plan_ok from definer_stats)
    ),
    case
      when (select emails from lifetime_fns)
       and (select has_lt from lifetime_fns)
       and (select ensure from lifetime_fns)
       and (select my_plan_ok from definer_stats) >= 1
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'S06_delete_own_account',
    format('delete_own_auth_only=%s', (select delete_own_ok from definer_stats)),
    case when (select delete_own_ok from definer_stats) >= 1 then 'PASS' else 'FAIL' end
  union all
  select
    'S07_circle_avatars_rpc',
    format('ok_rows=%s', (select circle_avatars_ok from definer_stats)),
    case when (select circle_avatars_ok from definer_stats) >= 1 then 'PASS' else 'FAIL' end
  union all
  select
    'S08_friends_as_of_grant',
    format('auth_exec_overloads=%s', (select friends_as_of_auth_exec from definer_stats)),
    case
      when (select friends_as_of_auth_exec from definer_stats) >= 1 then 'WARN'
      else 'INFO'
    end
  union all
  select
    'S09_premium_gate_sample',
    format(
      'board_has_require_premium=%s ranking_has_require_premium=%s ranking_auth_exec=%s',
      coalesce((select board_def from premium_gate_sample) ilike '%utime_require_premium%', false),
      coalesce((select ranking_def from premium_gate_sample) ilike '%utime_require_premium%', false),
      (select ranking_auth_exec from definer_stats)
    ),
    case
      when (select board_def from premium_gate_sample) is null then 'FAIL'
      when coalesce((select board_def from premium_gate_sample) ilike '%utime_require_premium%', false)
        then 'PASS'
      else 'WARN'
    end
  union all
  select
    'S10_rls_enabled_no_policy_count',
    format(
      'public_tables_rls_no_policy=%s (muitos são intencionais deny-all + DEFINER)',
      (select n from rls_no_policy)
    ),
    'INFO'
  union all
  select
    'S11_advisor_export_manual',
    'Matriz 48 reconstruída em artifacts/auditoria-m3-definitiva-seguranca.md (37 DEFINER + 9 RLS + leaked + bucket); re-export Dashboard pós-APPLY para fechar',
    'INFO'
  union all
  select
    'S12_settle_challenge_contracts_grant',
    format('auth_exec=%s', (select settle_auth_exec from definer_stats)),
    case
      when (select settle_auth_exec from definer_stats) >= 1 then 'WARN'
      when to_regprocedure('public.settle_challenge_contracts(timestamptz)') is null then 'FAIL'
      else 'PASS'
    end
) q
order by row_id;
