-- UTime | VERIFY READ-ONLY — M3 definitiva prioridades (S02/S03/S08 + settle)
-- NÃO altera dados / policies / funções. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
-- Complementa VERIFY-PROD-m3-security-complementar-READ-ONLY.sql e V01–V07.
-- Uma query → row_id | detail | verdict

with
priv as (
  select
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then false
      else has_function_privilege('authenticated', 'public.circle_close_elapsed()', 'EXECUTE')
    end as close_auth,
    case
      when to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,timestamptz)') is null then false
      else has_function_privilege('authenticated', 'public.circle_are_friends_as_of(uuid,uuid,timestamptz)', 'EXECUTE')
    end as friends_ts_auth,
    case
      when to_regprocedure('public.circle_are_friends_as_of(uuid,uuid,date)') is null then false
      else has_function_privilege('authenticated', 'public.circle_are_friends_as_of(uuid,uuid,date)', 'EXECUTE')
    end as friends_day_auth,
    case
      when to_regprocedure('public.settle_challenge_contracts(timestamptz)') is null then false
      else has_function_privilege('authenticated', 'public.settle_challenge_contracts(timestamptz)', 'EXECUTE')
    end as settle_auth
),
close_def as (
  select
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then null
      else pg_get_functiondef('public.circle_close_elapsed()'::regprocedure)
    end as def
),
avatar_policies as (
  select
    count(*) filter (where policyname = 'avatars_public_read')::int as public_read,
    count(*) filter (where policyname = 'avatars_select_own')::int as select_own,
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
bucket as (
  select bool_or(public) as is_public, max(file_size_limit) as size_limit
  from storage.buckets
  where id = 'avatars'
),
rls_nine as (
  select c.relname
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relrowsecurity is true
    and c.relname in (
      'account_exit_survey',
      'circle_closures',
      'circle_events',
      'circle_memberships',
      'circle_personal_habits',
      'circle_results',
      'circle_setup',
      'revenuecat_webhook_events',
      'utime_schema_migrations'
    )
    and not exists (
      select 1 from pg_policies p
      where p.schemaname = n.nspname and p.tablename = c.relname
    )
)
select * from (
  select
    'P_S02_close_elapsed'::text as row_id,
    format(
      'auth_exec=%s has_auth_uid=%s has_premium=%s',
      (select close_auth from priv),
      coalesce((select def from close_def) ilike '%auth.uid()%', false),
      coalesce((select def from close_def) ilike '%challenge_is_premium%', false)
    )::text as detail,
    case
      when to_regprocedure('public.circle_close_elapsed()') is null then 'FAIL'
      when not (select close_auth from priv) then 'PASS'
      else 'WARN'
    end::text as verdict
  union all
  select
    'P_S03_avatars_list',
    format(
      'public_read=%s select_own=%s broad_select=%s bucket_public=%s size=%s roles=%s qual=%s',
      (select public_read from avatar_policies),
      (select select_own from avatar_policies),
      (select broad_select from avatar_policies),
      coalesce((select is_public::text from bucket), 'n/a'),
      coalesce((select size_limit::text from bucket), 'n/a'),
      left(coalesce((select public_read_roles from avatar_policies), ''), 60),
      left(coalesce((select public_read_qual from avatar_policies), (select select_own_qual from avatar_policies), ''), 120)
    ),
    case
      when (select broad_select from avatar_policies) > 0 then 'WARN'
      when (select public_read from avatar_policies) >= 1
       and coalesce((select public_read_qual from avatar_policies), '') ~* 'foldername'
       and coalesce((select public_read_qual from avatar_policies), '') ~* 'auth\.uid'
       and coalesce((select public_read_roles from avatar_policies), '') !~* 'anon'
        then 'PASS'
      when (select select_own from avatar_policies) >= 1
       and (select public_read from avatar_policies) = 0
       and coalesce((select select_own_qual from avatar_policies), '') ~* 'auth\.uid|foldername'
        then 'PASS'
      else 'INFO'
    end
  union all
  select
    'P_S08_friends_as_of',
    format(
      'auth_ts=%s auth_day=%s',
      (select friends_ts_auth from priv),
      (select friends_day_auth from priv)
    ),
    case
      when (select friends_ts_auth from priv) or (select friends_day_auth from priv) then 'WARN'
      else 'PASS'
    end
  union all
  select
    'P_SETTLE_grant',
    format('auth_exec=%s', (select settle_auth from priv)),
    case when (select settle_auth from priv) then 'WARN' else 'PASS' end
  union all
  select
    'P_RLS_nine_deny_all',
    format(
      'rls_no_policy_among_nine=%s names=%s',
      (select count(*)::int from rls_nine),
      coalesce((select string_agg(relname, ',' order by relname) from rls_nine), '')
    ),
    'INFO'
) q
order by row_id;
