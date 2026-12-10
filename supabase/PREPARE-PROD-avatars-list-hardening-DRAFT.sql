-- UTime | PREPARE / DRAFT A — sync listagem do bucket avatars (estado desejado 2026-12-09)
-- NÃO EXECUTAR automaticamente. Só com autorização explícita do owner.
--
-- ESTADO DESEJADO (prod Dashboard 2026-12-09 — ACCEPTED se VERIFY-POST PASS):
--   * Policy NOME: avatars_public_read (mantido; least surprise vs drop+rename)
--   * Role: authenticated only (SEM anon)
--   * USING: bucket_id = 'avatars'
--            AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
--   * INSERT/UPDATE/DELETE own: intactos (pasta auth.uid())
--   * Bucket public=true (GET /object/public/... por path conhecido)
--
-- Por quê NÃO drop+rename para avatars_select_own:
--   Owner já reescreveu avatars_public_read no Dashboard; Advisor
--   public_bucket_allows_listing saiu (0e/38w/9i). Renomear exige outra
--   mutação com o mesmo efeito de segurança — maior surpresa, zero ganho.
--
-- ERROR 42501 (ALTER POLICY):
--   storage.objects é owned by supabase_storage_admin. ALTER POLICY exige
--   ownership da tabela → SQL Editor (postgres) → ERROR 42501.
--   Caminhos suportados:
--     1) Dashboard → Storage → Policies (preferido; foi o caminho prod)
--     2) DROP POLICY + CREATE POLICY via SQL Editor (pode também falhar
--        com 42501 no mesmo ownership; testar antes; se falhar → só Dashboard)
--   NÃO propor ALTER POLICY via SQL Editor.
--
-- Display NÃO depende de SELECT policy ampla:
--   avatarObjectUrl → /storage/v1/object/public/avatars/{path}
-- Cenários (evidência código + lógica de policy):
--   anon GET URL por path conhecido → OK (bucket public=true)
--   anon storage.list('') → deve FALHAR (sem policy SELECT para anon)
--   auth Free/Premium list pasta própria → OK (foldername = auth.uid)
--   auth update/delete pasta própria → OK
--   auth mutate pasta alheia → FALHA
--   ranking/círculo display → OK (paths via circle_avatars RPC + URL pública)
--   exclusão conta → OK (list prefixo próprio em account-deletion-api)
--
-- Este DRAFT só é necessário se VERIFY-POST falhar (qual ampla reapareceu
-- ou roles incluem anon). Se prod já está endurecido → NÃO APPLY; só sync repo.
-- Rollback: ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql (emergência)
-- Pós: VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql

begin;

-- 1) Remove qualquer SELECT amplo / nome legado select_own (idempotente).
--    Preferir Dashboard se DROP/CREATE falhar com 42501.
drop policy if exists avatars_select_own on storage.objects;
drop policy if exists avatars_public_read on storage.objects;

-- 2) Recria avatars_public_read endurecida (mesmo nome do Dashboard).
create policy avatars_public_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- 3) Garante write policies (idempotente).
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

-- Pós-APPLY / pós-Dashboard (manual):
-- * VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql (P01–P05)
-- * VERIFY-PROD-avatars-security-READ-ONLY.sql (V04 deve checar QUAL)
-- * VERIFY-PROD-m3-security-complementar-READ-ONLY.sql (S03 → PASS)
-- * Smoke: upload foto, preview, círculo com avatarPath, exclusão pasta própria
-- * Smoke negativo: anon list('') no bucket avatars deve falhar
