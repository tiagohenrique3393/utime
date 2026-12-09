-- UTime | VERIFY READ-ONLY — avatars Storage + RLS + RPC circle_avatars
-- NÃO altera dados / policies / funções. Sem GRANT/REVOKE/DROP/ALTER.
-- Uma query → row_id | detail | verdict.
-- Complementa Advisor do painel Supabase (RLS / Security Definer) — Advisor
-- permanece revisão manual no Dashboard (M3).

with
avatar_col as (
  select count(*)::int as n
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'profiles'
    and c.column_name = 'avatar_path'
),
avatar_ck as (
  select count(*)::int as n
  from pg_constraint
  where conrelid = 'public.profiles'::regclass
    and conname = 'profiles_avatar_path_format'
),
bucket as (
  select
    count(*)::int as n,
    bool_or(public) as is_public,
    max(file_size_limit) as size_limit
  from storage.buckets
  where id = 'avatars'
),
policies as (
  select
    count(*) filter (where policyname = 'avatars_public_read')::int as public_read,
    count(*) filter (where policyname = 'avatars_select_own')::int as select_own,
    count(*) filter (where policyname = 'avatars_insert_own')::int as insert_own,
    count(*) filter (where policyname = 'avatars_update_own')::int as update_own,
    count(*) filter (where policyname = 'avatars_delete_own')::int as delete_own,
    count(*)::int as avatar_policy_total,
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
rpc as (
  select
    count(*)::int as n,
    bool_or(p.prosecdef) as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'circle_avatars'
),
protect_avatar as (
  select to_regprocedure('public.protect_avatar_path()') is not null as ok
),
protect_plan as (
  select to_regprocedure('public.protect_profile_plan()') is not null as ok
)
select * from (
  select
    'V01_avatar_path_column'::text as row_id,
    format('profiles.avatar_path present=%s', (select n from avatar_col))::text as detail,
    case when (select n from avatar_col) = 1 then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'V02_avatar_path_constraint',
    format('profiles_avatar_path_format present=%s', (select n from avatar_ck)),
    case when (select n from avatar_ck) >= 1 then 'PASS' else 'FAIL' end
  union all
  select
    'V03_avatars_bucket',
    format(
      'bucket=%s public=%s size_limit=%s (esperado public=true size<=524288)',
      (select n from bucket),
      coalesce((select is_public::text from bucket), 'n/a'),
      coalesce((select size_limit::text from bucket), 'n/a')
    ),
    case
      when (select n from bucket) = 1
       and (select is_public from bucket) is true
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'V04_storage_policies',
    format(
      'public_read=%s select_own=%s broad_select=%s insert_own=%s update_own=%s delete_own=%s roles=%s qual=%s total=%s',
      (select public_read from policies),
      (select select_own from policies),
      (select broad_select from policies),
      (select insert_own from policies),
      (select update_own from policies),
      (select delete_own from policies),
      left(coalesce((select public_read_roles from policies), ''), 60),
      left(coalesce((select public_read_qual from policies), (select select_own_qual from policies), ''), 120),
      (select avatar_policy_total from policies)
    ),
    case
      -- NÃO PASS só porque o NOME avatars_public_read existe.
      -- Aceita: public_read endurecido (foldername+auth.uid, sem anon)
      --      OU select_own com uid e public_read=0.
      -- Rejeita: SELECT amplo (broad_select>0) ou writes ausentes.
      when (select broad_select from policies) > 0 then 'FAIL'
      when (select insert_own from policies) < 1
        or (select update_own from policies) < 1
        or (select delete_own from policies) < 1
        then 'FAIL'
      when (select public_read from policies) >= 1
       and coalesce((select public_read_qual from policies), '') ~* 'foldername'
       and coalesce((select public_read_qual from policies), '') ~* 'auth\.uid'
       and coalesce((select public_read_roles from policies), '') !~* 'anon'
        then 'PASS'
      when (select select_own from policies) >= 1
       and (select public_read from policies) = 0
       and coalesce((select select_own_qual from policies), '') ~* 'auth\.uid|foldername'
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'V05_circle_avatars_rpc',
    format(
      'circle_avatars present=%s security_definer=%s',
      (select n from rpc),
      coalesce((select security_definer::text from rpc), 'n/a')
    ),
    case
      when (select n from rpc) >= 1 and (select security_definer from rpc) is true
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'V06_protect_avatar_path',
    format('protect_avatar_path present=%s', (select ok::text from protect_avatar)),
    case when (select ok from protect_avatar) then 'PASS' else 'INFO' end
  union all
  select
    'V07_protect_profile_plan',
    format('protect_profile_plan present=%s (revalidação cruzada R09)', (select ok::text from protect_plan)),
    case when (select ok from protect_plan) then 'PASS' else 'FAIL' end
  union all
  select
    'V08_advisor_manual',
    'Supabase Dashboard → Advisors (RLS / Security Definer / leaked password): revisão manual do owner — esta query não substitui o Advisor',
    'INFO'
) q
order by row_id;
