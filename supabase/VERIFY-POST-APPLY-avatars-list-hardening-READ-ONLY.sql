-- UTime | VERIFY POST-APPLY READ-ONLY — avatars list hardening
-- Rodar SOMENTE após APPLY autorizado de PREPARE-PROD-avatars-list-hardening-DRAFT.sql
-- NÃO altera dados / policies. Sem GRANT/REVOKE/DROP/ALTER/DELETE.
-- Esperado: public_read=0; select_own>=1; insert/update/delete own >=1; bucket public=true

with
policies as (
  select
    count(*) filter (where policyname = 'avatars_public_read')::int as public_read,
    count(*) filter (where policyname = 'avatars_select_own')::int as select_own,
    count(*) filter (where policyname = 'avatars_insert_own')::int as insert_own,
    count(*) filter (where policyname = 'avatars_update_own')::int as update_own,
    count(*) filter (where policyname = 'avatars_delete_own')::int as delete_own,
    max(case when policyname = 'avatars_select_own' then coalesce(qual::text, '') end) as select_own_qual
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
)
select * from (
  select
    'P01_no_broad_public_read'::text as row_id,
    format('public_read=%s', (select public_read from policies))::text as detail,
    case when (select public_read from policies) = 0 then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'P02_select_own_present',
    format(
      'select_own=%s qual_has_uid=%s',
      (select select_own from policies),
      coalesce((select select_own_qual from policies) ~* 'auth\.uid|foldername', false)
    ),
    case
      when (select select_own from policies) >= 1
       and coalesce((select select_own_qual from policies) ~* 'auth\.uid|foldername', false)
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
) q
order by row_id;
