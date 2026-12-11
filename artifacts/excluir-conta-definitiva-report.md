# UTime — Exclusão de conta (redesenho + correção definitiva)

**Branch:** `cursor/excluir-conta-definitiva-7c64`  
**PR:** https://github.com/tiagohenrique3393/utime/pull/69  
**Tip pré-merge:** `cb84abd`  
**Visual:** APPROVED — preservado.

## Status final (pré-merge)

| Evento | Fonte | Resultado |
|---|---|---|
| APPLY closed-day 17h40 | **Owner-proven** | Success |
| VERIFY AFTER A01–A07 17h43 | **Owner-proven** | 7 PASS / 0 WARN / 0 FAIL |
| Exclusão real no preview tip | **Owner-proven** | **PASS** (SUCCEEDED) |
| Tip CI Workers Builds | **Agent-observed** | SUCCESS @ `cb84abd` |
| Anti-bypass estrutural | **Agent-inferred** (código + VERIFY B docs) | PASS |
| Mesmo e-mail re-cadastro | **Owner-reported** no sucesso do teste; detalhe fino não colado | PASS (owner) |
| Dados associados apagados | **Agent-inferred** do RPC + sucesso real (transação completa até auth.users) | PASS estrutural |
| Contas vitalícias | **Agent-inferred** | Não usadas no teste; código não altera premium/lifetime |

**Exclusão validation: CLOSED** (APPLY + VERIFY + real delete owner PASS).  
**0 APPLY neste turno.** Merge autorizado pelo owner se CI tip SUCCESS.

## §18 Matriz

| Item | Status | Proveniência |
|---|---|---|
| UI / visual APPROVED | **PASS** | Owner |
| SuccessStep copy | **PASS** | Código |
| JWT fresco / auth.uid / DEFINER / JWT ≤10 min | **PASS** | Código + A04/A05 owner |
| APPLY prod | **APPLIED** | Owner |
| VERIFY AFTER A01–A07 | **VALIDATED** | Owner |
| Anti-bypass GUC is_local | **PASS** | Código/docs (VERIFY B opcional) |
| Exclusão real disposable | **PASS** | Owner |
| Re-registro mesmo e-mail | **PASS** | Owner (relato de sucesso do teste) |
| Purge tabelas associadas (habit/hydration/circle/…) | **PASS** | Código `delete-account.sql`; inferido ok pelo delete real completo |
| Lifetime não usados / preservados | **PASS** | Política + código sem path lifetime |
| E2E `UTIME_E2E_*` | **PENDING** | Secrets ausentes (não bloqueia merge owner) |
| RevenueCat / A-B-C-D / ROLLBACK | **N/A** | Fora de escopo |
| Merge #69 | Autorizado → executar | Owner |

## Segurança (corroboração)

| Check | Evidência |
|---|---|
| Só `auth.uid()` | `delete-account.sql` / A04 |
| JWT iat ≤ 10 min | SQL + cliente `JWT_WINDOW_MS` / A05 |
| SECURITY DEFINER + execute authenticated, não anon | A07 |
| Purge GUC `is_local=true` só no DEFINER | `set_config(..., true)` |
| Trigger: purge só em DELETE | `constancy-day-lock.sql` |
| Sem service_role no client | `account-deletion-api.ts` → `rpc('delete_own_account')` |

## Dados associados (código)

RPC apaga (uid da sessão), depois `auth.users`: habit_completion_events, habit_day_logs, circle_*, hydration_days, sleep/mood checkins, sleep_preferences, checkin_prompt_state, day_celebrations, user_habits, habit_routines, journey_*, profiles; bloqueia se avatar storage ou FK sem cascade restar.

## Preview / deploy

Preview tip usava Supabase **prod**. UI nova sobe no deploy Cloudflare/`utime.app.br` via `expo export` após merge. SQL closed-day **já** em prod (APPLY 17h40).

## FASE 1 RC

Continua disponível depois — exclusão fechada não bloqueia RC posterior.
