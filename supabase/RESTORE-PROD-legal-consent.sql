-- UTime | RESTORE Bloco A — estrutura legal (pós-rollback PR #54)
-- Idempotente. Aditivo. NÃO destrói contas/hábitos/histórico/planos/vitalícios.
-- NÃO inventa aceites. NÃO altera auth.users.raw_user_meta_data.
--
-- Contexto: APPLY legal-consent.sql foi feito; ROLLBACK removeu as 4 colunas
-- de public.profiles. Este script restaura APENAS a estrutura (colunas + comments).
--
-- Fonte de verdade do aceite no app: auth user_metadata.
-- profiles.* é espelho opcional (pode ficar NULL em legado / pós-DROP).
--
-- Ordem: executar Bloco A, depois Bloco B (RESTORE-PROD-revenuecat-webhook-prep.sql).
-- Depois: VERIFY-PROD-legal-rc-RESTORE-UNIFIED-READ-ONLY.sql
--
-- NÃO execute sem autorização do responsável. Zero backfill inventado.

begin;

alter table public.profiles
  add column if not exists terms_version text;

alter table public.profiles
  add column if not exists privacy_version text;

alter table public.profiles
  add column if not exists terms_accepted_at timestamptz;

alter table public.profiles
  add column if not exists privacy_acknowledged_at timestamptz;

comment on column public.profiles.terms_version is
  'Versão dos Termos aceita no cadastro (opcional; legado pode ser nulo).';
comment on column public.profiles.privacy_version is
  'Versão da Política reconhecida no cadastro (opcional; legado pode ser nulo).';
comment on column public.profiles.terms_accepted_at is
  'Timestamp do aceite dos Termos (UTC).';
comment on column public.profiles.privacy_acknowledged_at is
  'Timestamp da ciência da Política (UTC).';

commit;
