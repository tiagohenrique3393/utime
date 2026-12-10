# UTime — Auditoria M3 final pré-RevenueCat (2026-12-09 → pós-merge 2026-12-10)

**Repo:** `tiagohenrique3393/utime`  
**`origin/main` tip:** `dd9e39a` (**merge PR #64** em `edc43dd`)  
**PR #64:** MERGED 2026-12-10T19:32:25Z — head autorizado `edc43dd6527eaa21119cbbf83497891c0ebc11d6` (sem commits além do tip revisado)  
**Follow-up docs:** `cursor/auditoria-m3-pos-64-2a44` / PR **#65** (só relatório + tip SQL DRAFT/VERIFY; sem APPLY)  
**Modo:** sync repo + VERIFY/PREPARE/docs. **Zero** APPLY prod nesta rodada. **Zero** RevenueCat. **Zero** mudança visual / regra de negócio.

**Advisor prod (owner 2026-12-09):** **0 errors · 38 warnings · 9 info/suggestions**  
    (antes: 0/39/9 — saiu `public_bucket_allows_listing` via Dashboard rewrite; **não** via nosso APPLY A.)  
**Re-export pós-merge:** **PENDENTE owner** — agente **não** consegue abrir Security Advisor; **não inventar** números.

**CI / CF pós-merge (`dd9e39a`):** Cloudflare Workers Builds **SUCCESS** — check `Workers Builds: utime`, conclusion `success`, build `36a2be04-5900-4b90-8fd1-0313f91b2224`, head_sha `dd9e39a9ff98ed6d0464879de2b4ec75dca1d226` (completed 2026-12-10T19:35:17Z). `wrangler.toml` = `npx expo export --platform web` apenas — **CF não executa SQL / migrate**. Sem `.github/workflows`. Smoke `https://utime.app.br/` → **HTTP 200** + `server: cloudflare` + shell Expo/`#root` (reconfirmado 2026-12-10).

---

## VERIFY BEFORE pastes (owner prod) — 2026-12-10

**Total:** 14 PASS · 5 WARN · 0 FAIL — **GO para pedir SIM B** (C/D só após B validado).

### Pacote B — `circle_close_elapsed`

| Row | Owner | Esperado tip | Nota |
|---|---|---|---|
| B00 | PASS | PASS | função presente |
| B01 | PASS | PASS | anon/public sem EXECUTE |
| B02 | **WARN** | **WARN** | `auth_exec=true` — motivo do APPLY B |
| B03 | **WARN** | **WARN** | corpo sem gate auth/premium/default limit — motivo do APPLY B |
| B04 | PASS | PASS | board chama close + close_limit (+ premium) |
| B05 | **WARN** | **WARN aceitável** (ver §4.1.1) | rank **não** chama close — design tip |
| B06 | PASS | PASS | trajectory chama close + close_limit |
| B07 | PASS | PASS/INFO | cron schema/job visível; jobs `circle-close-brasilia`(+retry) no SQL |

### Pacote C — `circle_are_friends_as_of`

| Row | Owner | Esperado tip |
|---|---|---|
| C00, C01, C03, C04 | PASS | PASS |
| C02 | **WARN** | **WARN** (`auth_exec` — motivo APPLY C) |

### Pacote D — `settle_challenge_contracts`

| Row | Owner | Esperado tip |
|---|---|---|
| D00, D01, D03, D04, D05 | PASS | PASS |
| D02 | **WARN** | **WARN** (`auth_exec` — motivo APPLY D) |

**Checklist curto esperado (doc pré-paste):** B02/B03 WARN + C02 WARN + D02 WARN.  
**Extra observado:** B05 WARN — **não bloqueia** SIM B (deep dive abaixo).

---

## 0. GO/NO-GO RevenueCat + status M3

| Decisão | Valor |
|---|---|
| **GO RevenueCat integração?** | **NO-GO** |
| Motivo | M3 **PENDING residual**: A=ACCEPTED Dashboard + FIXED repo; **B/C/D não aplicados em prod**; leaked password Free; E2E auth BLOCKED; O1/O7/O8/O9 externos |
| **M3 status** | **PENDING residual** — pacotes B/C/D = FIX DRAFT com VERIFY BEFORE/AFTER/ROLLBACK prontos; aguardam `sim` explícito |
| Segurança real ≠ zero Advisor | 38 warnings restantes esperados (DEFINER lint + leaked); 9 RLS deny-all intencionais |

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

## 2. Matriz Advisor 38 warnings + 9 suggestions

Fórmula: **37** DEFINER/`function_search_path_mutable` + **1** `auth_leaked_password_protection` = **38 warnings**; + **9** `rls_enabled_no_policy` = **47** findings (0 errors).

| id | object | alert | risco real | fix / justificação | resultado |
|---|---|---|---|---|---|
| A01–A06 | challenge_* (sign/checkin/ack/replace/state/contract) | search_path/DEFINER | Baixo | SAFE | SAFE |
| A07 | `settle_challenge_contracts` | idem + EXECUTE auth | Médio (RPC cliente desnecessária) | **DRAFT D** | FIX DRAFT |
| A08 | `circle_avatars` | idem | Baixo | SAFE (limit 200+membership) | SAFE |
| A09–A10 | `circle_are_friends_as_of` ×2 | idem + EXECUTE | Médio oráculo | **DRAFT C** | FIX DRAFT |
| A11–A14 | friend accept/remove/add/decline | idem | Baixo | SAFE | SAFE |
| A15 | `circle_search` | idem | Baixo/médio enum e-mail | INTENTIONAL + rate-limit | INTENTIONAL |
| A16–A19 | rank/board/trajectory/state | idem | Baixo se premium | SAFE* | SAFE* |
| A20 | `circle_close_elapsed` | idem + EXECUTE | **Alto** massa | **DRAFT B** | FIX DRAFT |
| A21–A22 | friend_faces / history | idem | Baixo | SAFE | SAFE |
| A23–A24 | ranking_habit / sync_habit_log | idem | Baixo trigger/helper | INTENTIONAL | INTENTIONAL |
| A25–A26 | ensure_handle / habit_counts | idem | Baixo | SAFE (uid=auth) | SAFE |
| A27–A28 | enroll / leave | idem | Baixo se premium | SAFE* | SAFE* |
| A29–A30 | protect_handle / date_frozen | idem | Baixo | INTENTIONAL | INTENTIONAL |
| A31–A34 | profile_* | idem | Baixo | SAFE | SAFE |
| A35 | `delete_own_account` | idem | Baixo | SAFE (JWT 10min) | SAFE |
| A36 | `utime_my_plan` | idem | Baixo | SAFE | SAFE |
| A37 | `utime_ranking` | idem | Médio produto | INTENTIONAL | INTENTIONAL |
| A38–A46 | 9 tabelas RLS | rls_enabled_no_policy | Nenhum p/ cliente | INTENTIONAL deny-all | **ACCEPTED WITH JUSTIFICATION** |
| A47 | Auth | leaked_password | Médio | Free limit; mitigações | PENDING/INFO |
| A48 | bucket avatars | public_bucket_allows_listing | Alto→mitigado | Dashboard + repo sync | **FIXED**/ACCEPTED |

\*SAFE* se `utime_require_premium` overlays em prod (VERIFY S09).  
**Únicos FIX REQUIRED restantes:** **B, C, D**.

---

## 3. 37 DEFINER — confirmação

| Classificação | Contagem | Itens |
|---|---|---|
| **FIX REQUIRED → DRAFT** | **3** | B `circle_close_elapsed`; C `circle_are_friends_as_of` ×2; D `settle_challenge_contracts` |
| PASS / SAFE | maioria | auth+own / premium / limit |
| ACCEPTED INTENTIONAL | search, ranking, triggers/helpers | rate-limit / produto / GUC |

Fora da lista 37: lifetime helpers, `utime_require_premium`, `purge_account_exit_survey`, `handle_new_user` — **ACCEPTED**.

---

## 4. Pacotes B / C / D (prontos — **não APPLY**)

Ordem: **B → C → D**. Independentes após merge #64 (ou docs-only em paralelo). Cada um exige VERIFY-BEFORE paste → `sim` → APPLY → VERIFY-AFTER paste.

### 4.1 Pacote B — `circle_close_elapsed`

| Artefato | Arquivo |
|---|---|
| VERIFY BEFORE | `supabase/VERIFY-BEFORE-circle-close-elapsed-auth-READ-ONLY.sql` |
| APPLY | `supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` |
| VERIFY AFTER | `supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` |
| ROLLBACK | `supabase/ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql` |

**Deps validadas (repo + VERIFY B04–B06 + owner paste):**
- `circle_board` / `circle_trajectory` (DEFINER): `set_config('utime.close_limit','2')` + `perform circle_close_elapsed()` — RPCs cliente em `src/lib/circle-api.ts`
- `circle_rank_as_of` (DEFINER + `utime_require_premium`): **helper** de leitura/rank; **não** chama close nem seta `close_limit` (tip CONSOLIDATED / PART B / ranking-habits)
- Cron: `circle-close-brasilia` + `circle-close-brasilia-retry` em `circle.sql` (`0 3` / `5 3` → `select public.circle_close_elapsed()`) — `auth.uid()` null → sem limite (intencional)
- Gate DRAFT: authenticated → Premium + default limit 2; REVOKE EXECUTE cliente
- `src/`: **zero** `rpc('circle_close_elapsed')` / **zero** `rpc('circle_rank_as_of')` (só board/trajectory)

**Pré-APPLY esperado:** B02/B03 = **WARN** (bloqueantes do fix). B05 = **WARN aceitável**. Se B02+B03 já PASS → não re-APPLY.

#### 4.1.1 B05 deep dive (`rank_deps`)

VERIFY B05 PASS exige `circle_rank_as_of` com **ambas**: substring `circle_close_elapsed` **e** `utime.close_limit`.  
Grep tip (`APPLY-PROD-circle-friends-as-of-CONSOLIDATED.sql` corpo `circle_rank_as_of`): **false / false**. Função existe (não INFO), tem premium+DEFINER, mas close fica em **board/trajectory** (B04/B06 PASS no paste) + **cron**.

| Pergunta | Resposta |
|---|---|
| Rank ausente? | Não — se ausente seria INFO; WARN = presente sem close deps |
| Rank deveria chamar close? | Não no tip — close antes via board/traj/cron; rank lê results/events |
| B05 bloqueia APPLY B? | **Não** — paths de fechamento cobertos (B04+B06+B07) |
| Pós-APPLY B C05? | Continuará WARN (mesmo design); OK |

**Owners / DEFINER / cron (repo):** `circle_close_elapsed` SECURITY DEFINER `search_path=''`; board/rank/traj DEFINER; cron jobs só `circle_close_elapsed` sem GUC (ilimitado). APPLY B não mexe em board/rank/traj/cron schedules.

### 4.2 Pacote C — `circle_are_friends_as_of` (2 overloads)

| Artefato | Arquivo |
|---|---|
| VERIFY BEFORE | `supabase/VERIFY-BEFORE-circle-friends-as-of-revoke-READ-ONLY.sql` |
| APPLY | `supabase/PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql` |
| VERIFY AFTER | `supabase/VERIFY-POST-APPLY-circle-friends-as-of-revoke-READ-ONLY.sql` |
| ROLLBACK | `supabase/ROLLBACK-PREPARE-circle-friends-as-of-revoke-DRAFT.sql` |

REVOKE only; corpo intacto. Board/search continuam via DEFINER. `src/`: zero RPC direta.

### 4.3 Pacote D — `settle_challenge_contracts`

| Artefato | Arquivo |
|---|---|
| VERIFY BEFORE | `supabase/VERIFY-BEFORE-settle-challenge-contracts-revoke-READ-ONLY.sql` |
| APPLY | `supabase/PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql` |
| VERIFY AFTER | `supabase/VERIFY-POST-APPLY-settle-challenge-contracts-revoke-READ-ONLY.sql` |
| ROLLBACK | `supabase/ROLLBACK-PREPARE-settle-challenge-contracts-revoke-DRAFT.sql` |

REVOKE only. `challenge_state` / sign / checkin chamam settle interno. Cron `settle-challenge-contracts` permanece. Durações 7/14/21/28 + legado 30 intactas.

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
| **M3** | Segurança Supabase | **PENDING residual** — #64 merged; A ACCEPTED; B/C/D DRAFT ready (0 APPLY); Advisor re-export owner |
| **M4** | Vitalícios Tiago & Francine | **PASS** |
| **M5** | Validação funcional | **PASS** local / **BLOCKED** E2E secrets |
| **M6** | Suporte FAQ / mailto | **PASS** código / **PENDING** caixa |
| **M7** | Legal termos/privacidade | **PASS** draft / **BLOCKED** O1 |
| **M8** | Versões definitivas O9 | **BLOCKED** até O1 |
| **M9** | O8 PF / Apple / Data Safety | **PENDING** jurídico |
| **M10** | RevenueCat comercial | **BLOCKED** prep-only; webhook **off** |
| **M11** | Contas/contratos lojas | **BLOCKED**/externo |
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
| APPLY prod | **0** nesta run (B/C/D ainda DRAFT) |

### Matriz smoke Free / Premium / lifetime (owner)

| Cenário | Conta | Esperado hoje | Pós B/C/D |
|---|---|---|---|
| Avatar list root | anon / Free | FAIL | idem |
| Close RPC direta | Free JWT | OK (risco) | **FAIL** |
| Board Premium | Premium / lifetime | OK | OK |
| Friends oracle RPC | Free JWT | OK (risco) | **FAIL** |
| Settle RPC direta | Free JWT | OK (risco) | **FAIL** |
| Desafios state/sign | Premium | OK | OK |
| `utime_my_plan` | lifetime ×2 | premium pin | idem |

---

## 10. Checklist owner

1. ~~Merge PR #64~~ → **feito** (`dd9e39a`); CF prod SUCCESS; smoke 200.
2. Colar **VERIFY-POST avatars** → P01–P05 PASS (confirma Dashboard ACCEPTED).
3. ~~Colar **VERIFY-BEFORE B/C/D**~~ → **feito** (14 PASS · 5 WARN · 0 FAIL). B02/B03/B05 + C02 + D02 = WARN; B05 aceitável.
4. **Pedir SIM B agora** → APPLY `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` → VERIFY-AFTER B → smoke board Premium. **C/D aguardam** validação B.
5. Após B OK: **SIM C** → APPLY C → VERIFY-AFTER C → smoke amigos/search.
6. Após C OK: **SIM D** → APPLY D → VERIFY-AFTER D → smoke desafios.
7. Colar **VERIFY RLS nine** → 9× PASS deny-all.
8. **Re-export Advisor** no Dashboard (agente não roda) — listing deve continuar ausente.
9. Decisão leaked / Pro (opcional).
10. E2E Free: export `UTIME_E2E_FREE_EMAIL` + `UTIME_E2E_FREE_PASSWORD` → `npm run e2e:auth` — nunca vitalícios.
11. **Não** ativar webhook RC; **não** desligar RLS; **não** APPLY sem `sim`.

---

## 11. Phase 1 — revisão PR #64 (síntese) — **MERGED**

| Pergunta | Achado |
|---|---|
| Diff vs main | Segurança/docs/SQL VERIFY + sync avatars; sem feature UI |
| Em prod vs repo vs DRAFT | Avatars harden **prod Dashboard**; repo sync QUAL; B/C/D **só DRAFT** (ainda) |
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
| 4 | Pacote B pronto? | **Sim** — VERIFY BEFORE **pasted** (B02/B03 WARN + B05 WARN aceitável; B04/B06 PASS); APPLY+AFTER+ROLLBACK tip; **não aplicado** — aguarda **SIM B** apenas. |
| 5 | Pacote C pronto? | **Sim** — ambos overloads; REVOKE-only; **não aplicado** — aguarda **SIM C**. |
| 6 | Pacote D pronto? | **Sim** — REVOKE-only; settle interno + cron preservados; **não aplicado** — aguarda **SIM D**. |
| 7 | 9 RLS sem policy? | **ACCEPTED WITH JUSTIFICATION** cada uma (deny-all + DEFINER/REVOKE); VERIFY RO novo; sem policies inventadas. |
| 8 | Só B/C/D são FIX REQUIRED no DEFINER? | **Sim.** Demais SAFE / ACCEPTED INTENTIONAL com justificação. |
| 9 | Leaked password? | **PENDING/INFO Free** — mitigações documentadas; **não** implementado HIBP cliente; sem Pro. |
| 10 | Free/Premium/lifetime no código? | **PASS** revalidação unitária; lifetime não revoga; E2E BLOCKED. |
| 11 | tsc / lint / test / CF / smoke? | **PASS** / **PASS** / **PASS** (52+57). CF prod **SUCCESS**. `utime.app.br` **200**. E2E BLOCKED. |
| 12 | GO ou NO-GO RevenueCat? | **NO-GO** até: B/C/D APPLY + VERIFY AFTER pastes + Advisor re-export (+ E2E desejável; O1/O7–O9 externos para GO comercial pleno). |

---

## Apêndice — honestidade M3

- A **parcialmente feito** no Dashboard ≠ M3 PASS.
- B/C/D **DRAFT ready ≠ fixed em prod**.
- FIXED avatars exige: (1) prod harden ✓ (2) VERIFY por QUAL ✓ (3) fontes SQL sem broad ✓.
- M3 **não** fecha até B/C/D aplicados **ou** ACCEPTED WITH JUSTIFICATION explícita do owner com risco residual aceito.
- Pós-merge #64: **0 APPLY**; **0 secrets**; merge docs-only feito; VERIFY BEFORE B/C/D pasted; próximo passo = **SIM B** → APPLY B → VERIFY AFTER B. C/D só depois.
- B05 WARN = design tip (`circle_rank_as_of` sem close); **não** regressão; board+traj+cron cobrem fechamento.

---

## Pedido owner — **SIM B** apenas

Com pastes alinhados (0 FAIL) e B04/B06/B07 OK, autorizar **somente** pacote B:

1. Colar `supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` no SQL Editor prod.
2. Colar `supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` — esperar C01–C04 PASS (C05 rank pode ficar WARN).
3. Smoke Premium: board semana/mês/ano.
4. Se precisar reverter: `supabase/ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql`.

**Preserva:** ranking/pódios/trophies/friends/challenges/data/lifetime/math/visual — APPLY B só REVOKE EXECUTE cliente + gate premium/limit no corpo de `circle_close_elapsed`; cron ilimitado mantido.  
**Não** aplicar C/D nesta autorização.
