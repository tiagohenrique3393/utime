-- UTime: preparação (não ativada) para webhook RevenueCat → Supabase.
-- Aditivo. Sem grant de Premium pelo cliente. Vitalícios continuam protegidos
-- por protect_profile_plan / utime_user_has_lifetime*.
-- NÃO conecte o webhook em produção até autenticação, secrets e testes sandbox.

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
