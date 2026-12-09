# UTime — Auditoria M3 final pré-RevenueCat (2026-12-09)

**Repo:** `tiagohenrique3393/utime`  
**Base `origin/main` tip:** `a36dca5` (merge PR #63)  
**Branch:** `cursor/auditoria-m3-final-pre-rc-7c64`  
**Modo:** sync repo + VERIFY/PREPARE/docs. **Zero** APPLY prod nesta rodada. **Zero** RevenueCat. **Zero** mudança visual / regra de negócio.

**Advisor prod (owner 2026-12-09):** **0 errors · 38 warnings · 9 info/suggestions**  
(antes: 0/39/9 — saiu `public_bucket_allows_listing` via Dashboard rewrite; **não** via nosso APPLY A.)

---

## 0. GO/NO-GO RevenueCat + status M3

| Decisão | Valor |
|---|---|
| **GO RevenueCat integração?** | **NO-GO** |
| Motivo | M3 ainda **PENDING**: A parcialmente feito no Dashboard (listagem) + repo agora sync; **B/C/D não aplicados**; leaked password Free; E2E auth BLOCKED; O1/O7/O8/O9 externos |
| **M3 status** | **PENDING residual** — A=ACCEPTED Dashboard + FIXED repo VERIFY/SQL; B/C/D = FIX DRAFT até APPLY autorizado |
| Segurança real ≠ zero Advisor | 38 warnings restantes esperados (DEFINER lint + leaked); 9 RLS deny-all intencionais |

---

## 1. Avatars — prod Dashboard, 42501, PASS↔broad, sync

### 1.1 Estado prod (owner confirmado)

| Item | Estado |
|---|---|
| Policy nome `avatars_public_read` | **Ainda existe** |
| Role | **authenticated only** (sem anon) |
| USING | `bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)` |
| INSERT/UPDATE/DELETE own | Preservados |
| Bucket `public` | **true** (URL `/object/public/...`) |
| Advisor `public_bucket_allows_listing` | **Removido** (Dashboard, não APPLY A) |
| Nosso DRAFT A original (drop+rename) | **Nunca aplicado** |

### 1.2 Recomendação end-state

**Manter** `avatars_public_read` endurecida (authenticated + folder) — **ACCEPTED**.

Motivos: Advisor listing já limpo; least surprise vs drop→`avatars_select_own`; mesmo efeito de segurança; display não depende de SELECT policy.

### 1.3 ERROR 42501

`ALTER POLICY` exige ownership da tabela. `storage.objects` é owned by **`supabase_storage_admin`**. SQL Editor como `postgres` (não superuser / não owner) → **ERROR 42501**.

| Caminho | Status |
|---|---|
| Dashboard Storage → Policies | **Suportado** (foi o caminho prod) |
| `ALTER POLICY` SQL Editor | **Bloqueado** 42501 |
| `DROP POLICY` + `CREATE POLICY` SQL Editor | Pode falhar pelo mesmo ownership; testar; se 42501 → só Dashboard |
| Repo DRAFT A | DROP+CREATE alinhado ao Dashboard (só se VERIFY falhar / broad reaparecer) |

### 1.4 Por que VERIFY deu PASS e depois “broad reapareceu” (evidência)

| Hipótese | Veredito | Evidência |
|---|---|---|
| V04 PASS só pelo **nome** `avatars_public_read` | **PROVADA** | `VERIFY-PROD-avatars-security` antigo: `public_read >= 1` sem checar `qual` |
| S03 WARN só se qual amplo; PASS só se `public_read=0` + `select_own` | **PROVADA** | Após Dashboard harden: S03 caía em **INFO** (nome existe + qual com uid → nem WARN nem PASS antigo) |
| POST-APPLY P01 falhava se nome existisse | **PROVADA** | Antigo P01 exigia `public_read=0` — Dashboard state = FAIL falso |
| Confusion presença vs conteúdo | **PROVADA** | Nome mantido; conteúdo mudou |
| Nosso DRAFT A drop+rename aplicado | **DESCARTADA** | Owner: Dashboard rewrite; DRAFT A nunca autorizado |
| Migration/script recriou broad após edit | **POSSÍVEL residual** | `avatars.sql` / `APPLY-PROD-avatars-CONSOLIDATED.sql` **ainda tinham** SELECT amplo até este PR — re-APPLY recriaria broad |
| Algo “reapareceu” sem re-APPLY | Sem evidência prod logs; se VERIFY misturou V04(name) com S03(qual), aparenta oscilação |

### 1.5 Sync desta rodada (FIXED repo)

| Artefato | Mudança |
|---|---|
| `supabase/avatars.sql` | SELECT endurecido (authenticated+folder); sem anon amplo |
| `APPLY-PROD-avatars-CONSOLIDATED.sql` | Idem |
| `PREPARE-PROD-avatars-list-hardening-DRAFT.sql` | Alinhado Dashboard; docs 42501; só se VERIFY falhar |
| `ROLLBACK-…` | Mantém restauração ampla (emergência; marcado LEGADO) |
| `VERIFY-POST-APPLY-avatars-…` | P01–P05: **qual** + `broad_select`; aceita public_read harden OU select_own |
| `VERIFY-PROD-avatars-security` V04 | FAIL se broad; PASS só com QUAL endurecido |
| S03 / P_S03 | PASS com QUAL harden; WARN se `broad_select>0` |
| `delete-account.sql` comentário | Sync |

**APPLY A nesta run:** **não** — Dashboard já suficiente se VERIFY-POST P01–P05 PASS no paste owner.

---

## 2. Matriz Advisor 38 warnings + 9 suggestions

Fórmula atualizada: **37** DEFINER/`function_search_path_mutable` (+ lint DEFINER) + **1** `auth_leaked_password_protection` = **38 warnings**; + **9** `rls_enabled_no_policy` = **47** findings Advisor (0 errors).  
(`public_bucket_allows_listing` saiu → 38w vs 39w.)

### 2.1 Linhas A01–A37 — DEFINER (WARN search_path)

Ver §3. Classificação por código: SAFE / FIX REQUIRED (B/C/D) / INTENTIONAL.  
Nota: repo já usa `set search_path = ''` nas 37; Advisor pode continuar listando superfície DEFINER — **não** ALTER cosmético só para silenciar.

### 2.2 Linhas A38–A46 — RLS no policy (SUGGESTION/INFO)

Ver §5. Todas **INTENTIONAL deny-all**.

### 2.3 Linha A47 — leaked password

**PENDING/INFO** Free plan — §6.

### 2.4 Linha A48 (antes) — public bucket listing

**FIXED em prod (Dashboard)** + **FIXED repo sync** esta branch. Residual: re-VERIFY S03/V04/P01–P05.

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
| A38–A46 | 9 tabelas RLS | rls_enabled_no_policy | Nenhum p/ cliente | INTENTIONAL deny-all | INTENTIONAL |
| A47 | Auth | leaked_password | Médio | Free limit; mitigações | PENDING/INFO |
| A48 | bucket avatars | public_bucket_allows_listing | Alto→mitigado | Dashboard + repo sync | **FIXED**/ACCEPTED |

\*SAFE* se `utime_require_premium` overlays em prod (VERIFY S09).

---

## 3. 37 DEFINER — tabela compacta

Lista owner (37). Categorias: desafios 7 · círculo 23 · perfil 5 · plan/ranking 2.

| # | Assinatura | Classificação | Notas |
|---|---|---|---|
| 1 | `challenge_sign(...)` | **PASS** / SAFE | auth+premium+own |
| 2 | `challenge_checkin(uuid,text)` | **PASS** / SAFE | idem |
| 3 | `challenge_acknowledge(uuid)` | **PASS** / SAFE | idem |
| 4 | `challenge_replace(uuid)` | **PASS** / SAFE | idem |
| 5 | `challenge_state()` | **PASS** / SAFE | chama settle interno |
| 6 | `challenge_contract(uuid)` | **PASS** / SAFE | own |
| 7 | `settle_challenge_contracts(timestamptz)` | **PENDING** FIX → D | GRANT auth; REVOKE seguro |
| 8 | `circle_avatars(uuid[])` | **PASS** / SAFE | limit 200 |
| 9–10 | `circle_are_friends_as_of` (2) | **PENDING** FIX → C | oráculo; REVOKE |
| 11–14 | accept/remove/add/decline_friend | **PASS** / SAFE | auth.uid |
| 15 | `circle_search(text)` | **ACCEPTED** INTENTIONAL | rate 30/10min; enum e-mail residual |
| 16–18 | rank_as_of / board / trajectory | **PASS** / SAFE* | premium + close_limit |
| 19 | `circle_state()` | **PASS** / SAFE* | |
| 20 | `circle_close_elapsed()` | **PENDING** FIX → B | massa; REVOKE+gate |
| 21–22 | friend_faces / history | **PASS** / SAFE | |
| 23–24 | ranking_habit / sync_habit_log | **ACCEPTED** INTENTIONAL | helper/trigger |
| 25–26 | ensure_handle / habit_counts | **PASS** / SAFE | uid=auth |
| 27–28 | enroll / leave | **PASS** / SAFE* | |
| 29–30 | protect_handle / date_frozen | **ACCEPTED** INTENTIONAL | trigger/helper |
| 31–34 | profile_* | **PASS** / SAFE | |
| 35 | `delete_own_account(...)` | **PASS** / SAFE | JWT fresco |
| 36 | `utime_my_plan()` | **PASS** / SAFE | só sessão |
| 37 | `utime_ranking()` | **ACCEPTED** INTENTIONAL | ranking global |

Fora da lista 37 (internos / REVOKE): `challenge_is_premium`, lifetime helpers, `utime_require_premium`, `purge_account_exit_survey`, `handle_new_user` — **ACCEPTED**.

---

## 4. Prioridade — hipóteses com evidência

| Alvo | Hipótese risco | Veredito | Evidência |
|---|---|---|---|
| `settle_challenge_contracts` | Cliente EXECUTE desnecessário | **PROVADA** (médio) | `desafios.sql` GRANT authenticated; own-only se uid; cron global se null; **src sem** `rpc('settle_challenge_contracts')`; callers DEFINER desafios | → **DRAFT D** |
| `circle_close_elapsed` | Fechamento massa por Free auth | **PROVADA** (alto) | GRANT auth; sem auth.uid no corpo canônico `circle.sql`; até 800×3; **src sem** RPC direta; board DEFINER seta `close_limit=2` | → **DRAFT B** |
| `circle_are_friends_as_of` | Oráculo amizade 3º | **PROVADA** (médio) | GRANT auth; sem viewer=auth.uid; **src sem** RPC direta; board/search DEFINER | → **DRAFT C** |
| `circle_ensure_handle` | Elevação cross-user | **DESCARTADA** | `uid is distinct from auth.uid` → exception |
| `circle_habit_counts` | Leitura alheia | **DESCARTADA** | idem uid=auth |
| `circle_avatars` | Leak paths | **DESCARTADA** (aceitável) | auth required; limit 200; own OU membership ativa |
| `circle_sync_habit_log` | Superfície cliente | **DESCARTADA** como RPC risco | trigger DEFINER; sync own events; não é RPC de cliente |
| `circle_protect_handle` | Bypass handle | **DESCARTADA** | trigger + GUC `utime.allow_handle` |
| `delete_own_account` | Delete alheio | **DESCARTADA** | auth.uid + JWT iat ≤10min; app limpa pasta própria |
| `utime_my_plan` | Elevação plan | **DESCARTADA** | só `auth.uid`; `utime_ensure_lifetime_plan(actor)` |

---

## 5. Nove RLS enabled, no policy

| Tabela | Conclusão | Evidência |
|---|---|---|
| `account_exit_survey` | **INTENTIONAL deny-all** | RLS + `REVOKE ALL` cliente; insert só via `delete_own_account` DEFINER |
| `circle_closures` | **INTENTIONAL** | escrita `circle_close_elapsed` DEFINER; REVOKE anon |
| `circle_events` | **INTENTIONAL** | sync trigger DEFINER |
| `circle_memberships` | **INTENTIONAL** | enroll/leave DEFINER |
| `circle_personal_habits` | **INTENTIONAL** | DEFINER |
| `circle_results` | **INTENTIONAL** | close DEFINER |
| `circle_setup` | **INTENTIONAL** | DEFINER |
| `revenuecat_webhook_events` | **INTENTIONAL protect** | REVOKE+RLS; webhook **off**; **não** criar policy authenticated |
| `utime_schema_migrations` | **INTENTIONAL protect** | REVOKE+RLS; sem acesso cliente |

**Não** desabilitar RLS; **não** adicionar policies permissivas para limpar Advisor.

---

## 6. Leaked password (Free / Pro)

| Plano | Capacidade |
|---|---|
| **Free** | Sem toggle HIBP nativo Auth no Dashboard (limitação Supabase) |
| **Pro+** | Auth → leaked password protection (HIBP) |

**Mitigações Free (documentar; sem upgrade pago nesta missão):**

1. Dashboard Auth: password min length ≥ **8** (app ainda pode ter min 6 — melhoria futura de produto, fora deste PR).
2. Opcional: check HIBP k-anonymity no cliente no signup (não implementado aqui).
3. MFA disponível no Free Auth — owner decide.
4. Não tratar ausência do toggle como “zero risco” artificial.

**Status:** **PENDING/INFO** — aceitável pré-RC se owner ciente; não bloqueia SQL M3 A–D, mas entra no checklist GO comercial.

---

## 7. Pacotes APPLY A/B/C/D

| Pacote | Objetivo | Status vs prod | Ação |
|---|---|---|---|
| **A** avatars list | Endurecer SELECT | **Dashboard já endureceu**; repo sync este PR | **ACCEPTED** se VERIFY-POST PASS; DRAFT A só se broad reaparecer |
| **B** `circle_close_elapsed` | REVOKE auth + gate premium/limit | **Não aplicado** | **PENDING** — APPLY com `sim` explícito |
| **C** `friends_as_of` | REVOKE auth ambos overloads | **Não aplicado** | **PENDING** |
| **D** `settle_challenge_contracts` | REVOKE auth | **Não aplicado** | **PENDING** |

Ordem sugerida se autorizar: **B → C → D** (A já Dashboard). Independentes. Cada um exige VERIFY-POST.

Arquivos: `PREPARE-PROD-*-DRAFT.sql` + `ROLLBACK-*` + `VERIFY-POST-APPLY-*`.

---

## 8. M1–M12 reconcile

| ID | Tema | Status |
|---|---|---|
| **M1** | Inventário R01–R10 | **PASS** / VALIDADO — não reaberto |
| **M2** | Desafios 7/14/21/28 + legado 30 | **PASS** (owner D01–D06) — não reaberto |
| **M3** | Segurança Supabase | **PENDING residual** — A ACCEPTED/FIXED repo; B/C/D DRAFT; Advisor 0/38/9 |
| **M4** | Vitalícios Tiago & Francine | **PASS** — não reaberto |
| **M5** | Validação funcional | **PASS** local / **BLOCKED** E2E secrets |
| **M6** | Suporte FAQ / mailto | **PASS** código / **PENDING** caixa |
| **M7** | Legal termos/privacidade | **PASS** draft / **BLOCKED** O1 |
| **M8** | Versões definitivas O9 | **BLOCKED** até O1 |
| **M9** | O8 PF / Apple / Data Safety | **PENDING** jurídico |
| **M10** | RevenueCat comercial | **BLOCKED** prep-only; webhook **off** |
| **M11** | Contas/contratos lojas | **BLOCKED**/externo |
| **M12** | Backfill legal metadata | **N/A** (R06=0) |

---

## 9. PR / tip / testes

| Item | Valor |
|---|---|
| Branch | `cursor/auditoria-m3-final-pre-rc-7c64` |
| Base | `main` @ `a36dca5` |
| Tip | `a06e2b0` (docs) · sync principal `7c72a82` |
| PR | **BLOCKED** create via integração (`Resource not accessible`); abrir manualmente: https://github.com/tiagohenrique3393/utime/compare/main...cursor/auditoria-m3-final-pre-rc-7c64?expand=1 |
| `npx tsc --noEmit` | **PASS** (0) |
| `npx expo lint` | **PASS** (0) |
| `npm test` | **PASS** — 54 tests / 0 fail |
| E2E `UTIME_E2E_*` | **BLOCKED** — secrets ausentes |
| APPLY prod | **0** nesta run |

### Matriz teste Free / Premium / lifetime (owner)

| Cenário | Conta | O quê | Esperado |
|---|---|---|---|
| Avatar upload + preview | Free descartável | upload pasta própria; GET public URL | OK |
| Avatar list root | anon / JWT Free | `storage.list('')` avatars | **FAIL** |
| Avatar list pasta própria | Free | list `auth.uid()` | OK |
| Círculo faces | Premium | board + avatars paths | OK |
| Close elapsed RPC direta | Free JWT | `rpc('circle_close_elapsed')` | hoje OK (risco); pós-B **FAIL** |
| Board Premium | Premium / lifetime | fecha 2 períodos via DEFINER | OK hoje e pós-B |
| Friends oracle | Free JWT | `rpc('circle_are_friends_as_of',…)` | hoje OK (risco); pós-C **FAIL** |
| Settle RPC direta | Free JWT | `rpc('settle_challenge_contracts')` | hoje OK; pós-D **FAIL** |
| Desafios state/sign | Premium | fluxo normal | OK (settle interno) |
| `utime_my_plan` | lifetime ×2 | plan premium pin | OK |
| Delete account | Free descartável | pasta própria + RPC | OK; **nunca** vitalícios |

---

## 10. Checklist owner

1. Colar **VERIFY-POST avatars** (`VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql`) → esperar P01–P05 **PASS** (confirma Dashboard).
2. Colar **S03/V04** atualizados (complementar + avatars security) → PASS com QUAL.
3. Autorizar **APPLY B → C → D** item a item (`sim` explícito) **ou** justificar ACCEPTED com risco residual documentado.
4. Após cada APPLY: VERIFY-POST correspondente + smoke Free/Premium da matriz §9.
5. Re-export Advisor (esperado: listing continua ausente; 37 DEFINER + leaked ± RLS suggestions).
6. Decisão leaked password / Pro (opcional).
7. E2E Free descartável com secrets (`UTIME_E2E_*`) — nunca vitalícios.
8. **Não** ativar webhook RC; **não** desligar RLS; **não** DELETE órfãos Auth; **não** re-APPLY `avatars` consolidado antigo de branches sem este sync.

---

## Apêndice — honestidade M3

- A **parcialmente feito** no Dashboard ≠ M3 PASS.
- Repo histórico tinha SELECT amplo até este PR → sem sync, próximo APPLY recriaria vulnerabilidade.
- FIXED avatars exige: (1) prod harden ✓ Dashboard (2) VERIFY por QUAL ✓ este PR (3) fontes SQL sem broad ✓ este PR.
- M3 **não** fecha até B/C/D aplicados **ou** ACCEPTED WITH JUSTIFICATION + evidência de risco residual aceito pelo owner.
