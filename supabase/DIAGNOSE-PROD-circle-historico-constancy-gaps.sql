-- Preferido: supabase/DIAGNOSE-PROD-circle-historico-READ-ONLY.sql (diagnóstico único consolidado).
-- =============================================================================
-- DIAGNÓSTICO ONLY — gaps de histórico para Constância / Evolução (NÃO APLICAR)
-- Repo: utime | Feature: redesign histórico PÓDIOS / CONSTÂNCIA / EVOLUÇÃO
-- =============================================================================
-- NÃO executa DDL. NÃO altera prod. Somente SELECT / comentários.
--
-- Fontes já usadas pelo app (reuso — sem inventar RPC nova neste PR):
--   * circle_history(kind)     → pódios fechados (circle_results + circle_closures)
--   * circle_trajectory(...)   → ranks cumulativos no período (SEG–DOM / SEM1–4 / JAN–DEZ)
--   * circle_board(...)        → posição live + delta vs período anterior fechado
--   * circle_state()           → joined_at (pré-entrada na sequência)
--
-- Gaps honestos (documentados; NÃO inventar dados no client):
--   1) Não há storage de “todos os ranks diários históricos” multi-semana.
--      circle_trajectory(semana, start) / circle_rank_as_of ACEITAM período passado
--      (reconstrução events + frozen end). UI: navegação ◀/▶ reutiliza as RPCs
--      (CONSTÂNCIA/EVOLUÇÃO). Cards SEMANA usam circle_history('semana');
--      anel = buckets do período selecionado.
--   2) S1–S4: RPC aceita month_start passado; client navega meses passados via
--      o mesmo circle_trajectory. Cards de streak MÊS usam semanas fechadas
--      (circle_history('semana')) — NÃO substituir S-buckets por honors no anel.
--   3) score 0 → rank NULL: client verifiedRank (board live + trajetória); patch
--      backend OPCIONAL APPLY-PROD-circle-trajectory-score0-null-rank.sql.
--   4) Amigos vs Todos: trajetória/evolução respeitam scope; pódios/constância =
--      honors pessoais — não há honors por scope (regra de produto).
--
-- Veredicto PR #36: SQL APPLY NÃO necessário. circle_daily_ranks NÃO mandatório.
-- Tabela diária só se produto quiser arquivo multi-semana barato (futuro).
-- =============================================================================

-- A) RPCs presentes?
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'circle_history',
    'circle_trajectory',
    'circle_board',
    'circle_state',
    'circle_close_elapsed',
    'circle_rank_as_of'
  )
order by 1, 2;

-- B) Volume de resultados fechados (honors) por kind
select
  period_kind,
  count(*) as rows,
  count(*) filter (where rank_position between 1 and 3 and score > 0) as podium_rows,
  count(*) filter (where score <= 0) as score_zero_rows
from public.circle_results
group by 1
order by 1;

-- C) Closures vs results (pódios só contam com closure)
select
  r.period_kind,
  count(distinct r.period_start) as result_periods,
  count(distinct c.period_start) as closed_periods
from public.circle_results r
left join public.circle_closures c
  on c.period_kind = r.period_kind
 and c.period_start = r.period_start
group by 1
order by 1;

-- D) Amostra trajetória mês corrente (S1–S4 / score 0?)
-- Substituir datas se necessário; NÃO rodar em loop.
-- select * from public.circle_trajectory(
--   'mes',
--   date_trunc('month', public.circle_today())::date,
--   'todos'
-- );

-- E) Amostra trajetória semana (SEG–DOM)
-- select * from public.circle_trajectory(
--   'semana',
--   public.circle_period_start('semana', public.circle_today()),
--   'todos'
-- );

-- F) Índice que evita seq scan em honors (só leitura de catálogo)
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('circle_results', 'circle_closures')
order by 1;

-- =============================================================================
-- G) Checklist de classificação de gaps (preencher após SELECT read-only)
-- =============================================================================
-- | Necessidade                         | Classificação candidata              |
-- |-------------------------------------|--------------------------------------|
-- | Ranks diários multi-semana longos   | ok on-demand via trajectory/rank_as_of; storage só se perf exigir |
-- | Week-as-of day close histórico      | ok via circle_trajectory(semana, past start) — UI usa corrente |
-- | Month S-bucket closes passados      | ok via circle_trajectory(mes, past) — UI usa corrente          |
-- | Year month-end ranks longos         | ok via circle_trajectory(ano)        |
-- | Join / eligibility (joined_at)      | ok via circle_state                  |
-- | Pre-implementation gaps             | unknown (neutro — nunca vermelho)    |
-- | Current / best streak               | ok via circle_history fechado        |
-- | Tempo no pódio                      | ok via circle_history fechado        |
-- | Constancy %                         | ok (podium|miss ÷ elegíveis)         |
-- | Evolution comparatives              | ok via board atual + board prior (mesmo scope) |
-- | Geral vs Amigos history             | trajetória/evolução ok; pódios = user|
-- | Pagination / LIMIT honors           | verificar close_limit / LIMIT 200    |
-- | SQL APPLY para redesign?            | NÃO (ver ANALISE recovery)           |
--
-- H) joined_at / pré-entrada (amostra — descomentar se autenticado)
-- select joined_at from public.circle_state(); -- se existir coluna/RPC equivalente
--
-- I) Amostra honors recentes do usuário autenticado (read-only)
-- select period_kind, period_start, rank_position, score
-- from public.circle_results
-- where user_id = auth.uid()
-- order by period_start desc
-- limit 30;
--
-- J) Confirmar score 0 nunca vira pódio na trajetória
-- Ver também: DIAGNOSE-PROD-circle-trajectory-score0-null-rank.sql
