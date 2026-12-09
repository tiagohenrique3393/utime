-- =============================================================================
-- UTime — VERIFY Storage avatars (somente leitura)
-- Execute no SQL Editor de produção ANTES de reaplicar o consolidado.
-- NÃO altera dados.
-- =============================================================================

-- 1) Coluna e constraint em profiles
select
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'profiles'
  and column_name = 'avatar_path';

select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.profiles'::regclass
  and conname = 'profiles_avatar_path_format';

-- 2) Bucket
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'avatars';

-- 3) Policies storage.objects relacionadas a avatars
select policyname, cmd, roles::text
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and (
    policyname ilike '%avatar%'
    or coalesce(qual::text, '') ilike '%avatars%'
    or coalesce(with_check::text, '') ilike '%avatars%'
  )
order by policyname;

-- 4) RPC circle_avatars
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'circle_avatars';

-- Esperado em prod saudável (sync 2026-12-09):
-- - coluna avatar_path presente
-- - bucket avatars public=true, mime jpeg/png/webp, limite 524288
-- - avatars_public_read: authenticated + foldername=auth.uid (NÃO amplo anon)
-- - insert_own / update_own / delete_own
-- - circle_avatars SECURITY DEFINER presente
-- Preferir VERIFY-PROD-avatars-security-READ-ONLY.sql (V04 checa QUAL).
