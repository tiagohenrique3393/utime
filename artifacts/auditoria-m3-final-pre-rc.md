# UTime — Auditoria M3 final pré-RevenueCat (fechamento #67 · 2026-12-11)

**Repo:** `tiagohenrique3393/utime`  
**`origin/main` tip:** `b7ee41c` (merge PR **#67** — Advisor 34 + FASE 1 GO)  
**Antecessor:** `3567d1a` (PR **#66** tip sync B/C/D)  
**Modo:** estágio de security-review **ENCERRADO**. **Zero** APPLY / ROLLBACK / feature. **Zero** mudança visual / math / lifetime.

### Encerramento security-review (pós-merge #67)

| Item | Estado |
|---|---|
| PR #67 | **MERGED** (docs only: relatório + checklist) |
| CF build command | `npx expo export --platform web` — **sem** SQL |
| A–D tip | REVOKE cliente close/friends/settle; B body premium+`close_limit` |
| Advisor | **FEITO** 0/34/9 (não revalidar como PASS funcional) |
| **FASE 1 RC sandbox** | **GO — pode iniciar** |
| FASE 2 / 3 | Ainda gated (validação RC · lojas/legal) |

### Testes manuais — **NÃO aprovados** (`PENDING_MANUAL`)

| # | Teste | Status | Nota |
|---|---|---|---|
| 1 | Security Advisor export | **FEITO** (paste 0/34/9) | Não é smoke app |
| 2 | E2E Free (`UTIME_E2E_*` + `npm run e2e:auth`) | **PENDING_MANUAL** | Sem secrets; **não** PASS |
| 3 | Smoke Premium (board / amigos / desafios) | **PENDING_MANUAL** | Owner; **não** aprovado |
| 4 | Cron Dashboard (`circle-close-*`, settle) | **PENDING_MANUAL** | Agente sem ACL cron.job |
| 5 | Lifetime login opcional (Tiago/Francine) | **PENDING_MANUAL** | **não** aprovado nesta etapa |
| 6 | 9 RLS export linha a linha | Opcional / pendente paste | deny-all ACCEPTED prévio |

## Status consolidado A–D (prod owner)

| Pacote | Prod | VERIFY | Reaplicar? |
|---|---|---|---|
| **A** avatars | **ACCEPTED** Dashboard | QUAL / listing ausente | **Não** |
| **B** `circle_close_elapsed` | **APPLIED** | 5 PASS / 1 WARN / 0 FAIL | **Não** |
| **C** `circle_are_friends_as_of` ×2 | **APPLIED** | F01–F03 PASS | **Não** |
| **D** `settle_challenge_contracts` | **APPLIED** | T01–T03 PASS | **Não** |
| **B+C+D** | — | **11 PASS / 1 WARN / 0 FAIL** | — |

**Parecer trifásico:** **§14** — **FASE 1 = GO** iniciar RC **sandbox**.

### Advisor Security (owner paste **2026-12-11**) — **CONFIRMADO**

| Métrica | 2026-12-09 | 2026-12-11 | Delta |
|---|---|---|---|
| Errors | 0 | **0** | — |
| Warnings | **38** | **34** | **−4** |
| Suggestions | 9 | **9** | — |
| Health Advisor | — | **0/0/0** | — |

**Composição 34 warnings (owner):** **33** = SECURITY DEFINER executable by `authenticated` · **1** = leaked password protection.  
**Owner:** funções B/C/D **não** aparecem mais nos alertas — alinhado ao delta.

**Inferência vs paste (explícito):** o paste deu **contagens + categorias**, não a lista nominal das 33. Nomes abaixo = **reconstrução** da matriz prévia A01–A37 **menos** A07/A09/A10/A20 (`settle`, `friends_as_of`×2, `close_elapsed`) = **33** funções + leaked = **34**. Confere com 38→34.

**9 suggestions RLS:** paste detalhado **ainda pendente**; classificação prévia **ACCEPTED deny-all** mantida (lista §5).

---

## Timeline owner prod (2026-12-10) — pacote B → **APPLIED + VALIDATED**

| Hora (owner) | Ação | Resultado |
|---|---|---|
| pré | VERIFY BEFORE B/C/D | **14 PASS · 5 WARN · 0 FAIL**; B05 WARN justificado |
| ~17h01 | APPLY B | VERIFY AFTER inicial: **5 PASS · 1 WARN** |
| ~17h03 | ROLLBACK B (**engano**) | grant + body gate revertidos → C02/C03 FAIL |
| **17h15** | **Re-APPLY B** | Success (owner) |
| **17h22** | **VERIFY AFTER B** | **C01–C04 PASS · C05 WARN · C06 PASS** = **5 PASS / 1 WARN / 0 FAIL** |

### Veredito pacote B

| Campo | Valor |
|---|---|
| Status | **APPLIED + estruturalmente VALIDATED** |
| Re-APPLY? | **NÃO** — hardening fechado |
| ROLLBACK? | **NÃO EXECUTAR** |
| Próximo gate | **fechado** — não reaplicar |

---

## Timeline owner prod — pacote C (friendship) → **APPLIED + VALIDATED**

| Hora (owner) | Ação | Resultado |
|---|---|---|
| **17h28** | **APPLY C** | Success — REVOKE EXECUTE nos 2 overloads `circle_are_friends_as_of` |
| **17h30** | **VERIFY AFTER C** | **F01 PASS · F02 PASS · F03 PASS** = **3 PASS / 0 WARN / 0 FAIL** |

### Veredito pacote C

| Campo | Valor |
|---|---|
| Status | **APPLIED + estruturalmente VALIDATED** |
| Re-APPLY A/B/C/D? | **NÃO** |
| ROLLBACK? | **NÃO EXECUTAR** |
| Próximo gate | **fechado** — D também APPLIED |

| Row AFTER-C (17h30) | Verdict | Nota |
|---|---|---|
| F01_helpers_present | **PASS** | ambos overloads `(uuid,uuid,timestamptz)` + `(uuid,uuid,date)` |
| F02_no_client_execute | **PASS** | `auth_ts=false` · `auth_day=false` · `anon_ts=false` — **sem EXECUTE cliente** |
| F03_board_still_uses_helper | **PASS** | board DEFINER ainda referencia helper |

### Permissões efetivas + path funcional (pós-C)

**Grants (F02):** authenticated e anon **sem** EXECUTE nos dois overloads → RPC direta oráculo de amizade **fechada**.

**Callers intactos (repo + F03):**
- `circle_board` / `circle_search` / `circle_rank_as_of` / `circle_trajectory` (SECURITY DEFINER) chamam o helper internamente — **não** precisam de GRANT no papel `authenticated`.
- Cliente (`src/lib/circle-api.ts`): `rpc('circle_board')`, `rpc('circle_search')`, friend add/accept/remove — **zero** `rpc('circle_are_friends_as_of')`.

**E2E autenticado:** **BLOCKED** — `UTIME_E2E_*` ausente. Sem inventar credenciais.

**Checklist smoke manual pós-C (owner):**

| # | Ação | Esperado |
|---|---|---|
| 1 | Login Premium/lifetime | OK |
| 2 | Círculo → buscar amigos (`circle_search`) | resultados OK |
| 3 | Pedido / aceitar / lista amigos | OK via mutators DEFINER |
| 4 | Board escopo **amigos** | ranking OK (helper via DEFINER) |
| 5 | RPC direta `circle_are_friends_as_of` com JWT | deve **falhar** (permission) |

**Nomenclatura:** rows **C01–C06** = VERIFY AFTER **pacote B** (`VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql`). Pacote friendship usa **F01–F03** no VERIFY-POST friends.

| Row AFTER-B (17h22) | Verdict | Nota |
|---|---|---|
| C01_present | **PASS** | função presente |
| C02_no_client_execute | **PASS** | sem EXECUTE cliente |
| C03_auth_premium_gate_in_body | **PASS** | uid + premium + limit 2 |
| C04_board_still_gates_close | **PASS** | board + close_limit |
| C05_rank_still_gates_close | **WARN** | design tip — justificado |
| C06_trajectory_still_gates_close | **PASS** | traj + close_limit |

### Smoke funcional + cron (evidência repo; E2E BLOCKED)

**Ranking Premium pós-B (código + SQL tip):**
- Cliente (`src/lib/circle-api.ts`): só `rpc('circle_board')` / `rpc('circle_trajectory')` — **zero** `rpc('circle_close_elapsed')`.
- `circle_board` / `circle_trajectory` (DEFINER, tip ranking-habits / friends-fix): `utime_require_premium` → `set_config('utime.close_limit','2',true)` → `perform circle_close_elapsed()` — path autenticado limitado a 2 períodos; gate Premium no close cobre residual.
- VERIFY AFTER B **C04/C06 PASS** confirma esses callers intactos em prod.

**pg_cron (repo `supabase/circle.sql`):**
- Jobs `circle-close-brasilia` (`0 3 * * *`) + `circle-close-brasilia-retry` (`5 3 * * *`) → `select public.circle_close_elapsed()`.
- Cron/SQL Editor: `auth.uid()` **null** → ramo sem limite (intencional). APPLY B **não** altera schedules.
- VERIFY BEFORE B07 + AFTER C04/C06: fechamento UI + path cron cobertos. Confirmação visual Dashboard Cron = owner (agente sem ACL cron.job).

**E2E autenticado:** **BLOCKED** — `UTIME_E2E_*` ausentes neste ambiente (`E2E_ENV_ABSENT`). Sem inventar credenciais; sem hit prod com secrets.

**Checklist smoke manual Premium (owner):**

| # | Ação | Esperado |
|---|---|---|
| 1 | Login Premium ou lifetime (não Free) | OK |
| 2 | Círculo → Ranking board **semana** | carrega; posições/scores OK |
| 3 | Board **mês** + **ano** | idem |
| 4 | Escopo **amigos** (se tiver amigos) | OK via DEFINER helper |
| 5 | Aba Evolução / trajectory | carrega sem erro |
| 6 | Dashboard → Cron: jobs `circle-close-brasilia`(+retry) | presentes; command `select public.circle_close_elapsed()` |
| 7 | RPC direta `circle_close_elapsed` com JWT Free | deve **falhar** (permission) |

---

## VERIFY BEFORE pastes (owner prod) — 2026-12-10

**Total (histórico pré-APPLY):** 14 PASS · 5 WARN · 0 FAIL. **Hoje:** A–D fechados → **11 PASS / 1 WARN / 0 FAIL** consolidado B+C+D.

### Pacote B — `circle_close_elapsed`

| Row | Owner | Esperado tip | Nota |
|---|---|---|---|
| B00 | PASS | PASS | função presente |
| B01 | PASS | PASS | anon/public sem EXECUTE |
| B02 | **WARN** | **WARN** | `auth_exec=true` — motivo do APPLY B (= C02 FAIL pós-rollback) |
| B03 | **WARN** | **WARN** | corpo sem gate — motivo do APPLY B (= C03 FAIL pós-rollback) |
| B04 | PASS | PASS | board chama close + close_limit (+ premium) |
| B05 | **WARN** | **WARN aceitável** (ver §4.1.1) | rank **não** chama close — design tip |
| B06 | PASS | PASS | trajectory chama close + close_limit |
| B07 | PASS | PASS/INFO | cron schema/job visível; jobs `circle-close-brasilia`(+retry) no SQL |

### Pacote friendship C — `circle_are_friends_as_of` (VERIFY BEFORE; **não** rows C01–C06 do AFTER-B)

| Row | Owner | Esperado tip |
|---|---|---|
| C00, C01, C03, C04 | PASS | PASS |
| C02 | **WARN** | **WARN** (`auth_exec` — motivo APPLY friendship C) |

### Pacote D — `settle_challenge_contracts`

| Row | Owner | Esperado tip |
|---|---|---|
| D00, D01, D03, D04, D05 | PASS | PASS |
| D02 | **WARN** | **WARN** (`auth_exec` — motivo APPLY D) |

**Checklist curto esperado (doc pré-paste):** B02/B03 WARN + friendship-C02 WARN + D02 WARN.  
**Extra observado:** B05 WARN — **não bloqueia** SIM B (deep dive abaixo).

---

## Timeline owner prod — pacote D (settle) → **APPLIED + VALIDATED**

| Hora (owner) | Ação | Resultado |
|---|---|---|
| **17h34** | **APPLY D** | Success — REVOKE EXECUTE `settle_challenge_contracts(timestamptz)` |
| pós | **VERIFY AFTER D** | **T01 PASS · T02 PASS · T03 PASS** |

### Veredito pacote D

| Campo | Valor |
|---|---|
| Status | **APPLIED + estruturalmente VALIDATED** |
| Re-APPLY / ROLLBACK? | **NÃO** |
| Callers | `challenge_state` / sign / checkin DEFINER + cron `settle-challenge-contracts` |

**Integridade:** APPLY B/C/D = `CREATE OR REPLACE` (B) + `REVOKE` only (C/D) — **sem** DROP TABLE/COLUMN, **sem** DELETE/TRUNCATE, **sem** mudança de duração 7/14/21/28+30 nem lifetime.

---

## 0. Status M3 + mapa de fases (não misturar)

| Decisão | Valor |
|---|---|
| **FASE 1 — iniciar RC sandbox?** | **GO** (Advisor 34 confirma B/C/D fora) |
| **FASE 2 — validar RC** | Critérios durante integração — ainda não PASS |
| **FASE 3 — publicar lojas?** | **NO-GO** até O1/O8/O9/M11 + FASE 2 |
| **M3 status** | **PASS A–D** · Advisor **0/34/9** pasted · residual DEFINER lint + leaked + 9 RLS |

---

## 0.1 Matriz das 33 funções DEFINER+authenticated (reconstruída)

**Fonte:** A01–A37 (`auditoria-m3-definitiva-seguranca.md`) − {A07 settle, A09/A10 friends_as_of×2, A20 close_elapsed}.  
**Inferência:** nomes **não** no paste 2026-12-11 — reconstruídos.  
**EXECUTE auth:** **sim, intencional** (app) — **não** revogar. Residual típico = lint Advisor DEFINER/`search_path` (canônicos com `search_path=''`).

| Função | EXECUTE auth intencional? | Controles | Risco residual | Prioridade |
|---|---|---|---|---|
| `challenge_sign(...)` | Sim | `auth.uid` + premium + own | Baixo (lint) | — |
| `challenge_checkin(uuid,text)` | Sim | auth+premium+own contract | Baixo | **ID contrato** |
| `challenge_acknowledge(uuid)` | Sim | auth+own | Baixo | **ID contrato** |
| `challenge_replace(uuid)` | Sim | auth+premium+own | Baixo | **ID contrato** |
| `challenge_state()` | Sim | auth; settle só interno | Baixo | — |
| `challenge_contract(uuid)` | Sim | auth+own+premium | Baixo | **ID contrato** |
| `circle_avatars(uuid[])` | Sim | auth+LIMIT 200+membership | Baixo | IDs avatar |
| `circle_accept_friend(uuid)` | Sim | `auth.uid` + peer | Baixo | **UUID peer** |
| `circle_remove_friend(uuid)` | Sim | `auth.uid` + peer | Baixo | **UUID peer** |
| `circle_add_friend(uuid)` | Sim | `auth.uid` + peer | Baixo | **UUID peer** |
| `circle_decline_friend(uuid)` | Sim | `auth.uid` + peer | Baixo | **UUID peer** |
| `circle_search(text)` | Sim | rate 30/10min | Baixo/médio enum e-mail | INTENTIONAL |
| `circle_rank_as_of(...)` | Sim | `utime_require_premium`* | Baixo* | — |
| `circle_board(...)` | Sim | premium + close_limit=2* | Baixo* | — |
| `circle_trajectory(...)` | Sim | premium + close_limit* | Baixo* | — |
| `circle_state()` | Sim | premium patch* | Baixo* | — |
| `circle_friend_faces()` | Sim | auth | Baixo | — |
| `circle_history(text)` | Sim | auth | Baixo | — |
| `circle_ranking_habit(...)` | Sim (helper) | interno | Baixo | INTENTIONAL |
| `circle_sync_habit_log()` | Sim (trigger) | sync interno | Baixo | INTENTIONAL |
| `circle_ensure_handle(uuid)` | Sim | uid=`auth.uid` | Baixo | UUID |
| `circle_habit_counts(uuid)` | Sim | uid=`auth.uid` | Baixo | UUID |
| `circle_enroll()` | Sim | premium* | Baixo* | — |
| `circle_leave()` | Sim | auth | Baixo | — |
| `circle_protect_handle()` | Sim (trigger) | GUC | Baixo | INTENTIONAL |
| `circle_date_frozen(date)` | Sim | read closures | Baixo | INTENTIONAL |
| `profile_public(uuid)` | Sim | auth + patch círculo | Baixo | **UUID perfil** |
| `profile_set_handle(text)` | Sim | `auth.uid` | Baixo | — |
| `profile_set_bio(text)` | Sim | `auth.uid` | Baixo | — |
| `profile_handle_status(text)` | Sim | auth | Baixo | — |
| `delete_own_account(...)` | Sim | **só `auth.uid()`**; JWT ≤10min; **sem** ID alvo | Baixo | **DELETE — SAFE** |
| `utime_my_plan()` | Sim | sessão; lifetime repair | Baixo | — |
| `utime_ranking()` | Sim | produto; gate patch opcional | Médio produto | INTENTIONAL |

\*Confirmado tip + VERIFY B C04/C06 (board/traj + close_limit).

### Prioridade: IDs usuário/contrato + delete

| Função | Achado | Ação |
|---|---|---|
| `delete_own_account` | Sem parâmetro de conta alheia; `uid := auth.uid()`; JWT fresco 10min | **Manter EXECUTE** |
| `challenge_*` + `uuid` contrato | Own+premium (`desafios.sql`) | **Manter** |
| Friend `uuid` peer | Mutators com sessão; oráculo as-of fechado (C) | **Manter** |
| `circle_search` | Rate-limit; enum e-mail residual | Aceitar FASE 1 |
| `utime_ranking` | Ranking global display | Aceitar produto |

**Nenhum FIX REQUIRED restante** nas 33 para FASE 1.

---

## 1. Avatars — prod Dashboard, 42501, PASS↔broad, sync

### 1.1 Estado prod (owner confirmado) — **ACCEPTED**

| Item | Estado |
|---|---|
| Policy nome `avatars_public_read` | **Ainda existe** |
| Role | **authenticated only** (sem anon) |
| USING | `bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)` |
| INSERT/UPDATE/DELETE own | Preservados |
| Bucket `public` | **true** (URL `/object/public/...`) |
| Advisor `public_bucket_allows_listing` | **Removido** (Dashboard, não APPLY A) |
| Nosso DRAFT A original (drop+rename) | **Nunca aplicado** |
| ALTER POLICY via SQL Editor | **42501** (`storage.objects` owned by `supabase_storage_admin`) |

### 1.2 Smoke checklist avatars (owner)

| # | Ação | Esperado |
|---|---|---|
| 1 | Colar `VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql` | P01–P05 **PASS** |
| 2 | Colar S03 / V04 atualizados | PASS com QUAL (não só nome) |
| 3 | Free: upload pasta própria + GET public URL | OK |
| 4 | anon/JWT: `storage.list('')` root avatars | **FAIL** |
| 5 | Free: list pasta `auth.uid()` | OK |
| 6 | **Não** re-APPLY `APPLY-PROD-avatars-CONSOLIDATED` de branches antigas | evita broad |

**APPLY A nesta run:** **não** — Dashboard ACCEPTED se VERIFY-POST PASS.

### 1.3 Sync repo (já em #64)

SELECT endurecido em `avatars.sql` / CONSOLIDATED / DRAFT A; VERIFY por QUAL; sem `ALTER POLICY` SQL.

---

## 2. Matriz Advisor — histórico 38 → atual **34** (2026-12-11)

**Antes (2026-12-09):** 37 DEFINER + 1 leaked = **38 warnings**; + 9 RLS = suggestions.  
**Depois (paste owner):** **33** DEFINER+auth + **1** leaked = **34 warnings**; 9 suggestions; 0 errors; Health 0/0/0.  
**Removidos da superfície executável (esperado):** A07 settle · A09/A10 friends_as_of×2 · A20 close_elapsed (= **−4**).

| id | object | status 2026-12-11 |
|---|---|---|
| A01–A06, A08, A11–A19, A21–A37 | 33 DEFINER ainda com EXECUTE auth | **SAFE / INTENTIONAL** — ver §0.1; **não** revogar |
| A07 / A09–A10 / A20 | settle / friends×2 / close | **Fora do Advisor** (REVOKE APPLIED) |
| A38–A46 | 9 RLS no policy | **ACCEPTED deny-all** (export linha a linha pendente) |
| A47 | leaked password | **INFO Free** — não bloqueia FASE 1 |
| A48 | bucket avatars listing | **FIXED**/ACCEPTED Dashboard |

**FIX REQUIRED restante:** **nenhum** para FASE 1.

---

## 3. 33 DEFINER residual — confirmação

| Classificação | Contagem | Itens |
|---|---|---|
| **FIX REQUIRED** | **0** | B/C/D **APPLIED+VALIDATED** e fora do Advisor |
| PASS / SAFE | maioria | auth+own / premium / limit |
| ACCEPTED INTENTIONAL | search, ranking, triggers/helpers | rate-limit / produto / GUC |

Fora da lista: lifetime helpers, `utime_require_premium`, `purge_account_exit_survey`, `handle_new_user` — **ACCEPTED**.

---

## 4. Pacotes B / C / D — **todos APPLIED+VALIDATED** (agente **não** APPLY)

Ordem histórica: B → C → D. Tip sync: `APPLY-PROD-m3-bcd-hardening-SYNC.sql` + canônicos sem re-GRANT.

### 4.1 Pacote B — `circle_close_elapsed` — **APPLIED + VALIDATED** (17h15 / 17h22)

| Artefato | Arquivo | Prod |
|---|---|---|
| VERIFY BEFORE | `supabase/VERIFY-BEFORE-circle-close-elapsed-auth-READ-ONLY.sql` | pasted |
| APPLY | `supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` | **aplicado 17h15** |
| VERIFY AFTER | `supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` | **5 PASS / 1 WARN** |
| ROLLBACK | `supabase/ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql` | **NÃO EXECUTAR** |

**Não re-aplicar B.** C05 WARN = design tip (`circle_rank_as_of` sem close) — aceitável; board+traj+cron cobrem fechamento.

### 4.2 Pacote C — `circle_are_friends_as_of` — **APPLIED + VALIDATED** (17h28 / 17h30)

| Artefato | Arquivo | Prod |
|---|---|---|
| VERIFY BEFORE | `supabase/VERIFY-BEFORE-circle-friends-as-of-revoke-READ-ONLY.sql` | pasted |
| APPLY | `supabase/PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql` | **aplicado 17h28** |
| VERIFY AFTER | `supabase/VERIFY-POST-APPLY-circle-friends-as-of-revoke-READ-ONLY.sql` | **3 PASS / 0 FAIL** |
| ROLLBACK | `supabase/ROLLBACK-PREPARE-circle-friends-as-of-revoke-DRAFT.sql` | **NÃO EXECUTAR** |

**Não re-aplicar C.** F02 confirma ambos overloads sem EXECUTE cliente; F03 board ainda usa helper.

### 4.3 Pacote D — `settle_challenge_contracts` — **APPLIED + VALIDATED** (17h34)

| Artefato | Arquivo | Prod |
|---|---|---|
| APPLY | `supabase/PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql` | **aplicado 17h34** |
| VERIFY AFTER | `supabase/VERIFY-POST-APPLY-settle-challenge-contracts-revoke-READ-ONLY.sql` | **T01–T03 PASS** |
| ROLLBACK | `supabase/ROLLBACK-PREPARE-settle-challenge-contracts-revoke-DRAFT.sql` | **NÃO EXECUTAR** |
| Tip sync | `desafios.sql` + `APPLY-PROD-m3-bcd-hardening-SYNC.sql` | sem GRANT cliente |

Cron tip: `settle-challenge-contracts` `5 * * * *` → `select public.settle_challenge_contracts()`.

**Residual pós-APPLY:** re-APPLY antigo de `circle.sql` / `desafios.sql` pode re-GRANT — não reaplicar grants legados após B/C/D.

---

## 5. Nove RLS — ACCEPTED WITH JUSTIFICATION (nomeadas)

Evidência RO: `supabase/VERIFY-PROD-rls-nine-deny-all-READ-ONLY.sql` (RLS on + 0 policies + grants).  
**Não** desabilitar RLS; **não** inventar policies permissivas para limpar Advisor.

| # | Tabela | Justificação | Grants (repo) |
|---|---|---|---|
| 1 | `account_exit_survey` | Insert só via `delete_own_account` DEFINER; survey pós-delete | `REVOKE ALL` public/anon/authenticated |
| 2 | `circle_closures` | Escrita só `circle_close_elapsed` DEFINER / cron | REVOKE public/anon; sem GRANT auth no canônico |
| 3 | `circle_events` | Sync/trigger DEFINER; cliente via RPC círculo | idem |
| 4 | `circle_memberships` | enroll/leave DEFINER | idem |
| 5 | `circle_personal_habits` | DEFINER círculo | idem |
| 6 | `circle_results` | Fechamento DEFINER | idem |
| 7 | `circle_setup` | DEFINER | idem |
| 8 | `revenuecat_webhook_events` | Prep-only; webhook **off**; proteger superfície | `REVOKE ALL` + RLS; **não** policy authenticated |
| 9 | `utime_schema_migrations` | Controle migração interno | `REVOKE ALL` + RLS |

Se VERIFY mostrar `auth_select=true` residual: RLS ainda deny-all para roles sem BYPASSRLS — **ACCEPTED**; preferir REVOKE futuro sem criar policy.

---

## 6. Leaked password (Free)

| Plano | Capacidade |
|---|---|
| **Free** | Sem toggle HIBP nativo Auth — **BLOCKED/PENDING** por limite de plano |
| **Pro+** | Auth → leaked password protection |

**Mitigações Free (documentadas; não implementadas nesta missão):** min length ≥8 no Dashboard; HIBP k-anonymity cliente (não feito); MFA opcional. **Não** reivindicar implemented. **Não** upgrade Pro nesta rodada.

---

## 7. Free / Premium / lifetime (código)

Revalidação local (testes `account-plan*`, `revenuecat-prep`, `progress-access`, `premium-nav`):

| Cenário | Evidência | Status |
|---|---|---|
| Free não eleva só com flag client | `revenuecat-prep.test` | PASS |
| Premium subscription vs lifetime | `resolveAccessKind` / `shouldApplySubscriptionGrant` | PASS — lifetime **não** revoga |
| `utime_my_plan` / plan RPC | `account-plan-rpc` / `premium-plan-sql` | PASS |
| Desafios / círculo gated | app + SQL premium overlays | PASS código; E2E BLOCKED |

Vitalícios Tiago & Francine: **M4 PASS** — não reaberto; delete account **nunca** nessas contas.

---

## 8. M1–M12 reconcile

| ID | Tema | Status |
|---|---|---|
| **M1** | Inventário R01–R10 | **PASS** / VALIDADO |
| **M2** | Desafios 7/14/21/28 + legado 30 | **PASS** (owner D01–D06) |
| **M3** | Segurança Supabase | **PASS A–D** · Advisor re-export **PENDING_INTERNAL** (owner paste) |
| **M4** | Vitalícios Tiago & Francine | **PASS** — preservado |
| **M5** | Validação funcional | **PASS** unitário · E2E auth **PENDING_INTERNAL** (secrets owner) — não bloqueia FASE 1 |
| **M6** | Suporte FAQ / mailto | **PASS** código (`suporte.tsx` / FAQ / mailto) · **PENDING_INTERNAL** confirmação inbox owner |
| **M7** | Legal termos/privacidade | **PASS** draft código · **BLOCKED_EXTERNAL** O1 (dados civis) — gate **FASE 3** |
| **M8** | Versões definitivas O9 | **BLOCKED_EXTERNAL** até O1 — gate **FASE 3** |
| **M9** | O8 PF / Apple / Data Safety | **BLOCKED_EXTERNAL** jurídico — gate **FASE 3** |
| **M10** | RevenueCat | **PASS prep** (`revenuecat-prep` + SQL webhook prep) · integração live = **trabalho FASE 1→2** (não é bloqueio para *começar*) |
| **M11** | Contas/contratos lojas | **BLOCKED_EXTERNAL** — gate **FASE 3** |
| **M12** | Backfill legal metadata | **N/A** (R06=0) |

---

## 9. PR #64 / tip / testes / CF

| Item | Valor |
|---|---|
| PR | https://github.com/tiagohenrique3393/utime/pull/64 — **MERGED** (`dd9e39a` ← `edc43dd`) |
| Diff merged | docs + avatars VERIFY/SQL sync + VERIFY-BEFORE B/C/D + RLS VERIFY + POST B deps |
| Gate pré-merge | tip=`edc43dd` · CF SUCCESS · MERGEABLE · sem migrate/workflow · owner auth explícita |
| CF prod pós-merge | **SUCCESS** — export web only; **não** roda SQL |
| Smoke prod | `utime.app.br` **200** |
| `npx tsc --noEmit` | **PASS** (0) pré-merge |
| `npx expo lint` | **PASS** (0) pré-merge |
| `npm test` | **PASS** — 52 ts + 57 mjs / 0 fail (pré-merge) |
| E2E `UTIME_E2E_*` | **BLOCKED** — secrets ausentes (`npm run e2e:auth` exit 2) |
| APPLY prod (agente) | **0** — owner aplicou B+C+D; agente só sync tip + docs |

### Matriz smoke Free / Premium / lifetime (owner)

| Cenário | Conta | Esperado hoje | Pós B/C/D |
|---|---|---|---|
| Avatar list root | anon / Free | FAIL | idem |
| Close RPC direta | Free JWT | **FAIL** (B OK) | idem |
| Board Premium | Premium / lifetime | OK (repo+C04/C06) | OK |
| Friends oracle RPC | Free JWT | **FAIL** (C OK) | idem |
| Settle RPC direta | Free JWT | **FAIL** (D OK) | idem |
| Desafios state/sign | Premium | OK | OK |
| `utime_my_plan` | lifetime ×2 | premium pin | idem |

---

## 10. Checklist owner (pós A–D)

1. ~~A–D APPLY+VERIFY~~ → **feitos**. **Não** reaplicar / ROLLBACK.
2. **SIM merge #66** (CI SUCCESS) — sync tip recomendado.
3. Re-export Advisor (paralelo; não bloqueia FASE 1).
4. (Opcional) E2E Free descartável + `UTIME_E2E_FREE_*` → `npm run e2e:auth`.
5. Smoke manual Premium board/amigos/desafios.
6. **Iniciar** RC (FASE 1 **GO**) — webhook/cobrança prod só após FASE 2.
7. O1/O8/O9/M11 = FASE 3; **não** desligar RLS.

---

## 11. Phase 1 — revisão PR #64 (síntese) — **MERGED**

| Pergunta | Achado |
|---|---|
| Diff vs main | Segurança/docs/SQL VERIFY + sync avatars; sem feature UI |
| Em prod vs repo | Avatars ACCEPTED; **B+C+D APPLIED**; tip sync sem re-GRANT |
| CI / CF pós-merge | CF Workers **SUCCESS** em `dd9e39a` |
| CF roda SQL? | **Não** |
| Smoke | `utime.app.br` **200** |

---

## 17. Doze perguntas objetivas

| # | Pergunta | Resposta |
|---|---|---|
| 1 | PR #64 é seguro para merge (docs/sync)? | **Sim — MERGED** sob auth owner; tip `edc43dd`; só docs/SQL DRAFT/VERIFY/avatars sync; CF não migra DB. |
| 2 | Cloudflare / CI aplica SQL em prod? | **Não.** `wrangler.toml` → `expo export --platform web`; sem workflows migrate. Pós-merge CF **SUCCESS**. |
| 3 | Avatars: estado prod? | **ACCEPTED** — `avatars_public_read` authenticated+folder; Advisor listing removido; VERIFY por QUAL; sem ALTER POLICY SQL (42501). |
| 4 | Pacote B? | **APPLIED + VALIDATED** — tip `circle.sql` sync harden. |
| 5 | Pacote C? | **APPLIED + VALIDATED** — tip friends sem GRANT cliente. |
| 6 | Pacote D? | **APPLIED + VALIDATED** (17h34; T01–T03 PASS). |
| 7 | 9 RLS sem policy? | **ACCEPTED WITH JUSTIFICATION** cada uma (deny-all + DEFINER/REVOKE); VERIFY RO novo; sem policies inventadas. |
| 8 | Só B/C/D são FIX REQUIRED no DEFINER? | **Sim.** Demais SAFE / ACCEPTED INTENTIONAL com justificação. |
| 9 | Leaked password? | **PENDING/INFO Free** — mitigações documentadas; **não** implementado HIBP cliente; sem Pro. |
| 10 | Free/Premium/lifetime no código? | **PASS** revalidação unitária; lifetime não revoga; E2E BLOCKED. |
| 11 | tsc / lint / test / CF / smoke? | **PASS** / **PASS** / **PASS** (52+57). CF prod **SUCCESS**. `utime.app.br` **200**. E2E BLOCKED. |
| 12 | GO iniciar RC (FASE 1)? | **GO** — A–D + tip + testes; RC não integrado ≠ bloqueio de start. FASE 3 lojas = NO-GO. |
| 13 | B / C / D? | Todos **APPLIED+VALIDATED**. Não reaplicar. |
| 14 | Amigos / settle pós harden? | Sem EXECUTE cliente; DEFINER + cron OK; E2E **BLOCKED**. |
| 15 | Tip sync? | Canônicos sem re-GRANT; `APPLY-PROD-m3-bcd-hardening-SYNC.sql` aditivo. |

---

## 14. Pareceres trifásicos (obrigatório)

### FASE 1 — **GO** para **INICIAR** integração RevenueCat (**sandbox**)

| Critério | Evidência | Bloqueia START? |
|---|---|---|
| M3 A–D harden prod | VERIFY 11 PASS / 1 WARN / 0 FAIL | **Não** |
| Tip sync #66 em main | `3567d1a` CF SUCCESS | **Não** |
| Advisor 0/34/9 | Paste 2026-12-11; B/C/D fora | **Não** |
| 33 DEFINER residual | SAFE/INTENTIONAL; app precisa EXECUTE | **Não** |
| Leaked Free | INFO | **Não** |
| E2E `UTIME_E2E_*` | Ainda sem secrets | **Não** (opcional) |
| RC não integrado | Prep stubs | **Não** — escopo desta fase |

**Veredito FASE 1: GO sandbox.** SDK / offerings / restore / webhook autenticado em **sandbox**.  
**Não** cobrança/webhook **prod** sem FASE 2.

### FASE 2 — Validação da integração RC (durante/após o trabalho)

Critérios para **PASS FASE 2** (ainda não atingidos — esperado):

1. Compra sandbox Premium anual (`utime_premium_annual` / entitlement `premium`) eleva acesso server-side.  
2. Restore recupera status na mesma conta UUID.  
3. Cancel/expire comercial **não** remove vitalício Tiago/Francine.  
4. Webhook autenticado + idempotência + sandbox≠prod (`shouldApplySubscriptionGrant`).  
5. Free cliente **nunca** self-grant (`clientMayGrantPremium === false`).  
6. Smoke E2E desejável com conta Free descartável + conta Premium sandbox.

### FASE 3 — **NO-GO** publicação Apple/Google (até gates)

| Gate | Status |
|---|---|
| O1 dados legais em termos/privacidade | **BLOCKED_EXTERNAL** |
| O9 versões definitivas | **BLOCKED_EXTERNAL** |
| O8 PF / health / Data Safety | **BLOCKED_EXTERNAL** |
| Contas/contratos lojas (M11) | **BLOCKED_EXTERNAL** |
| FASE 2 RC live/sandbox validado | Pendente execução |
| Advisor 0/34/9 + leaked residual | **Feito** / INFO Free |
| 9 RLS export linha a linha | Opcional — deny-all ACCEPTED |

**Veredito FASE 3 hoje: NO-GO** store submit.

---

### Pendências reais **pré-RC / FASE 1** apenas

| # | Ação owner | Bloqueia START RC? |
|---|---|---|
| 1 | ~~SIM merge #66~~ | **Feito** (`3567d1a`) |
| 2 | ~~Re-export Advisor~~ | **Feito** 0/34/9 (2026-12-11) |
| 3 | (Opcional) `UTIME_E2E_*` + `npm run e2e:auth` | Não |
| 4 | Smoke manual Premium board/amigos/desafios | Não |
| 5 | (Opcional) colar export 9 RLS se quiser row-level confirm | Não |
| — | Integração RC sandbox | **Escopo FASE 1** |

### CI PR #66 — **MERGED**

| Item | Valor |
|---|---|
| PR | https://github.com/tiagohenrique3393/utime/pull/66 |
| Tip `main` | `3567d1a` |
| CF prod | SUCCESS pós-merge |
| Parecer | Tip alinhado a harden B/C/D |

**Agente: 0 merge / 0 APPLY.**

### Advisor (atualizado 2026-12-11)

Paste owner: **0 errors · 34 warnings · 9 suggestions** · Health **0/0/0**.  
33 = DEFINER+authenticated (SAFE/INTENTIONAL §0.1) · 1 = leaked Free INFO.  
B/C/D **ausentes** dos alertas (−4 vs 38). Lista nominal = **inferida** (paste só contagens).

### E2E blocker + setup (sem secrets)

| | |
|---|---|
| Script | `npm run e2e:auth` → `scripts/e2e-auth-smoke.mjs` |
| Vars **obrigatórias** | `UTIME_E2E_FREE_EMAIL` · `UTIME_E2E_FREE_PASSWORD` |
| Vars opcionais | `EXPO_PUBLIC_SUPABASE_URL` · `EXPO_PUBLIC_SUPABASE_ANON_KEY` |
| Exit sem vars | **2** (BLOCKED) — observado neste ambiente |
| Conta | Free **descartável** — **nunca** Tiago/Francine |
| Setup | Criar user Free no Auth → export vars no shell/CI secrets → `npm run e2e:auth` |
| Cloud secrets API | list-available-secrets **indisponível** nesta run |

### Leaked password (Free) — FASE 1

| | |
|---|---|
| Limitação | Plano Free Auth **sem** toggle HIBP nativo |
| Mitigações | Documentar min length Dashboard; MFA opcional; Pro = proteção nativa |
| Residual | Contas com senha vazada possível até Pro/HIBP |
| Bloqueia FASE 1 START RC? | **Não** |
| Bloqueia FASE 3? | Aceitar residual ou upgrade Pro — decisão owner |

### Apêndice — RLS / cron / testes

**9 RLS deny-all ACCEPTED:** `account_exit_survey`, `circle_closures`, `circle_events`, `circle_memberships`, `circle_personal_habits`, `circle_results`, `circle_setup`, `revenuecat_webhook_events`, `utime_schema_migrations`.

**Cron tip:** `circle-close-brasilia`(+retry) · `settle-challenge-contracts` · `auth.uid()` null OK.

**Testes esta run:** `tsc` 0 · `expo lint` 0 · `npm test` 52+58 PASS · `e2e:auth` exit 2.
