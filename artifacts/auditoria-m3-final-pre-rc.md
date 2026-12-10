# UTime — Auditoria M3 final pré-RevenueCat (2026-12-09 → pós-rollback B 2026-12-10)

**Repo:** `tiagohenrique3393/utime`  
**`origin/main` tip:** `dd9e39a` (**merge PR #64** em `edc43dd`)  
**PR #64:** MERGED 2026-12-10T19:32:25Z — head autorizado `edc43dd6527eaa21119cbbf83497891c0ebc11d6`  
**Follow-up docs:** `cursor/auditoria-m3-pos-64-2a44` / PR **#65** (só relatório + tip SQL DRAFT/VERIFY; **zero** APPLY pelo agente)  
**Modo:** sync repo + VERIFY/PREPARE/docs. **Zero** APPLY prod nesta rodada. **Zero** ROLLBACK pelo agente. **Zero** RevenueCat. **Zero** mudança visual / regra de negócio.

**Advisor prod (owner 2026-12-09):** **0 errors · 38 warnings · 9 info/suggestions**  
    (antes: 0/39/9 — saiu `public_bucket_allows_listing` via Dashboard rewrite; **não** via nosso APPLY A.)  
**Re-export pós-merge:** **PENDENTE owner** — agente **não** consegue abrir Security Advisor; **não inventar** números.

**CI / CF pós-merge (`dd9e39a`):** Cloudflare Workers Builds **SUCCESS** — check `Workers Builds: utime`, conclusion `success`, build `36a2be04-5900-4b90-8fd1-0313f91b2224`, head_sha `dd9e39a9ff98ed6d0464879de2b4ec75dca1d226` (completed 2026-12-10T19:35:17Z). `wrangler.toml` = `npx expo export --platform web` apenas — **CF não executa SQL / migrate**. Sem `.github/workflows`. Smoke `https://utime.app.br/` → **HTTP 200** + `server: cloudflare` + shell Expo/`#root` (reconfirmado 2026-12-10).

---

## Timeline owner prod (2026-12-10) — pacote B

| Hora (owner) | Ação | Resultado |
|---|---|---|
| pré | VERIFY BEFORE B/C/D | **14 PASS · 5 WARN · 0 FAIL**; B05 WARN justificado |
| ~17h01 | APPLY B | VERIFY AFTER inicial: **5 PASS · 1 WARN** (hardening OK) |
| ~17h03 | ROLLBACK B (**engano**) | restaura corpo pré-gate + `GRANT EXECUTE` a `authenticated` |
| pós | VERIFY AFTER B (rows **C01–C06**) | **C01 PASS · C02 FAIL · C03 FAIL · C04 PASS · C05 WARN · C06 PASS** |

### Análise do paste FAIL (rollback confirmado)

**Atenção de nomenclatura:** prefixo **C01–C06** = rows do `VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` (**VERIFY AFTER pacote B**). **Não** confundir com pacote friendship **C** (`circle_are_friends_as_of`).

| Row AFTER-B | Paste pós-rollback | Significado |
|---|---|---|
| C01_present | **PASS** | função ainda existe |
| C02_no_client_execute | **FAIL** | `authenticated` voltou a ter EXECUTE — grant restaurado pelo ROLLBACK |
| C03_auth_premium_gate_in_body | **FAIL** | corpo sem `auth.uid` / `challenge_is_premium` / `limit_periods := 2` — CREATE OR REPLACE do ROLLBACK removeu o gate |
| C04_board_still_gates_close | **PASS** | board intacto (APPLY/ROLLBACK B não mexe em board) |
| C05_rank_still_gates_close | **WARN** | design tip — rank sem close (igual B05); **esperado** |
| C06_trajectory_still_gates_close | **PASS** | trajectory intacta |

**Conclusão:** rollback **completo** (grant **e** body gate). Prod voltou ao estado pré-APPLY B (= VERIFY BEFORE B02/B03 WARN). Board/traj/cron **não** corrompidos. Risco de RPC direta authenticated **reaberto** até re-APPLY B.

### Compatibilidade re-APPLY B vs DB atual

Arquivo `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` permanece **seguro e idempotente** para reaplicar agora:

1. `CREATE OR REPLACE FUNCTION public.circle_close_elapsed()` — substitui corpo atual (pós-rollback) pelo corpo com gate Premium + default limit 2; assinatura `()` inalterada; `SECURITY DEFINER` + `search_path=''` mantidos.
2. `REVOKE ALL … FROM public, anon, authenticated` — idempotente (re-revoke após GRANT do rollback).

Deps intactas (C04/C06 PASS no paste): board/trajectory ainda setam `utime.close_limit` e chamam close; cron continua `auth.uid()` null. **Não** exigir re-VERIFY BEFORE completo para autorizar — paste AFTER-B já prova o estado pré-hardening.

---

## VERIFY BEFORE pastes (owner prod) — 2026-12-10

**Total:** 14 PASS · 5 WARN · 0 FAIL — alinhado; **após rollback**, estado prod ≈ pré-APPLY B de novo → **pedir SIM B (re-APPLY)**.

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

**Pacotes C/D APPLY:** arquivos DRAFT + VERIFY + ROLLBACK **prontos no tip** — **aguardam** validação B (VERIFY AFTER C01–C04 PASS + smoke board). **Não** apresentar APPLY C/D como próximo passo agora.

---

## 0. GO/NO-GO RevenueCat + status M3

| Decisão | Valor |
|---|---|
| **GO RevenueCat integração?** | **NO-GO** |
| Motivo | M3 **PENDING residual**: A=ACCEPTED Dashboard; **B revertido** (re-APPLY pendente); C/D não aplicados; leaked Free; E2E BLOCKED; O1/O7–O9 |
| **M3 status** | **PENDING residual** — rollback B confirmado (C02+C03 FAIL); re-APPLY B aguarda **SIM B**; C/D depois |
| Segurança real ≠ zero Advisor | 38 warnings restantes esperados (DEFINER lint + leaked); 9 RLS deny-all intencionais |)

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

