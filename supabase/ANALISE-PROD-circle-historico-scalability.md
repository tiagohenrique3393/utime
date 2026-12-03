# Escalabilidade — Histórico Círculo (PR #36)

**Legenda:** **comprovado** = medido neste ambiente / contrato no código; **estimativa** = inferência a partir de índices + complexidade.

## Complexidade por RPC (contrato)

| RPC | Custo dominante | Índices no APPLY | 10k | 100k | 1M | 10M |
|---|---|---|---|---|---|---|
| `circle_history` | Scan honors do caller por kind | PK `circle_results` | ok **estimativa** | ok **estimativa** | ok se particionado por usuário **estimativa** | precisa archive **estimativa** |
| `circle_board` | Rank universo + LIMIT 200 topo/nearby | memberships + results | ok **estimativa** | ok com LIMIT **estimativa** | pressão em rank full-set **estimativa** | risco sem materialização **estimativa** |
| `circle_trajectory` | Buckets × membros × day_points | events por occurred_on + memberships | ok período curto **estimativa** | semana ok / ano mais caro **estimativa** | ano × 1M membros inviável sem pré-agregação **estimativa** | exige cache/série **estimativa** |
| `circle_rank_as_of` | 1 corte (frozen ou events) | idem | ok **estimativa** | ok **estimativa** | frozen barato; events caro **estimativa** | events path saturável **estimativa** |

Client: cache 30s board/history/trajectory (**comprovado** no código `circle-api.ts`); `close_limit=2` (**comprovado** no SQL).

## Harness isolado (sem prod)

`scripts/circle-historico-load-bench.mjs` — microbenchmark de `placeCounts` / `constancyRateFromUnits` / `alignTrajectoryToAxis` / `boardEvolution` em N sintético.

| Operação | N | ms (agent VM) | Rótulo |
|---|---|---|---|
| `placeCounts` | 1_000_000 | ~2.0 | **comprovado** |
| `constancyRateFromUnits` | 50_000 | ~0.14 | **comprovado** |
| `alignTrajectoryToAxis` ×20k (12 buckets) | 12 | ~19 | **comprovado** |
| `boardEvolution` mix | 200_000 | ~8 | **comprovado** |
| `buildConstancyUnits` mês ×20k | 20_000 | ~77 | **comprovado** |

SQL load contra produção: **PROIBIDO**.

## Concorrência / crescimento

- Fechamento: `circle_close_elapsed` batch limitado — evita hang (**comprovado** contrato).
- Histórico: 1 row/`circle_results` por (kind, start, user) — crescimento linear em períodos × usuários ativos (**estimativa**).
- Sem `circle_daily_ranks`: evita O(dias × users × scopes); custo deslocado para recompute on-demand (**estimativa**).
- Amigos as_of: índice parcial `circle_friends_active_uq` + `circle_friends_as_of_idx` + helper mutual EXISTS (**estimativa** O(1) por aresta; **comprovado** local em `scripts/circle-friends-as-of-validate.sql` — ~349ms / 2k lookups com 5k arestas sintéticas).
- Trajectory Amigos: `bucket × members` com filtro as_of por bucket — custo cresce com membros do período, não com teto artificial; LIMIT 200 só no board display (**comprovado** no SQL).

## Conclusão para #36

Escala atual (usuários reais << 100k) coberta por RPCs + LIMIT 200 + cache curto (**estimativa** alinhada ao produto).  
Antes de 1M membros ativos no board/trajectory anual: materializar agregados diários **ou** restringir trajectory a membros do grafo/universo paginado — **não** bloqueia merge do redesign UI.  
Friends-as-of **não** introduz `circle_daily_ranks`; evita O(dias × users × scopes).
