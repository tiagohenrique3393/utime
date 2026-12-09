-- UTime | ROLLBACK seguro — legal-consent
-- Remove apenas as 4 colunas opcionais de aceite em public.profiles.
-- NÃO apaga profiles, planos, vitalícios, hábitos, círculo nem RLS.
-- NÃO inventa aceites. Metadados em auth.users.raw_user_meta_data NÃO são
-- alterados por este script (permanecem como evidência de cadastro).
-- Execute somente se o responsável autorizar a remoção das colunas.

begin;

alter table public.profiles drop column if exists terms_version;
alter table public.profiles drop column if exists privacy_version;
alter table public.profiles drop column if exists terms_accepted_at;
alter table public.profiles drop column if exists privacy_acknowledged_at;

commit;

-- VERIFY rápido pós-rollback (read-only):
-- select column_name from information_schema.columns
-- where table_schema='public' and table_name='profiles'
--   and column_name in ('terms_version','privacy_version','terms_accepted_at','privacy_acknowledged_at');
-- Esperado: 0 rows.
