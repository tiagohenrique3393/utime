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
--   1) Não há RPC de “todos os ranks diários históricos” além do período corrente
--      via circle_trajectory(semana, start, scope). Cards de sequência SEMANA usam
--      circle_history('semana'); o anel/timeline SEMANA usam buckets diários do
--      período atual. Grain diferente — intencional até existir série diária longa.
--   2) Buckets S1–S4 do MÊS vêm da trajetória do mês corrente; cards de
--      sequência/tempo no pódio no filtro MÊS usam semanas fechadas
--      (circle_history('semana')), não um arquivo de S-buckets de meses passados.
--   3) circle_trajectory com score 0 deve devolver rank NULL (ver
--      DIAGNOSE-PROD-circle-trajectory-score0-null-rank.sql). Rank 1 entre zeros
--      NÃO deve virar pódio/verde na constância.
--   4) Amigos vs Todos: trajetória/evolução já respeitam scope; pódios/constância
--      usam histórico do usuário (honors pessoais) — não há honors por scope.
--
-- Se no futuro for necessário series diárias multi-semana ou S-buckets históricos,
-- justificar RPC nova + RLS + America/Sao_Paulo — fora deste PR.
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
