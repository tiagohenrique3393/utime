-- UTime | welcome_emails — ledger 1× por conta (e-mail informativo pós-cadastro)
-- APPLY somente com SIM explícito do owner (docs/welcome-email-owner-package.md).
-- Preferir o caminho nomeado: APPLY-PROD-welcome-email-DRAFT.sql (mesmo DDL).
-- Pré: VERIFY-BEFORE-PROD-welcome-email-READ-ONLY.sql
-- Pós: VERIFY-POST-APPLY-PROD-welcome-email-READ-ONLY.sql
-- Sem ROLLBACK automático neste pacote.

create table if not exists public.welcome_emails (
  user_id uuid primary key references auth.users (id) on delete cascade,
  sent_at timestamptz not null default now(),
  provider text not null default 'resend',
  message_id text null
);

comment on table public.welcome_emails is
  'Ledger de e-mail informativo de boas-vindas (não ativação). 1 linha por conta.';

alter table public.welcome_emails enable row level security;

-- Sem policies para authenticated/anon: só service_role (Edge Function) lê/escreve.
revoke all on table public.welcome_emails from anon, authenticated;
-- service_role: reserva a linha (insert), marca o envio (update) e libera retry se o Resend falhar (delete).
grant select, insert, update, delete on table public.welcome_emails to service_role;
