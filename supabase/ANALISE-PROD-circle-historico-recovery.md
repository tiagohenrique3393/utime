# Análise definitiva — recuperação histórica do Círculo (PR #36)

**Data:** 2026-12-03  
**Base:** diagnose READ-ONLY em produção + defs no repo (`circle.sql`, `circle-ranking-habits.sql`, APPLY EDITOR).  
**Veredicto APPLY:** **NÃO** — redesenho PÓDIOS / CONSTÂNCIA / EVOLUÇÃO reutiliza RPCs existentes.

## Fontes oficiais (produção confirmou presença)

| RPC / tabela | Papel |
|---|---|
| `circle_history(kind)` | Honors congelados (`circle_results` ⋈ `circle_closures`) — pódios definitivos |
| `circle_trajectory(kind, start, scope)` | Ranks cumulativos **dentro de um período** (SEG–DOM / S1–S4 / JAN–DEZ) |
| `circle_rank_as_of(kind, start, as_of, scope)` | Rank pontual; fim de período fechado → frozen; intermediário → events |
| `circle_board(kind, start, scope)` | Board live / fechado + close_limit |
| `circle_state()` | `joined_at` (pré-entrada / elegibilidade UI) |
| `circle_events` + memberships | Reconstrução on-demand (scoring, leave, participação) |
| `circle_daily_ranks` | **Ausente** — **não obrigatório** para o contrato UI atual |

## O que se recupera com precisão **hoje**

| Necessidade | Precisão | Como |
|---|---|---|
| Rank semanal no fim de cada dia (período pedido) | Sim | `circle_trajectory('semana', start)` ou `circle_rank_as_of` dia a dia; fim fechado = frozen |
| Rank mensal no fim de S1–S4 (mês pedido) | Sim | `circle_trajectory('mes', month_start)` — **não** é substitute de honors semanais |
| Rank anual no fim de cada mês (ano pedido) | Sim | `circle_trajectory('ano', year_start)` |
| Elegibilidade histórica / pré-entrada | Sim (UI) | `joined_at` + estados `prejoin` / `unknown` (nunca vermelho por falta de dado) |
| Sequências consecutivas no pódio | Sim | `circle_history` fechado (`currentPodiumStreak` / `bestPodiumStreak`) |
| % de constância | Sim | `podium\|miss ÷ elegíveis`; denom 0 → `SEM HISTÓRICO` |
| Comparativos de evolução | Sim | Trajetória intra-período + board live vs board do período anterior (mesmo scope) |
| Totais 1º/2º/3º | Sim | Honors fechados com `score > 0` (amostra prod: 18 semanais / 5 mensais; anual vazio = esperado) |

Regras preservadas na reconstrução: `circle_day_points`, membership window (`joined_at`/`left_at`), `rank()` (empates), período fechado não reescreve `circle_results`, Premium gate, `close_limit`, America/Sao_Paulo.

## Gaps honestos (não inventar dados)

1. **Série diária multi-semana “arquivo”** — sem storage; UI usa só o período corrente no anel. Passado sob demanda via RPC (custo alto se N semanas em loop) → **não** criar tabela neste PR.
2. **Arquivo S1–S4 de meses passados** — RPC já aceita `period_start` passado. **Client (PR #36):** navegação ◀/▶ em CONSTÂNCIA/EVOLUÇÃO reutiliza `circle_trajectory`/`circle_board` no período selecionado (sem tabela nova). Cards de sequência (streak/tempo) continuam em `circle_history` (honors fechados), não S-buckets inventados.
3. **score 0 → rank 1 entre zeros** — `circle_ranking-habits` / trajectory já nulifica score≤0 em buckets intermediários; **client** aplica `verifiedRank` também no board live / VS. Patch `APPLY-PROD-circle-trajectory-score0-null-rank.sql` permanece **opcional**.
4. **Honors por scope amigos** — pódios/constância = honors **pessoais** (`circle_history` sem scope); UI de PÓDIOS deixa isso explícito. Trajetória/evolução respeitam `todos|amigos` (intencional — não há honors amigos no contrato).
5. **Histórico anual fechado** — vazio em prod até fechar o ano (esperado).

## Por que `circle_daily_ranks` NÃO é mandatório

- Constância / Evolução do redesign operam no **período corrente** (trajectory) + **honors fechados** (history).
- Reconstrução via events + frozen end é **precisa** (scope `todos`) e preserva scoring/leave/ties.
- Tabela diária só faria sentido como cache multi-semana escalável — produto futuro; esboço em `APPLY-PROD-circle-historico-future-daily-series.sql` (**documentação only**).

## Permanência Amigos (gap real — ver ANALISE permanence)

- `circle_friends` é grafo **vivo** (hard DELETE; sem `revoked_at`).
- Mesmo no path `use_frozen`, scope `amigos` refiltra `circle_results` com amigos **atuais** e re-`rank()`.
- **PÓDIOS** (honors Gerais) e **CONSTÂNCIA** (`todos`) permanecem corretos sem `circle_daily_ranks`.
- **EVOLUÇÃO Amigos** pode mudar retrospectivamente quando amizades mudam.
- Solução sem duplicar ranks: soft-delete + multi-edge + `circle_are_friends_as_of` — `APPLY-PROD-circle-friends-as-of.sql` (blocos 1→2→3; **NÃO executado por este agente**; owner only). DRAFT superseded.
- Diagnose: `DIAGNOSE-PROD-circle-friends-as-of-READ-ONLY.sql`.

## Custo / cache (client)

- Não chamar `circle_trajectory` nem boards de comparativo em toda abertura da aba PÓDIOS.
- History + trajectory + board: cache curto 30s em memória (`circle-api`).
- Evolução: board do período (+ anterior) **no mesmo scope**; navegação passada reusa as mesmas RPCs (sem N semanas em loop cego).
- `close_limit=2` permanece; nunca loopar `circle_close_elapsed` em diagnose.
- Escala: board já pagina topo/nearby/eu (LIMIT 200); sem teto artificial de participantes no universo rankeado.

## SQL APPLY para este PR?

| Passo | Obrigatório? | Arquivo |
|---|---|---|
| Redesign UI / integração | — | Client only |
| score0 → null no backend | **Opcional** | `APPLY-PROD-circle-trajectory-score0-null-rank.sql` |
| Tabela `circle_daily_ranks` | **Não** | future-daily-series (não aplicar) |

**Conclusão:** **NÃO** executar APPLY em produção para fechar o PR #36. Owner só cola diagnose / patches opcionais se quiser alinhamento backend score0.

## Matemática client ↔ contrato (validação de código)

| Regra | Client | SQL / honors |
|---|---|---|
| Constância % | `podium / (podium\|miss)`; denom 0 → null | Unidades fechadas avaliáveis; provisório/future/prejoin/unknown fora |
| Troféus | `score > 0` e position 1–3 | `circle_results` honors; UI PÓDIOS filtra igual |
| Empates | `rank()` (não dense) no SQL; client mostra position | Contrato `rank() over (order by score desc)` |
| Evolução delta | `anterior − atual` (menor = melhor) | Board VS mesmo scope; trajectory intra-período |
| score ≤ 0 | `verifiedRank` → null | Path frozen mantém score; client nulifica rank |
| Scope Amigos | Mesma math; fetch com `scope` | Grafo vivo — ver permanence.md |
