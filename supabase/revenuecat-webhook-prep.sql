-- UTime: preparação (não ativada) para webhook RevenueCat → Supabase.
-- Aditivo. Sem grant de Premium pelo cliente. Vitalícios continuam protegidos
-- por protect_profile_plan / utime_user_has_lifetime*.
-- NÃO execute em produção sem autorização. NÃO conecte o webhook até
-- autenticação, secrets e testes sandbox.
--
-- Artefatos (ordem):
-- 1) DIAGNOSE-PROD-revenuecat-webhook-prep-READ-ONLY.sql
-- 2) este arquivo (APPLY)
-- 3) VERIFY-PROD-revenuecat-webhook-prep-READ-ONLY.sql
-- 4) ROLLBACK-PROD-revenuecat-webhook-prep.sql (somente se precisar reverter)
--
-- O que muda: cria tabela public.revenuecat_webhook_events (idempotência),
-- habilita RLS e revoga acesso de public/anon/authenticated.
-- Não altera profiles.plan. Não processa eventos.

create table if not exists public.revenuecat_webhook_events (
  dedupe_key text primary key,
  event_id text not null,
  app_user_id uuid,
  environment text not null check (environment in ('sandbox', 'production')),
  event_type text not null,
  product_id text,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now()
);

alter table public.revenuecat_webhook_events enable row level security;

revoke all on table public.revenuecat_webhook_events from public, anon, authenticated;

comment on table public.revenuecat_webhook_events is
  'Idempotência de eventos RevenueCat. Escrita apenas via service_role / edge function autenticada.';

-- Placeholder: a edge function futura deve:
-- 1) validar Authorization do webhook;
-- 2) rejeitar sandbox em runtime production (e vice-versa);
-- 3) usar app_user_id = auth.users.id;
-- 4) NUNCA rebaixar contas vitalícias (trigger protect_profile_plan);
-- 5) upsert por dedupe_key antes de mutar profiles.plan.
