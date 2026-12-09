-- UTime | ROLLBACK DRAFT A — restaura policy AMPLA avatars_public_read (LEGADO)
-- EMERGÊNCIA apenas. Restaura o estado INSEGURO (anon+authenticated, SELECT
-- bucket_id='avatars' sem foldername) documentado historicamente.
-- NÃO EXECUTAR sem autorização. Preferir Dashboard se 42501 em SQL Editor.
--
-- Estado desejado atual = NÃO este arquivo; ver PREPARE endurecido / prod Dashboard.

begin;

drop policy if exists avatars_select_own on storage.objects;

drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'avatars');

-- Mantém write own (não destrói upload/delete).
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

commit;
