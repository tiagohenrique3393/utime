-- UTime: colunas opcionais de aceite legal (aditivo, sem destruição).
-- Não bloqueia usuários existentes. Não altera planos, vitalícios nem RLS destrutivamente.
-- Execute no SQL Editor somente após revisão do responsável.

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
