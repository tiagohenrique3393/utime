# Permanência histórica — friends-as-of (PR #36)

**Pacote SQL:** `APPLY-PROD-circle-friends-as-of-01/02/03-*.sql` (ou monolítico `APPLY-PROD-circle-friends-as-of.sql`)  
**Veredicto APPLY em produção neste agente:** **NÃO executado** (owner only)  
**Risco crítico resolvido no contrato do repo:** escopo **Amigos** deixa de filtrar `circle_friends` vivo nas RPCs.

## O que fica congelado (permanente)

| Artefato | Fonte | Mutabilidade |
|---|---|---|
| Honors 1º/2º/3º (PÓDIOS) | `circle_results` ⋈ `circle_closures` via `circle_history` | Congelado no close; período fechado **não** reescreve scores |
| Streaks / tempo no pódio | Mesmos honors (`score > 0`, `position` 1–3) | Congelado |
| Rank no **fim** de período fechado (scope `todos`) | `circle_rank_as_of` / `circle_trajectory` path `use_frozen` | Scores de `circle_results`; `rank()` sobre o universo congelado |
| Rank no **fim** de período fechado (scope `amigos`) **após APPLY friends-as-of** | Mesmo path + `circle_are_friends_as_of(..., cutoff)` | Posição Amigos estável p/ arestas com histórico temporal |
| Membership em events | `joined_at` / `left_at` | Janela histórica nos paths de events |

## O que é recomputável (pode mudar)

| Artefato | Como | Risco |
|---|---|---|
| Buckets intermediários (SEG–DOM / S1–S4 / JAN–DEZ) `todos` | Events + `circle_day_points` + membership | Estável se events imutáveis |
| Board live período aberto | Members atuais + events até hoje + amigos as_of hoje | Esperado mudar |
| Scope `amigos` **antes** do APPLY | EXISTS vivo em `circle_friends` | Retrospectivo |
| Scope `amigos` **após** APPLY | Helper as_of por cutoff/bucket | Estável daí em diante |

## Backfill honesto (não inventar arestas)

| Situação | Recuperável? |
|---|---|
| Aresta **ativa** no momento do APPLY | Sim — `created_at` atual = bound inferior conhecido |
| Aresta **hard-deleted** antes do APPLY | **Não** — sem backup/WAL externo |
| Unfriend **após** APPLY | Sim — `revoked_at`; intervalos anteriores preservados (multi-edge `edge_id`) |
| Re-friend **após** APPLY | Sim — novo intervalo; o anterior permanece com `revoked_at` |
| `delete_account` | Hard-delete proposital (privacidade); remove arestas do usuário |

## Solução definitiva (≤3 blocos) — owner aplica em prod

1. **BLOCO 1** — `revoked_at` + `edge_id` (PK multi-edge) + índices + revoke DELETE autenticado  
2. **BLOCO 2** — `circle_are_friends_as_of(uuid,uuid,timestamptz|date)` + accept/remove/add soft  
3. **BLOCO 3** — `circle_rank_as_of` / `circle_board` / `circle_trajectory` usam helper (Amigos only)

**Não** cria `circle_daily_ranks`. PÓDIOS/CONSTÂNCIA/`todos` não dependem deste APPLY.

## Diagnóstico / verify / rollback

- Pré: `DIAGNOSE-PROD-circle-friends-as-of-READ-ONLY.sql`
- APPLY: `APPLY-PROD-circle-friends-as-of-01-schema.sql` → `-02-helper-rpc.sql` → `-03-board-rpc.sql` (ou monolítico)
- Pós: `VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql`
- Rollback: `ROLLBACK-PROD-circle-friends-as-of.sql`
- DRAFT antigo: `APPLY-PROD-circle-friends-as-of-DRAFT.sql` → ponteiro superseded

## Implicação produto #36

| Aba | Scope | Permanência pós-APPLY (contrato) |
|---|---|---|
| PÓDIOS | Geral | **Sim** — honors fechados |
| CONSTÂNCIA | `todos` | **Sim** no contrato atual |
| EVOLUÇÃO | `todos` | Fim fechado estável |
| EVOLUÇÃO | `amigos` | **Sim from-now-on** (histórico de arestas apagadas antes = irrecuperável) |
