-- UTime: colunas opcionais de aceite legal (aditivo, sem destruição).
-- Não bloqueia usuários existentes. Não altera planos, vitalícios nem RLS destrutivamente.
-- NÃO execute em produção sem autorização do responsável.
--
-- Artefatos (ordem):
-- 1) DIAGNOSE-PROD-legal-consent-READ-ONLY.sql
-- 2) este arquivo (APPLY)
-- 3) VERIFY-PROD-legal-consent-READ-ONLY.sql
-- 4) ROLLBACK-PROD-legal-consent.sql (somente se precisar reverter)
--
-- O que muda: ADD COLUMN IF NOT EXISTS em public.profiles
--   terms_version, privacy_version, terms_accepted_at, privacy_acknowledged_at
-- Fonte de verdade no app (cadastro): auth user_metadata; profiles é espelho opcional.

alter table public.profiles
  add column if not exists terms_version text;

alter table public.profiles
  add column if not exists privacy_version text;

alter table public.profiles
  add column if not exists terms_accepted_at timestamptz;

alter table public.profiles
  add column if not exists privacy_acknowledged_at timestamptz;

comment on column public.profiles.terms_version is 'Versão dos Termos aceita no cadastro (opcional; legado pode ser nulo).';
comment on column public.profiles.privacy_version is 'Versão da Política reconhecida no cadastro (opcional; legado pode ser nulo).';
comment on column public.profiles.terms_accepted_at is 'Timestamp do aceite dos Termos (UTC).';
comment on column public.profiles.privacy_acknowledged_at is 'Timestamp da ciência da Política (UTC).';
