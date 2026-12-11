# UTime — Exclusão de conta (redesenho + correção definitiva)

**Branch:** `cursor/excluir-conta-definitiva-7c64`  
**Base:** `main` @ `ef1d09a`  
**PR:** https://github.com/tiagohenrique3393/utime/pull/69  
**Tip:** `715ae57` (+ commits de docs pós-APPLY)  
**Visual:** APPROVED — sem mudança UI neste passo.

## Status produção (owner)

| Evento | Quando | Resultado |
|---|---|---|
| APPLY `APPLY-PROD-delete-account-closed-day.sql` | **17h40** | **Success** |
| VERIFY AFTER A01–A07 | **17h43** | **7 PASS / 0 WARN / 0 FAIL** |

**Correção: APPLIED + estruturalmente VALIDATED.**  
Não re-APPLY · não ROLLBACK · merge #69 ainda **aguarda** exclusão real disposable PASS + `SIM` do owner.

## §18 Matriz PASS / PENDING / BLOCKED

| Item | Status | Evidência |
|---|---|---|
| UI / fidelidade visual | **PASS** | Owner APPROVED |
| SuccessStep copy | **PASS** | CONTA EXCLUÍDA + body canônico |
| Cliente JWT fresco / sem EXCLUIR no fluxo normal | **PASS** | código + testes |
| Cliente mapeia `closed day` | **PASS** | `deletionOutcome` → `closed_day` |
| Canônicos + charts APPLY c/ purge | **PASS** | repo tip |
| VERIFY-BEFORE unificado V01–V05 | **PASS** | repo |
| APPLY em produção | **APPLIED** | owner 17h40 Success |
| VERIFY AFTER A01–A07 | **VALIDATED** | owner 17h43: 7 PASS |
| Anti-bypass GUC (código + VERIFY B01–B06) | **PASS** (código); VERIFY opcional owner | ver `excluir-conta-anti-bypass.md` |
| Exclusão real disposable pós-APPLY | **BLOCKED** | aguarda reteste Free disposable |
| E2E `UTIME_E2E_*` | **BLOCKED** | secrets ausentes |
| Merge PR #69 | **NÃO** | owner após real delete PASS + SIM |
| RevenueCat / A-B-C-D / ROLLBACK | **N/A** | fora de escopo |

**Não declarar exclusão real PASS** sem reteste disposable.

## Causa raiz (resolvida em prod)

`delete_own_account` apagava histórico → trigger `closed day` abortava a transação → conta permanecia.  
Fix: `set_config('utime.allow_account_purge','1', true)` (is_local) dentro do DEFINER + trigger libera só DELETE com flag.

## Anti-bypass (resumo)

- Flag só no ramo **DELETE** do trigger; INSERT/UPDATE de dia fechado seguem bloqueados.
- `is_local=true` → some no fim da transação do RPC.
- Cliente PostgREST não encadeia `set_config` + DML arbitrário.
- Sem RPC pública só para setar o GUC.
- Detalhe + VERIFY READ-ONLY: `artifacts/excluir-conta-anti-bypass.md`, `supabase/VERIFY-PROD-delete-account-purge-anti-bypass-READ-ONLY.sql`.

## Preview / prod

Preview tip: ver comentário Cloudflare no PR #69 (Workers Builds success).  
Supabase: **prod** (`svsxqpejzqejcvlshost`). **Só Free disposable. Nunca vitalícios.**

## Reteste manual (obrigatório antes do merge)

1. Conta **Free disposable** (nunca lifetime).
2. Preferir ≥1 log/check-in em dia **anterior**.
3. Preview tip → login → Perfil → Excluir conta → motivo opcional → **EXCLUIR MINHA CONTA** → **SIM**.
4. Esperado: **CONTA EXCLUÍDA** → **VOLTAR AO INÍCIO**.
5. Logout implícito; tentar login com o **mesmo e-mail** → deve falhar / pedir cadastro novo.
6. Re-cadastrar o **mesmo e-mail** Free → conta limpa (sem histórico antigo).
7. Se falhar: capturar mensagem; **não** re-APPLY / **não** ROLLBACK; reportar.

## Qualidade (local)

| Check | Resultado |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npx expo lint` | PASS |
| `npm test` | PASS |
| Cloudflare Workers tip | success @ tip |
| Exclusão real disposable | **BLOCKED** até owner |
