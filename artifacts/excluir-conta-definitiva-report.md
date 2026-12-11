# UTime — Exclusão de conta (redesenho + correção definitiva)

**Branch:** `cursor/excluir-conta-definitiva-7c64`  
**Base:** `main` @ `ef1d09a`  
**PR:** https://github.com/tiagohenrique3393/utime/pull/69  
**Data:** 2026-12-11  
**Visual:** APPROVED — zero mudança UI/layout/font/cor/copy neste passo.

## §18 Matriz PASS / PENDING / BLOCKED

| Item | Status | Evidência |
|---|---|---|
| UI / fidelidade visual | **PASS** | Owner APPROVED |
| SuccessStep copy | **PASS** | CONTA EXCLUÍDA + body canônico |
| Cliente JWT fresco / sem EXCLUIR no fluxo normal | **PASS** | código + testes |
| Cliente mapeia `closed day` | **PASS** | `deletionOutcome` → `closed_day` |
| Canônicos `delete-account.sql` + `constancy-day-lock.sql` c/ purge | **PASS** | repo tip |
| Charts APPLY não reintroduz bug (purge set_config) | **PASS** | repo tip |
| VERIFY-BEFORE unificado V01–V05 | **PASS** | repo tip |
| APPLY / VERIFY-AFTER / ROLLBACK drafts | **PASS** | repo tip |
| V01 triggers habit_day_logs | **PENDING** | owner cola query unificada |
| V02 triggers hydration_days | **PENDING** | owner cola query unificada |
| V03 reject sem purge | **PENDING** (esperado WARN) | owner cola query unificada |
| V04 delete_own_account sem purge | **PENDING** (esperado WARN) | owner cola query unificada |
| V05 delete apaga habit_day_logs | **PASS** | owner: true |
| APPLY em produção | **BLOCKED** | aguarda VERIFY + `SIM APPLY` |
| Exclusão real disposable pós-APPLY | **BLOCKED** | sem APPLY ainda |
| E2E `UTIME_E2E_*` | **BLOCKED** | secrets ausentes |
| Conta do teste falho do owner | **LIKELY EXISTS** | transação abortada |
| Merge PR #69 | **NÃO** | owner |
| RevenueCat / A-B-C-D / ROLLBACK | **N/A** | fora de escopo |

**Não declarar exclusão real PASS** sem APPLY + reteste disposable.

## Causa raiz (SIM falhou)

Mensagem: “Não foi possível confirmar a exclusão…” = unknown/failed.

1. `delete_own_account` apaga **todo** `habit_day_logs` / `hydration_days`.
2. Triggers `*_closed_day` → `utime_reject_closed_day` → `raise exception 'closed day'` se dia ≠ hoje.
3. Transação aborta → conta permanece.
4. Comprovado por código + **V05 PASS** (função ainda deleta habit_day_logs). V01–V04 PENDING até paste unificado; causa **mantém-se**.

## Correção (repo — NÃO APPLY sem SIM)

| Arquivo | Papel |
|---|---|
| `supabase/constancy-day-lock.sql` | trigger permite DELETE se `utime.allow_account_purge=1` |
| `supabase/delete-account.sql` | `set_config` no início dos deletes |
| `APPLY-PROD-delete-account-closed-day.sql` | APPLY tip-ready |
| `VERIFY-BEFORE-...` (UNION ALL V01–V05) | VERIFY before |
| `VERIFY-AFTER-...` (UNION ALL A01–A07) | VERIFY after |
| `ROLLBACK-PROD-...` | rollback tip-ready (não executar) |
| `account-deletion.ts` + api | mapeia closed day (sem mudar visual) |

## Preview / prod

Preview Cloudflare usa Supabase prod (`svsxqpejzqejcvlshost`). Exclusão no preview = dados reais. **Só Free disposable. Nunca vitalícios.**

## Qualidade (local tip)

| Check | Resultado |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npx expo lint` | PASS |
| `npm test` | PASS |
| Cloudflare Workers build | ver check no tip SHA |
| E2E | BLOCKED |

## Reteste manual AFTER APPLY (disposable Free only)

1. Criar conta Free nova (ou disposable sem valor).
2. Gerar ≥1 check-in/log em dia **anterior** (ou usar conta com histórico).
3. Preview tip → Perfil → Excluir conta → SIM.
4. Esperado: **CONTA EXCLUÍDA**; login com mesmo e-mail falha / Auth Users sem o uid.
5. Se falhar: capturar mensagem exata; não re-APPLY; abrir VERIFY-AFTER.

## Ordem owner SQL

1. Colar VERIFY-BEFORE unificado → enviar 5 linhas.
2. Se V03/V04 = WARN (bug_present): responder **`SIM APPLY`**.
3. Só então APPLY → VERIFY-AFTER → reteste disposable.
