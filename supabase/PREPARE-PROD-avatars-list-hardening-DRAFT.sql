-- UTime | PREPARE / DRAFT — endurecer listagem do bucket avatars
-- NÃO EXECUTAR automaticamente. Só com autorização explícita do owner.
-- Objetivo: impedir listagem indiscriminada (anon/authenticated) sem quebrar:
--   * display via URL pública por path conhecido (bucket permanece public=true)
--   * upload/update/delete na pasta auth.uid()
--   * exclusão de conta (list da pasta própria)
--   * circle_avatars (RPC paths; não depende de Storage list)
-- Pré-condição: VERIFY V01–V07 PASS + backup mental das policies atuais.
-- Rollback: ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql

begin;

-- 1) Remove SELECT amplo (fonte da enumeração via storage.list).
drop policy if exists avatars_public_read on storage.objects;

-- 2) SELECT apenas na pasta do usuário autenticado (list/remove UX).
drop policy if exists avatars_select_own on storage.objects;
create policy avatars_select_own
on storage.objects
for select
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- 3) Garante write policies (idempotente com APPLY consolidado).
drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpeg|png)$')
);

drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own
on storage.objects
for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- 4) Bucket continua público para GET por path conhecido (CDN / object/public/...).
update storage.buckets
set public = true,
    file_size_limit = 524288,
    allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
where id = 'avatars';

commit;

-- Pós-APPLY sugerido (manual):
-- * VERIFY-PROD-avatars-security-READ-ONLY.sql
-- * VERIFY-PROD-m3-security-complementar-READ-ONLY.sql (S03 deve tender a PASS)
-- * Smoke: upload foto, preview, círculo com avatarPath, exclusão pasta própria
-- * Smoke negativo: anon list('') no bucket avatars deve falhar
