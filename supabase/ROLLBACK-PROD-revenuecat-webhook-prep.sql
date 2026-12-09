-- UTime | ROLLBACK seguro — revenuecat-webhook-prep
-- Remove somente a tabela de idempotência de eventos (ainda não conectada a webhook).
-- NÃO altera profiles, planos, vitalícios, hábitos, círculo nem RLS de outras tabelas.
-- NÃO processa/concede Premium. Execute só com autorização do responsável.

begin;

drop table if exists public.revenuecat_webhook_events;

commit;

-- VERIFY rápido pós-rollback:
-- select to_regclass('public.revenuecat_webhook_events'); -- esperado NULL
