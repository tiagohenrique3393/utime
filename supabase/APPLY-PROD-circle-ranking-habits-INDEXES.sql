-- UTime | INDEXES — passo B2 (pós UNIFIED-SAFE FINAL)
-- Rodar APÓS COMMIT bem-sucedido de UNIFIED-SAFE.
-- FORA de transação se usar CONCURRENTLY.
-- Idempotente (IF NOT EXISTS). Não altera dados. Não desliga RLS.
-- Não toca circle_close_elapsed / close_limit.
--
-- Padrão (rápido, pode lockar writes brevemente em tabelas grandes):
--   rode este arquivo inteiro no SQL Editor.
-- Bases muito grandes / sensíveis a lock:
--   comente o bloco DEFAULT e descomente CONCURRENTLY (cada statement separado,
--   SEM BEGIN/COMMIT — CONCURRENTLY não roda dentro de transação).

-- DEFAULT (IF NOT EXISTS; ok para a maioria dos projetos Supabase)
create index if not exists circle_memberships_user_cycle_idx
  on public.circle_memberships (user_id, joined_at, left_at);

create index if not exists circle_results_period_idx
  on public.circle_results (period_kind, period_start);

-- OPCIONAL CONCURRENTLY (descomente e rode FORA de txn; um por vez se preferir):
-- set statement_timeout = '0';  -- builds longos em bases enormes
-- create index concurrently if not exists circle_memberships_user_cycle_idx
--   on public.circle_memberships (user_id, joined_at, left_at);
-- create index concurrently if not exists circle_results_period_idx
--   on public.circle_results (period_kind, period_start);

-- Verificação rápida (catálogo):
-- select indexname, tablename from pg_indexes
-- where schemaname = 'public'
--   and indexname in (
--     'circle_memberships_user_cycle_idx',
--     'circle_results_period_idx'
--   );
