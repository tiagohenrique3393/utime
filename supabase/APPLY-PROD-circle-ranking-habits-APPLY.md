# APPLY — Círculo conclusão definitiva (owner / SQL Editor)

**NÃO** aplicar da Cloud Agent. **NÃO** Cloudflare deploy até SQL verde.

## Proibido para sempre

- **Nunca** re-executar `supabase/circle.sql` ou `supabase/circle-2.sql` em produção.
  Esses arquivos recriam `circle_close_elapsed()` **sem** `utime.close_limit` e destroem o batch limit (PREFLIGHT-01 FAIL).
- Fonte canônica do close batch: `circle-friends-fix.sql` / `APPLY-PROD-circle-close-limit-FIX.sql`.
- UNIFIED-SAFE **omite** recriar `circle_close_elapsed` de propósito.

## Ordem exata (colar scripts inteiros)

0. **Backup / PITR** confirmado (fora deste repo).
1. `APPLY-PROD-circle-ranking-habits-DIAGNOSE-LOCKS.sql` — 1 linha, segundos; se `blocked_now` alto, espere.
2. Se ainda não PASS em prod: `APPLY-PROD-circle-close-limit-FIX.sql` → `APPLY-PROD-circle-close-limit-VERIFY.sql` (`verdict=PASS`).
3. `APPLY-PROD-circle-ranking-habits-PREFLIGHT-01.sql` — **bloqueante** (`close_limit_aware=true`).
4. `APPLY-PROD-circle-ranking-habits-PREFLIGHT-02.sql` — **bloqueante** (helpers).
5. Opcional: PREFLIGHT-03…10.
6. `APPLY-PROD-circle-ranking-habits-UNIFIED-SAFE.sql` (= `circle-ranking-habits.sql`) — BEGIN…COMMIT; timeouts falham alto.
7. `APPLY-PROD-circle-ranking-habits-INDEXES.sql`.
8. `APPLY-PROD-circle-ranking-habits-VERIFY.sql` — `verdict=PASS` (inclui close_elapsed close_limit-aware).
9. Smoke Premium: Ranking (2º/3º + deep) + Histórico EVOLUÇÃO.
10. Só então frontend / Cloudflare (SQL primeiro).

## Rollback

`ROLLBACK-PROD-circle-ranking-habits.sql` — restaura board friends-fix (sem second/third), drop trajectory/rank_as_of.  
**Não** desfaz o close_limit FIX (não toca `circle_close_elapsed`).

## Escalabilidade (honesto)

Payload board = top 200 ∪ nearby ±5 ∪ self. Sem load-test isolado → capacity 100k/1M = **PENDING**. Não alegar milhões de usuários sem EXPLAIN/load.
