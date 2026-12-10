-- UTime | VERIFY POST-APPLY READ-ONLY — avatars list hardening
-- Rodar após Dashboard rewrite OU APPLY autorizado de PREPARE A.
-- NÃO altera dados / policies. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
--
-- Estado desejado (2026-12-09):
--   * avatars_public_read EXISTE com QUAL foldername+auth.uid (authenticated)
--     OU (legado DRAFT antigo) public_read ausente + avatars_select_own com uid
--   * NÃO PASS só porque o NOME existe — exige conteúdo do USING
--   * insert/update/delete own >=1; bucket public=true
--   * ZERO policy SELECT ampla (bucket_id='avatars' sem foldername/auth.uid)
--     para anon OU authenticated

with
policies as (
  select
    count(*) filter (where policyname = 'avatars_public_read')::int as public_read,
    count(*) filter (where policyname = 'avatars_select_own')::int as select_own,
    count(*) filter (where policyname = 'avatars_insert_own')::int as insert_own,
    count(*) filter (where policyname = 'avatars_update_own')::int as update_own,
    count(*) filter (where policyname = 'avatars_delete_own')::int as delete_own,
    max(case when policyname = 'avatars_public_read' then coalesce(qual::text, '') end) as public_read_qual,
    max(case when policyname = 'avatars_public_read' then coalesce(roles::text, '') end) as public_read_roles,
    max(case when policyname = 'avatars_select_own' then coalesce(qual::text, '') end) as select_own_qual,
    -- Qualquer SELECT no bucket avatars sem foldername/auth.uid = amplo (ruim)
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
hardened_public_read as (
  select
    (select public_read from policies) >= 1
    and coalesce((select public_read_qual from policies), '') ~* 'foldername'
    and coalesce((select public_read_qual from policies), '') ~* 'auth\.uid'
    and coalesce((select public_read_roles from policies), '') !~* 'anon'
    as ok
),
hardened_select_own as (
  select
    (select select_own from policies) >= 1
    and (select public_read from policies) = 0
    and coalesce((select select_own_qual from policies), '') ~* 'auth\.uid|foldername'
    as ok
)
select * from (
  select
    'P01_no_broad_select'::text as row_id,
    format(
      'broad_select=%s public_read=%s select_own=%s',
      (select broad_select from policies),
      (select public_read from policies),
      (select select_own from policies)
    )::text as detail,
    case when (select broad_select from policies) = 0 then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'P02_hardened_select_present',
    format(
      'hardened_public_read=%s hardened_select_own=%s roles=%s qual=%s',
      (select ok from hardened_public_read),
      (select ok from hardened_select_own),
      left(coalesce((select public_read_roles from policies), ''), 80),
      left(coalesce((select public_read_qual from policies), (select select_own_qual from policies), ''), 160)
    ),
    case
      when (select ok from hardened_public_read) or (select ok from hardened_select_own)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'P03_write_own_intact',
    format(
      'insert=%s update=%s delete=%s',
      (select insert_own from policies),
      (select update_own from policies),
      (select delete_own from policies)
    ),
    case
      when (select insert_own from policies) >= 1
       and (select update_own from policies) >= 1
       and (select delete_own from policies) >= 1
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'P04_bucket_still_public',
    format(
      'public=%s size_limit=%s',
      coalesce((select is_public::text from bucket), 'n/a'),
      coalesce((select size_limit::text from bucket), 'n/a')
    ),
    case when (select is_public from bucket) is true then 'PASS' else 'FAIL' end
  union all
  select
    'P05_name_alone_not_enough',
    format(
      'NOTE: presence of name avatars_public_read without foldername/auth.uid MUST FAIL (see P01/P02); public_read=%s qual_has_uid=%s',
      (select public_read from policies),
      coalesce((select public_read_qual from policies), '') ~* 'auth\.uid|foldername'
    ),
    case
      when (select public_read from policies) = 0 then 'PASS'
      when coalesce((select public_read_qual from policies), '') ~* 'auth\.uid|foldername' then 'PASS'
      else 'FAIL'
    end
) q
order by row_id;