## 4. Pacotes B / C / D (prontos — agente **não** APPLY)

Ordem: **B → C → D**. B precisa **re-APPLY** após rollback. C/D tip-ready, **só após B validado**. Cada um: VERIFY-BEFORE (ou evidência AFTER pós-rollback) → `sim` → APPLY → VERIFY-AFTER.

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

**Pré-APPLY / pós-rollback:** B02/B03 = **WARN** **ou** AFTER-B C02/C03 = **FAIL** (equivalente). B05/C05 = **WARN aceitável**. Se C02+C03 já PASS → não re-APPLY.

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
| **M3** | Segurança Supabase | **PENDING residual** — #64 merged; A ACCEPTED; B aplicado→rollback→**re-APPLY pendente**; C/D DRAFT ready; Advisor re-export owner |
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
| APPLY prod (agente) | **0** nesta run — owner já fez APPLY+ROLLBACK B fora do agente; tip ainda DRAFT |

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
3. ~~Colar **VERIFY-BEFORE B/C/D**~~ → **feito** (14 PASS · 5 WARN · 0 FAIL). B05 aceitável.
4. ~~APPLY B + VERIFY AFTER~~ → feito ~17h01 (5 PASS · 1 WARN) → ~~ROLLBACK B~~ ~17h03 (**engano**) → AFTER confirma **C02+C03 FAIL**.
5. **Pedir SIM B (re-APPLY)** → colar APPLY B → VERIFY AFTER B (esperar C01–C04 PASS; C05 WARN OK) → smoke board Premium. **Não** executar ROLLBACK no fluxo normal.
6. Após B OK: **SIM C** (friendship) → APPLY C → VERIFY-AFTER friendship → smoke amigos/search. *(pacote pronto; não agora)*
7. Após C OK: **SIM D** → APPLY D → VERIFY-AFTER D → smoke desafios. *(pacote pronto; não agora)*
8. Colar **VERIFY RLS nine** → 9× PASS deny-all.
9. **Re-export Advisor** no Dashboard (agente não roda) — listing deve continuar ausente.
10. Decisão leaked / Pro (opcional).
11. E2E Free: export `UTIME_E2E_FREE_EMAIL` + `UTIME_E2E_FREE_PASSWORD` → `npm run e2e:auth` — nunca vitalícios.
12. **Não** ativar webhook RC; **não** desligar RLS; **não** APPLY sem `sim`; **não** ROLLBACK salvo emergência.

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
| 4 | Pacote B pronto? | **Sim** — tip idempotente (`CREATE OR REPLACE` + `REVOKE`); pós-rollback C02+C03 FAIL = pré-APPLY; aguarda **SIM B** (re-APPLY). |
| 5 | Pacote C (friendship) pronto? | **Sim** — ambos overloads; REVOKE-only; **não aplicado** — só **após B validado**. |
| 6 | Pacote D pronto? | **Sim** — REVOKE-only; settle interno + cron preservados; **não aplicado** — só **após C**. |
| 7 | 9 RLS sem policy? | **ACCEPTED WITH JUSTIFICATION** cada uma (deny-all + DEFINER/REVOKE); VERIFY RO novo; sem policies inventadas. |
| 8 | Só B/C/D são FIX REQUIRED no DEFINER? | **Sim.** Demais SAFE / ACCEPTED INTENTIONAL com justificação. |
| 9 | Leaked password? | **PENDING/INFO Free** — mitigações documentadas; **não** implementado HIBP cliente; sem Pro. |
| 10 | Free/Premium/lifetime no código? | **PASS** revalidação unitária; lifetime não revoga; E2E BLOCKED. |
| 11 | tsc / lint / test / CF / smoke? | **PASS** / **PASS** / **PASS** (52+57). CF prod **SUCCESS**. `utime.app.br` **200**. E2E BLOCKED. |
| 12 | GO ou NO-GO RevenueCat? | **NO-GO** até: B reaplicado + C + D + VERIFY AFTER pastes + Advisor re-export (+ E2E desejável; O1/O7–O9 externos). |
| 13 | Rollback B confirmado? | **Sim** — AFTER-B **C02 FAIL + C03 FAIL**; C01/C04/C06 PASS; C05 WARN design. |
| 14 | Re-APPLY B é seguro? | **Sim** — `CREATE OR REPLACE` + `REVOKE` idempotente vs DB pós-rollback. |

