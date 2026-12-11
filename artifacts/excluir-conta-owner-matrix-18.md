# UTime — Exclusão de conta PR #69 — matriz owner (§18)

**Branch tip (após VERIFY unificado):** ver `git log -1` na branch `cursor/excluir-conta-definitiva-7c64`  
**PR:** https://github.com/tiagohenrique3393/utime/pull/69  
**Visual:** APPROVED — sem mudança de layout/fonts/cores/copy SuccessStep neste passo.

## Causa (simples)

Ao excluir a conta, o servidor apaga **todo** o histórico em `habit_day_logs` / `hydration_days`.  
Um trigger de “dia fechado” impede apagar dias que não são hoje → erro `closed day` → a exclusão **inteira** desfaz → a conta **continua existindo**.  
O app mostrava a mensagem genérica “Não foi possível confirmar a exclusão…”.

## Matriz VERIFY BEFORE (prod)

| ID | Esperado antes do APPLY | Status evidência owner |
|---|---|---|
| V01 triggers habit_day_logs | PASS | **PENDING** (cole a query unificada; editor mostrou só a última linha antes) |
| V02 triggers hydration_days | PASS | **PENDING** |
| V03 reject sem purge flag | WARN (bug_present) | **PENDING** |
| V04 delete_own_account sem purge flag | WARN (bug_present) | **PENDING** |
| V05 delete ainda apaga habit_day_logs | PASS | **PASS** (owner: true) |

Causa raiz **mantém-se** com código + **V05 PASS**: o caminho de exclusão ainda deleta `habit_day_logs`; com triggers de dia fechado (constancy) isso aborta em contas com histórico.

## Matriz entrega

| Item | Status |
|---|---|
| UI / fidelidade visual | **PASS** (owner APPROVED) |
| Caminho cliente JWT fresco / sem EXCLUIR no fluxo normal | **PASS** (código) |
| Mapeamento cliente `closed day` | **PASS** (código + testes) |
| Canônicos `delete-account.sql` + `constancy-day-lock.sql` com purge flag | **PASS** (repo) |
| Pacote VERIFY-BEFORE unificado V01–V05 | **PASS** (repo) |
| Pacote APPLY / VERIFY-AFTER / ROLLBACK | **PASS** (repo; drafts) |
| APPLY em produção | **BLOCKED** — aguarda VERIFY unificado + `SIM APPLY` do owner |
| Reteste exclusão real disposable | **BLOCKED** — após APPLY |
| E2E `UTIME_E2E_*` | **BLOCKED** — secrets ausentes |
| Conta do teste falho do owner | **LIKELY EXISTS** (transação abortada) |
| Merge PR #69 | **NÃO** (owner) |
| RevenueCat / A-B-C-D / outras features | **N/A** (fora de escopo) |

## Preview / Supabase

Preview Cloudflare do tip usa o mesmo projeto Supabase de produção (URL/key canônicas no cliente).  
**Exclusão no preview afeta dados reais de prod** — só conta Free disposable.

## SuccessStep (preservado)

- Título: CONTA EXCLUÍDA  
- Body: Sua conta foi excluída. Caso decida voltar, você poderá iniciar uma nova jornada no UTime.  
- Botão: VOLTAR AO INÍCIO  
