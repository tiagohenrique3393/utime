# Permanência histórica — `circle_daily_ranks` ausente (PR #36)

**Tip analisado:** `3b6ca00`  
**Veredicto APPLY para fechar #36:** **NÃO**  
**Risco crítico documentado:** escopo **Amigos** recomputa o conjunto visível com `circle_friends` **atual** (sem janela temporal).

## O que fica congelado (permanente)

| Artefato | Fonte | Mutabilidade |
|---|---|---|
| Honors 1º/2º/3º (PÓDIOS) | `circle_results` ⋈ `circle_closures` via `circle_history` | Congelado no close; período fechado **não** reescreve scores |
| Streaks / tempo no pódio | Mesmos honors (`score > 0`, `position` 1–3) | Congelado |
| Rank no **fim** de período fechado (scope `todos`) | `circle_rank_as_of` / `circle_trajectory` path `use_frozen` | Scores de `circle_results`; `rank()` sobre o universo congelado do período |
| Membership em events | `joined_at` / `left_at` | Janela histórica nos paths de events |

## O que é recomputável (pode mudar)

| Artefato | Como | Risco |
|---|---|---|
| Buckets intermediários (SEG–DOM / S1–S4 / JAN–DEZ) | Events + `circle_day_points` + membership window | Estável se events imutáveis; **não** é honor congelado |
| Board live período aberto | Members atuais + events até hoje | Esperado mudar |
| **Scope `amigos` em qualquer path** (incl. `use_frozen`) | Filtro `EXISTS` em `circle_friends` **vivo** (PK hard-delete) | **Retrospectivo:** novo amigo entra no passado; unfriend some do passado |
| Rank amigos no fim fechado | Re-`rank()` dos `circle_results` filtrados pelos amigos **atuais** | Score congelado, **posição amigos não** |

### Evidência no contrato SQL (repo)

Em `circle_rank_as_of` (EDITOR / habits), mesmo com `use_frozen := true`, o filtro amigos é:

```sql
exists (select 1 from public.circle_friends friend
        where friend.owner_id = uid and friend.friend_id = result.user_id)
and exists (select 1 from public.circle_friends back
        where back.owner_id = result.user_id and back.friend_id = uid)
```

`circle_friends` só tem `created_at` + PK; política de delete remove a aresta — **sem `revoked_at`**. Não há como reconstruir o grafo no `as_of`.

## Implicação para o produto #36

| Aba | Scope | Permanência |
|---|---|---|
| PÓDIOS | Geral (explícito na UI) | **Sim** — honors fechados |
| CONSTÂNCIA | Trajetória `todos` + cards em `circle_history` | **Sim** para taxa/anel no contrato atual (sem amigos) |
| EVOLUÇÃO | `todos` | Fim fechado estável; intermediários recomputáveis de events |
| EVOLUÇÃO | `amigos` | **Não permanente** — muda com amizades atuais |

Ausência de `circle_daily_ranks` **não** bloqueia PÓDIOS/CONSTÂNCIA/`todos`. Bloqueio de permanência Amigos **não** se resolve com tabela diária de ranks globais — o gap é **grafo de amizade temporal**, não duplicar honors.

## Solução definitiva (≤3 passos) — NÃO EXECUTAR neste PR

Ver `APPLY-PROD-circle-friends-as-of-DRAFT.sql` (documentação only):

1. Soft-delete temporal em `circle_friends` (`revoked_at`) — sem nova tabela de ranks.
2. Helper `circle_are_friends_as_of(viewer, peer, as_of)` usando `created_at`/`revoked_at`.
3. Trocar filtros vivos em `circle_rank_as_of` / `circle_board` / `circle_trajectory` pelo helper no cutoff do bucket.

**Não** criar `circle_daily_ranks` como cópia de `circle_results`. Série diária multi-semana continua opcional futura (`APPLY-PROD-circle-historico-future-daily-series.sql`).

## Diagnóstico READ-ONLY

`DIAGNOSE-PROD-circle-friends-as-of-READ-ONLY.sql` — catálogo leve (colunas/policies/ausência de `revoked_at`).