---

## Apêndice — honestidade M3

- A **parcialmente feito** no Dashboard ≠ M3 PASS.
- B foi aplicado e **revertido por engano** — prod **não** está hardenido em close_elapsed até re-APPLY.
- C/D **DRAFT ready ≠ fixed em prod**; pacotes tip OK, mas **não** são o próximo comando.
- FIXED avatars exige: (1) prod harden ✓ (2) VERIFY por QUAL ✓ (3) fontes SQL sem broad ✓.
- M3 **não** fecha até B+C+D aplicados **ou** ACCEPTED WITH JUSTIFICATION explícita do owner com risco residual aceito.
- Agente: **0 APPLY / 0 ROLLBACK** nesta run; **0 secrets**; E2E BLOCKED.
- B05 / AFTER-B C05 WARN = design tip (`circle_rank_as_of` sem close); **não** regressão; board+traj+cron cobrem fechamento.
- Emergência apenas: `ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql` existe — **NÃO EXECUTAR** no fluxo normal (foi o engano das 17h03).

---

## Pedido owner — **SIM B** apenas (re-APPLY)

Estado atual = pré-hardening (C02+C03 FAIL). Autorizar **somente** re-aplicar pacote B:

1. Colar `supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` no SQL Editor prod (**único SQL mutável agora**).
2. Colar `supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` — esperar **C01–C04 PASS** (C05 WARN OK; C06 PASS).
3. Smoke Premium: board semana/mês/ano.

**ROLLBACK:** arquivo de emergência no tip — **NÃO EXECUTAR** salvo pedido explícito pós-incidente. **Não** é passo do fluxo normal.

**Esperado VERIFY AFTER B (pós SIM):**

| Row | Esperado |
|---|---|
| C01_present | PASS |
| C02_no_client_execute | PASS (`auth_exec=false`) |
| C03_auth_premium_gate_in_body | PASS (uid + premium + limit 2) |
| C04_board_still_gates_close | PASS |
| C05_rank_still_gates_close | WARN (design) |
| C06_trajectory_still_gates_close | PASS |

**Preserva:** ranking/pódios/trophies/friends/challenges/data/lifetime/math/visual — APPLY B só REVOKE EXECUTE cliente + gate premium/limit no corpo de `circle_close_elapsed`; cron ilimitado mantido.  
**Não** aplicar friendship C nem D nesta autorização — ficam prontos no tip para depois de B validado.
