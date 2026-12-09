# UTime — Auditoria M3 definitiva de segurança (pré-RevenueCat)

> **Supersedido em parte por** `artifacts/auditoria-m3-final-pre-rc.md` (2026-12-09):  
> Advisor atual **0e · 38w · 9i**; avatars `avatars_public_read` endurecida no **Dashboard**;  
> VERIFY agora exige **QUAL** (não só nome); DRAFT A sync; B/C/D ainda PENDING.

**Repo:** `tiagohenrique3393/utime`  
**Tip `main` referência:** `d8d06d5` (PR #62 merged; CF SUCCESS; utime.app.br OK)  
**Branch:** `cursor/auditoria-m3-definitiva-seguranca-7c64`  
**Tip branch:** `a3ece2e`  
**Data:** 2026-12-09  
**Modo:** análise + SQLs de *proposta* apenas. **Zero** APPLY/REVOKE/DROP em produção. **Zero** RevenueCat. **Zero** mudança visual / regra de negócio de produto. **Zero** SQL destrutivo.

VERIFY paste owner (prévio): **19 checks · 13 PASS · 3 WARN · 3 INFO · 0 FAIL**  
WARNs: **S02** `circle_close_elapsed_auth` · **S03** `avatars_list_policy` · **S08** `friends_as_of_grant`

Advisor 09/12/2026 (totais owner — histórico desta rodada): **0 errors · 39 warnings · 9 suggestions = 48**  
**(Atual owner 2026-12-09 pós-Dashboard avatars: 0 · 38 · 9 — ver relatório final pré-RC.)**

---

## 0. Veredito M3

**PENDING** — inventário e DRAFTs prontos; **0 fixes aplicados em prod**.  
M3 **não fecha** até: autorização explícita APPLY A→B→C→D + VERIFY-POST PASS + re-export Advisor + (opcional) E2E.

| Contagem | Valor |
|---|---|
| Investigados (Advisor + DEFINER + RLS + prioridade) | **48 + 37 + 9 + prioridades** |
| Vulnerabilidades reais confirmadas (código) | **4** (S03 listagem; S02 close; S08 friends oracle; settle EXECUTE desnecessário) |
| Fixed em prod | **0** |
| Intentional / deny-all / gates OK | maioria DEFINER + 9 RLS |
| Limitação externa (plano Free Auth) | **1** (leaked password) |
| PASS / WARN / INFO / FAIL / BLOCKED (desta rodada) | local suite PASS; VERIFY prod paste 13/3/3/0; APPLY **BLOCKED**; E2E **BLOCKED** |

---

## 1. Matriz Advisor 48 — reconciliação

Fonte: totais owner 0/39/9 + lista consolidada (37 DEFINER + 9 RLS + leaked + bucket).  
Export Dashboard linha a linha **não** re-pedido; matriz reconstruída e classificada via SQL do repo.

**Fórmula:** 37 WARN `function_search_path_mutable` (ou similar, objetos DEFINER listados) + 1 WARN `public_bucket_allows_listing` + 1 WARN/INFO `auth_leaked_password_protection` = **39 warnings**; + 9 SUGGESTION `rls_enabled_no_policy` = **48**.

**Nota search_path:** no repo, as 37 assinaturas têm `set search_path = ''`. Se o Advisor ainda lista WARN, hipóteses: (a) lint genérico de superfície DEFINER; (b) drift prod sem `proconfig`. VERIFY S01 reporta `missing_search_path_cfg` — owner paste complementar fecha. **Não** gerar ALTER search_path cosmético só para silenciar Advisor se já `''`.

### 1.1 Linhas 1–37 — DEFINER / search_path (WARN)

Ver §2 tabela compacta (classificação SAFE | FIX REQUIRED | INTENTIONAL | BLOCKED).  
Risco real do lint search_path: **baixo** se `proconfig` confirma `search_path`; risco **operacional** é EXECUTE/grants (tratado em DRAFTs B/C/D e S02/S08).

### 1.2 Linhas 38–46 — RLS enabled, no policy (SUGGESTION)

Ver §3. Todas **INTENTIONAL deny-all** (REVOKE cliente + acesso só DEFINER/service).

### 1.3 Linha 47 — `auth_leaked_password_protection`

Limitação **Free plan** Supabase. Mitigações Free documentadas; **PENDING/INFO** até owner decidir Pro. Sem upsell automático.

### 1.4 Linha 48 — `public_bucket_allows_listing` (avatars / `avatars_public_read`)

**Vulnerabilidade confirmada** — DRAFT A. Display por URL pública **não** depende de list.

### 1.5 Colunas da matriz (todas as 48)

| id | object | alert original | risco real | evidência | fix / justificação | teste | resultado | residual |
|---|---|---|---|---|---|---|---|---|
| A01 | `challenge_sign(...)` | function_search_path_mutable* | Baixo (path `''`; auth+premium+own) | `desafios.sql` / `premium-acesso.sql` | INTENTIONAL / SAFE | unit desafios + RPC | SAFE | — |
| A02 | `challenge_checkin(uuid,text)` | idem | Baixo | idem | SAFE | unit | SAFE | — |
| A03 | `challenge_acknowledge(uuid)` | idem | Baixo | idem | SAFE | unit | SAFE | — |
| A04 | `challenge_replace(uuid)` | idem | Baixo | idem | SAFE | unit | SAFE | — |
| A05 | `challenge_state()` | idem | Baixo | chama settle interno | SAFE | unit | SAFE | — |
| A06 | `challenge_contract(uuid)` | idem | Baixo | own+premium | SAFE | unit | SAFE | — |
| A07 | `settle_challenge_contracts(timestamptz)` | idem | Médio (EXECUTE cliente desnecessário) | GRANT authenticated; cron+DEFINER callers | **FIX REQUIRED → DRAFT D** | VERIFY S12 / POST T* | FIX DRAFT | até APPLY |
| A08 | `circle_avatars(uuid[])` | idem | Baixo (auth+limit 200+membership) | `avatars.sql` | SAFE | V05/S07 | SAFE | — |
| A09 | `circle_are_friends_as_of(uuid,uuid,timestamptz)` | idem | Médio (oráculo 3º) | GRANT auth; sem auth.uid | **FIX → DRAFT C** | S08 / F* | FIX DRAFT | até APPLY |
| A10 | `circle_are_friends_as_of(uuid,uuid,date)` | idem | Médio | overload | **FIX → DRAFT C** | S08 / F* | FIX DRAFT | até APPLY |
| A11 | `circle_accept_friend(uuid)` | idem | Baixo (auth.uid) | circle SQL | SAFE | unit | SAFE | — |
| A12 | `circle_remove_friend(uuid)` | idem | Baixo | idem | SAFE | unit | SAFE | — |
| A13 | `circle_add_friend(uuid)` | idem | Baixo | idem | SAFE | unit | SAFE | — |
| A14 | `circle_decline_friend(uuid)` | idem | Baixo | idem | SAFE | unit | SAFE | — |
| A15 | `circle_search(text)` | idem | Baixo/médio (enum e-mail rate-limit) | rate 30/10min | INTENTIONAL + melhoria | manual | INTENTIONAL | enum e-mail |
| A16 | `circle_rank_as_of(...)` | idem | Baixo se premium gate prod | overlays + `utime_require_premium` | SAFE* | S09 | SAFE | confirmar prod |
| A17 | `circle_board(...)` | idem | Baixo se premium | close_limit=2 interno | SAFE* | S09 | SAFE | — |
| A18 | `circle_trajectory(...)` | idem | Baixo se premium | idem | SAFE* | unit | SAFE | — |
| A19 | `circle_state()` | idem | Baixo se premium patch | premium-acesso | SAFE* | unit | SAFE | — |
| A20 | `circle_close_elapsed()` | idem | **Alto** (fechamento massa) | GRANT auth; sem uid | **FIX → DRAFT B** | S02 | FIX DRAFT | até APPLY |
| A21 | `circle_friend_faces()` | idem | Baixo | auth | SAFE | unit | SAFE | — |
| A22 | `circle_history(text)` | idem | Baixo | auth | SAFE | unit | SAFE | — |
| A23 | `circle_ranking_habit(...)` | idem | Baixo (helper) | circle | INTENTIONAL | — | INTENTIONAL | GRANT se só interno |
| A24 | `circle_sync_habit_log()` | idem | Baixo (trigger/sync) | circle | INTENTIONAL | — | INTENTIONAL | — |
| A25 | `circle_ensure_handle(uuid)` | idem | Baixo (uid check) | circle | SAFE | — | SAFE | — |
| A26 | `circle_habit_counts(uuid)` | idem | Baixo | uid=auth | SAFE | — | SAFE | — |
| A27 | `circle_enroll()` | idem | Baixo se premium | patch | SAFE* | unit | SAFE | — |
| A28 | `circle_leave()` | idem | Baixo | auth | SAFE | unit | SAFE | — |
| A29 | `circle_protect_handle()` | idem | Baixo (trigger) | GUC | INTENTIONAL | — | INTENTIONAL | — |
| A30 | `circle_date_frozen(date)` | idem | Baixo | read closures | INTENTIONAL | — | INTENTIONAL | — |
| A31 | `profile_public(uuid)` | idem | Baixo | auth + patch premium círculo | SAFE | unit | SAFE | — |
| A32 | `profile_set_handle(text)` | idem | Baixo | auth.uid | SAFE | unit | SAFE | — |
| A33 | `profile_set_bio(text)` | idem | Baixo | auth.uid | SAFE | unit | SAFE | — |
| A34 | `profile_handle_status(text)` | idem | Baixo | auth | SAFE | unit | SAFE | — |
| A35 | `delete_own_account(...)` | idem | Baixo (own+JWT 10min) | delete-account.sql | SAFE | S06 | SAFE | — |
| A36 | `utime_my_plan()` | idem | Baixo (só sessão; repara lifetime) | premium-plan-rpc | SAFE | S05 | SAFE | — |
| A37 | `utime_ranking()` | idem | Médio/produto (lê todos display_name) | ranking.sql; gate via patch opcional | INTENTIONAL produto* | S09 | INTENTIONAL | gate premium se patch ausente |
| A38 | `account_exit_survey` | rls_enabled_no_policy | Nenhum p/ cliente | RLS+REVOKE all | INTENTIONAL deny-all | P_RLS | INTENTIONAL | — |
| A39 | `circle_closures` | idem | Nenhum | só close DEFINER | INTENTIONAL | P_RLS | INTENTIONAL | — |
| A40 | `circle_events` | idem | Nenhum | sync DEFINER | INTENTIONAL | P_RLS | INTENTIONAL | — |
| A41 | `circle_memberships` | idem | Nenhum | enroll DEFINER | INTENTIONAL | P_RLS | INTENTIONAL | — |
| A42 | `circle_personal_habits` | idem | Nenhum | DEFINER | INTENTIONAL | P_RLS | INTENTIONAL | — |
| A43 | `circle_results` | idem | Nenhum | close DEFINER | INTENTIONAL | P_RLS | INTENTIONAL | — |
| A44 | `circle_setup` | idem | Nenhum | DEFINER | INTENTIONAL | P_RLS | INTENTIONAL | — |
| A45 | `revenuecat_webhook_events` | idem | Crítico se policy frouxa | REVOKE+RLS; webhook **off** | **INTENTIONAL protect** | VERIFY RC | INTENTIONAL | não adicionar policy cliente |
| A46 | `utime_schema_migrations` | idem | Alto se writable | REVOKE+RLS | **INTENTIONAL protect** | — | INTENTIONAL | — |
| A47 | Auth project | auth_leaked_password_protection | Médio (senhas vazadas) | Free plan sem toggle HIBP | PENDING / mitigações Free | Dashboard | INFO/PENDING | Pro opcional |
| A48 | bucket `avatars` / `avatars_public_read` | public_bucket_allows_listing | **Alto** enum UUID | avatars.sql SELECT amplo | **FIX → DRAFT A** | S03 / P01–P04 | FIX DRAFT | até APPLY |

\*SAFE* = seguro *se* patch `utime_require_premium` / overlays confirmados em prod (VERIFY S09 PASS no paste esperado).

---

## 2. Inventário 37 DEFINER (compacto)

Categorias owner: desafios **7** · círculo **23** · perfil **5** · plan/ranking **2**.

| # | Assinatura | Classificação | Notas |
|---|---|---|---|
| 1 | `challenge_sign(...)` | SAFE | auth+premium+own |
| 2 | `challenge_checkin(uuid,text)` | SAFE | idem |
| 3 | `challenge_acknowledge(uuid)` | SAFE | idem |
| 4 | `challenge_replace(uuid)` | SAFE | idem |
| 5 | `challenge_state()` | SAFE | settle interno |
| 6 | `challenge_contract(uuid)` | SAFE | own |
| 7 | `settle_challenge_contracts(timestamptz)` | **FIX REQUIRED** | DRAFT D REVOKE cliente |
| 8 | `circle_avatars(uuid[])` | SAFE | limit 200 |
| 9–10 | `circle_are_friends_as_of` (2 overloads) | **FIX REQUIRED** | DRAFT C |
| 11–14 | accept/remove/add/decline_friend | SAFE | auth.uid |
| 15 | `circle_search(text)` | INTENTIONAL | rate-limit; enum e-mail residual |
| 16–18 | rank_as_of / board / trajectory | SAFE* | premium + friends helper interno |
| 19 | `circle_state()` | SAFE* | |
| 20 | `circle_close_elapsed()` | **FIX REQUIRED** | DRAFT B |
| 21–22 | friend_faces / history | SAFE | |
| 23–24 | ranking_habit / sync_habit_log | INTENTIONAL | superfície helper |
| 25–26 | ensure_handle / habit_counts | SAFE | uid |
| 27–28 | enroll / leave | SAFE* | |
| 29–30 | protect_handle / date_frozen | INTENTIONAL | trigger/helper |
| 31–34 | profile_* | SAFE | |
| 35 | `delete_own_account(...)` | SAFE | JWT fresco |
| 36 | `utime_my_plan()` | SAFE | |
| 37 | `utime_ranking()` | INTENTIONAL | ranking global; gate patch opcional |

Fora da lista de 37 (REVOKE cliente / internos): `challenge_is_premium`, lifetime helpers, `utime_require_premium`, `purge_account_exit_survey`, `handle_new_user` — **INTENTIONAL**.

---

## 3. Nove tabelas RLS sem policy

| Tabela | Conclusão | Por quê |
|---|---|---|
| `account_exit_survey` | INTENTIONAL deny-all | insert só via `delete_own_account` DEFINER; REVOKE all roles cliente |
| `circle_closures` | INTENTIONAL | escrita só `circle_close_elapsed` |
| `circle_events` | INTENTIONAL | sync DEFINER / triggers |
| `circle_memberships` | INTENTIONAL | enroll/leave DEFINER |
| `circle_personal_habits` | INTENTIONAL | DEFINER |
| `circle_results` | INTENTIONAL | close DEFINER |
| `circle_setup` | INTENTIONAL | DEFINER |
| `revenuecat_webhook_events` | **INTENTIONAL protect** | prep RC; **não** criar policy authenticated; service_role futuro |
| `utime_schema_migrations` | **INTENTIONAL protect** | controle de migração; sem acesso cliente |

**Não** desabilitar RLS para limpar Advisor. Suggestion residual aceitável.

---

## 4. Prioridades S02 / S03 / S08 + settle

### S02 — `circle_close_elapsed` → **DRAFT B** (validado)

- Evidência: GRANT authenticated; sem `auth.uid`; até 800×3 períodos.
- Callers: `circle_board` / `rank_as_of` / `trajectory` (DEFINER + premium + `close_limit=2`); cron `auth.uid` null.
- App: **não** chama RPC direta.
- DRAFT: gate premium+limit se actor≠null **e** REVOKE authenticated.
- Arquivos: `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` + ROLLBACK + VERIFY-POST.

### S03 — avatars list → **DRAFT A** (validado)

- `avatars_public_read` SELECT amplo → storage.list enumera UUIDs.
- Display: `avatarObjectUrl` → `/object/public/...` (bucket `public=true`, 524288, mime webp/jpeg/png).
- Delete account: list só pasta própria (`avatarFolderAllowed`).
- DRAFT: drop public_read; `avatars_select_own`; write own intactos; bucket público mantido.

### S08 — `circle_are_friends_as_of` → **DRAFT C** (novo)

- Oráculo entre UUIDs arbitrários; GRANT authenticated; sem viewer=auth.uid.
- Board/search usam helper via DEFINER → REVOKE cliente seguro.

### settle → **DRAFT D** (novo)

- Cliente EXECUTE não necessário; own-only se autenticado; cron global se null.
- REVOKE authenticated; preservar cron + callers desafios DEFINER.
- Durações 7/14/21/28 + legado 30: **não** alteradas por este DRAFT.

---

## 5. Pacote SQL (arquivos separados — não misturar APPLY)

| Ordem | Artefato | Tipo |
|---|---|---|
| 0a | `VERIFY-PROD-m3-security-complementar-READ-ONLY.sql` (+ S12 settle) | VERIFY prévio |
| 0b | `VERIFY-PROD-m3-definitiva-prioridades-READ-ONLY.sql` | VERIFY prévio prioridades |
| 0c | `VERIFY-PROD-avatars-security-READ-ONLY.sql` | V01–V07 (já PASS) |
| **A** | `PREPARE-PROD-avatars-list-hardening-DRAFT.sql` | APPLY DRAFT |
| A-R | `ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql` | ROLLBACK |
| A-V | `VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql` | VERIFY-POST |
| **B** | `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` | APPLY DRAFT |
| B-R | `ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql` | ROLLBACK |
| B-V | `VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` | VERIFY-POST |
| **C** | `PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql` | APPLY DRAFT |
| C-R | `ROLLBACK-PREPARE-circle-friends-as-of-revoke-DRAFT.sql` | ROLLBACK |
| C-V | `VERIFY-POST-APPLY-circle-friends-as-of-revoke-READ-ONLY.sql` | VERIFY-POST |
| **D** | `PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql` | APPLY DRAFT |
| D-R | `ROLLBACK-PREPARE-settle-challenge-contracts-revoke-DRAFT.sql` | ROLLBACK |
| D-V | `VERIFY-POST-APPLY-settle-challenge-contracts-revoke-READ-ONLY.sql` | VERIFY-POST |

**Ordem APPLY autorizada:** A → B → C → D (independentes; ordem reduz risco UX avatars primeiro).  
Cada APPLY exige **sim** explícito do owner. Textos SQL completos também no retorno ao parent / §Apêndice.

---

## 6. Free / Premium / lifetime (revalidação código)

| Controle | Evidência | Resultado |
|---|---|---|
| `utime_my_plan` | DEFINER; só `auth.uid`; repara lifetime | PASS |
| `protect_profile_plan` | INVOKER trigger; cliente não eleva/rebaixa; lifetime pin | PASS |
| `clientMayGrantPremium()` | `=== false` + testes | PASS |
| `challenge_is_premium` / desafios | REVOKE cliente; gates Premium | PASS |
| `utime_require_premium` | REVOKE; board/círculo | PASS se patch prod (S09) |
| `utime_ranking` | GRANT auth; patch premium **opcional** no `premium-acesso.sql` | INTENTIONAL / confirmar S09 ranking |
| Lifetime 2 e-mails | pin + ensure; owner 2/2 prévio | PASS (não reaberto) |
| Webhook RC | tabela prep; runtime **off** | PASS prep |

---

## 7. `delete_own_account` (caminho código — sem delete real)

- `auth.uid()` + JWT `iat` ≤10 min; limpa tabelas own; survey anonimizado; exige avatars já limpos no app; apaga `auth.users`.
- App: `avatarFolderAllowed` impede list pasta alheia.
- **Nenhum** exercício destrutivo nesta auditoria.

---

## 8. Leaked password (Free)

Toggle HIBP Auth = **Pro+**. Mitigações Free: min length Dashboard ≥8; app hoje min 6 (melhoria futura); HIBP k-anonymity client-side opcional; MFA Free.  
Status: **PENDING/INFO** — sem upgrade pago nesta missão.

---

## 9. Testes

| Suite | Resultado |
|---|---|
| `npx tsc --noEmit` | (rodar nesta branch) |
| `npx expo lint` | (rodar) |
| `npm test` | (rodar; inclui SQL static M3) |
| E2E `UTIME_E2E_*` | **BLOCKED** — secrets ausentes (`UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD`) |
| APPLY prod | **BLOCKED** — sem auth owner |

---

## 10. Checklist residual do owner

1. Colar VERIFY complementar + VERIFY prioridades (RO).  
2. Autorizar APPLY **A→B→C→D** (ou rejeitar item a item) — **expresso**.  
3. Após cada APPLY: VERIFY-POST correspondente + smoke (avatar upload/URL/círculo; board Premium; desafios state; search amigos).  
4. Re-export Advisor (esperado: bucket/list e grants caem; RLS suggestions e leaked podem permanecer).  
5. E2E Free descartável (nunca vitalícios).  
6. Decisão comercial leaked password / Pro (opcional).  
7. **Não** ativar webhook RC; **não** desligar RLS; **não** DELETE órfãos Auth.

---

## Apêndice — ficheiros SQL (referência; textos integrais no pacote `supabase/`)

Ver ficheiros listados na §5. O retorno ao parent inclui **texto completo** de cada VERIFY/DRAFT/ROLLBACK/VERIFY-POST para exibição ao usuário.
