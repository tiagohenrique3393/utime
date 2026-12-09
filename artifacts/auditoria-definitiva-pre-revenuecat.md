# UTime — Auditoria definitiva pré-RevenueCat

**Repo:** `tiagohenrique3393/utime`  
**Tip `main` pós-merge PR #61:** `1558ff3`  
**Branch de origem:** `cursor/auditoria-m3-seguranca-7c64` (PR #61 — prepare-only + este relatório)  
**Data:** 2026-12-09  
**Modo:** READ-ONLY em prod; zero APPLY; zero webhook RC; zero alteração visual/regras; zero inventário Advisor inventado.

---

## 0. Veredito

**PENDENTE: UTIME AINDA NÃO LIBERADO PARA A PRÓXIMA ETAPA.**

Bloqueadores reais (não cosméticos):

1. **M3 residual crítico** — listagem Storage `avatars_public_read` + `circle_close_elapsed` executável por cliente (DRAFTS prontos, **APPLY não autorizado**).
2. **Advisor 0/39/9** — totais owner confirmados; **export linha a linha ausente** → M3 não pode ser declarado fechado.
3. **E2E auth** — secrets `UTIME_E2E_*` ausentes → smoke autenticado BLOCKED.
4. **O1 legal** — docs em `1.2-draft`; dados fiscais não inventados.
5. **RC/Apple/Google externo** — comercial/jurídico/lojas ainda fora do repo.

CI verde ≠ aprovação funcional/segurança. Esta rodada **não** libera integração RevenueCat.

---

## 1. Reconciliação (Phase A)

| Item | Estado |
|---|---|
| PR #60 | **MERGED** `22a220c` — docs pré-RC; CF Workers Builds **SUCCESS** (`2026-12-09T19:19:04Z`) |
| PR #61 | **MERGED** `1558ff3` — M3 + auditoria definitiva prepare-only; CF prod **SUCCESS** (`2026-12-09T19:52:32Z`, build `9d1a58dd-4fde-40e6-9229-6bf1a050bcd2`) |
| Owner paste | M2 D01–D06 **PASS**; M3 V01–V07 **PASS**; Advisor **0 errors / 39 warnings / 9 suggestions** (sem export) |
| Lifetime 2/2 + `protect_profile_plan` | **PASS** prévio R08/R09 — não reaberto |
| Deploy → SQL? | **NÃO** — `wrangler.toml` só `npx expo export --platform web`; sem `.github/workflows` de migrate; scripts ISO usam Postgres **local** |
| Prod HTTP | `https://utime.app.br` **200** (+ `/suporte`, `/termos`, `/privacidade` **200**) |

**Regressão pós-merges recentes:** nenhuma detectada no tip `22a220c` (tsc/lint/test PASS nesta sessão; smoke HTTP OK).

---

## 2. Quadro M1–M12 consolidado

| ID | Tema | Status | Evidência desta rodada |
|---|---|---|---|
| **M1** | Inventário users/profiles/consent/lifetime (R01–R10) | **PASS** / VALIDADO | #59; não reaberto |
| **M2** | Desafios 7/14/21/28 + legado 30 | **PASS** (owner D01–D06) | Código+unit PASS; owner paste PASS; APPLY não refeito |
| **M3** | Segurança Supabase / avatars / DEFINER / Advisor | **PENDENTE residual** | V01–V07 PASS owner; residual listagem+close+Advisor export |
| **M4** | Vitalícios Tiago & Francine | **PASS** / VALIDADO | R08/R09; protect_profile_plan |
| **M5** | Validação funcional | **PASS** local / **BLOCKED** E2E | tsc/lint/52+42 PASS; E2E sem secrets |
| **M6** | Suporte FAQ / mailto | **PASS** código / **PENDING** caixa | `utimesuporte@gmail.com`; DNS N/A |
| **M7** | Legal termos/privacidade | **PASS** draft / **BLOCKED** O1 | `LEGAL_DOC_VERSION=1.2-draft` |
| **M8** | Versões definitivas O9 | **BLOCKED** | até O1 |
| **M9** | O8 PF / Apple / Data Safety | **PENDING** jurídico | checklist docs |
| **M10** | RevenueCat comercial | **BLOCKED** prep-only | stubs; webhook **off**; R$ 139,90 ref. |
| **M11** | Contas/contratos lojas | **BLOCKED**/externo | checklist §16 |
| **M12** | Backfill legal metadata | **N/A** | R06=0 |

---

## 3. Contagens

| Métrica | Valor |
|---|---|
| Áreas M1–M12 auditadas | **12** |
| PASS / VALIDADO (sem residual crítico) | **M1, M2, M4, M12(N/A)** + partes M5/M6/M7 draft |
| FAIL estrutural novo nesta sessão | **0** |
| Fixes de código de produto aplicados | **0** (só docs/SQL prepare) |
| Advisor | **0 errors / 39 warnings / 9 suggestions** (totais); **0/39+9 linha a linha** |
| Testes | `tsc` 0 · `lint` 0 · unit **52** · SQL static **45** (incl. M3 complementar) · E2E **BLOCKED** |
| SQLs APPLY executados | **0** |
| DRAFTs preparados (não aplicados) | **2** (avatars list; close_elapsed) + ROLLBACKs + VERIFY-POST |

---

## 4. M3 — residual e DRAFTs (não aplicados)

### 4.1 Avatars — listagem vs display

| Fato | Evidência |
|---|---|
| Policy ampla `avatars_public_read` | `supabase/avatars.sql` — SELECT `bucket_id='avatars'` para anon+authenticated |
| Display app | `avatarObjectUrl` → `/storage/v1/object/public/avatars/{path}` — **não** usa list |
| Write own | insert/update/delete pasta `auth.uid()` |
| Círculo | `circle_avatars` RPC paths + URL pública |
| Risco | Enumeração via Storage API list | **vulnerabilidade confirmada (código)** |

**DRAFT:** `PREPARE-PROD-avatars-list-hardening-DRAFT.sql` — remove SELECT amplo; adiciona `avatars_select_own`; **mantém bucket public=true**.  
**VERIFY-POST:** `VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql`  
**ROLLBACK:** `ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql`

Cenários pós-APPLY (lógica):

| Ator | Ação | Esperado |
|---|---|---|
| anon | GET URL path conhecido | OK |
| anon | `storage.list` | FAIL |
| Free/Premium | list/update/delete pasta própria | OK |
| Free/Premium | mutate pasta alheia | FAIL |
| Free/Premium | ver avatar ranking (path conhecido) | OK |

### 4.2 `circle_close_elapsed`

| Fato | Evidência |
|---|---|
| SECURITY DEFINER, `search_path=''` | `circle-friends-fix.sql` |
| GRANT authenticated | permite RPC direta |
| Sem `auth.uid()` / sem default limit | Free autenticado pode fechar até 800×3 |
| Callers app | **não** chamam RPC direta — só `circle_board` / trajectory (DEFINER + premium + `close_limit=2`) |
| Cron | `auth.uid()` null, ilimitado (intencional) |

**DRAFT refinado nesta rodada:** REVOKE EXECUTE de `authenticated` + gate Premium/limit se actor≠null (defesa). Compatível com ranking semana/mês/ano via board.  
Arquivos: `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql`, `ROLLBACK-…`, `VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql`.

### 4.3 Advisor 39+9

- Totais: owner.  
- Export linha a linha: **AUSENTE**.  
- Hipóteses de código (não inventar IDs Advisor): storage SELECT permissivo; DEFINER volume; RLS deny-all intencional; leaked password Free; etc. — marcadas *hipótese até export*.  
- **M3 NÃO fechado** sem classificação 1:1.

### 4.4 Status M3

**PENDING residual** — V01–V07 PASS ≠ M3 security closed.

---

## 5. Phase C — evidências por área

| # | Área | Resultado | Nota |
|---|---|---|---|
| 1 | Supabase security (SQL repo) | **AUDITED** + residual M3 | inventário DEFINER; policies; plan trigger |
| 2 | Jornada conta signup→delete | **PASS** estático/unit | sem ops destrutivas em contas reais |
| 3 | MAN/WOMAN | **PASS** preservado | sem redesign nesta rodada |
| 4 | Hábitos / Meu Dia | **PASS** unit | checkin/home/habit-* |
| 5 | Progress charts dia/sem/mês/ano | **PASS** unit | progress-math / wellbeing / charts |
| 6 | Sono/humor/hidro/circadiano + gates | **PASS** unit | Free trava sem/mês/ano (`progress-access`) |
| 7 | Pilares + constância cores | **PASS** | `<70` below/vermelho; `70–<100` meta/verde; `100` star/dourado (`constancy.ts` + `constancy-colors.ts`) |
| 8 | Círculo ranking/amigos/ciclos | **PASS** unit/SQL static | Premium gate overlays; residual close_elapsed |
| 9 | Desafios 7/14/21/28 + 30 | **PASS** | owner D01–D06 + unit |
| 10 | Free/Premium matrix + R$139,90 | **PASS** definição | never client-grant; billing off |
| 11 | Lifetime × futuro RC | **DOCUMENTED** | `shouldApplySubscriptionGrant` não rebaixa lifetime |
| 12 | Suporte/FAQ/legal/mailto | **PASS** código | legal draft; O1 BLOCKED |
| 13 | E2E | **BLOCKED** | ver §7 secrets |
| 14 | Perf/smoke | **PASS** local + HTTP | tsc/lint/test; utime.app.br 200 |

---

## 6. Protocolo SQL (Phase D)

| Estágio | Avatars | close_elapsed |
|---|---|---|
| VERIFY RO (pré) | `VERIFY-PROD-avatars-security-READ-ONLY.sql` + `VERIFY-PROD-m3-security-complementar-READ-ONLY.sql` | idem S02 |
| APPLY | `PREPARE-PROD-avatars-list-hardening-DRAFT.sql` | `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` |
| ROLLBACK | `ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql` | `ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql` |
| VERIFY POST | `VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql` | `VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` |

**Regra:** VERIFY nunca chama funções com side-effect (`circle_close_elapsed` **não** aparece em VERIFY). APPLY só com **sim** explícito do owner. Merge de DRAFT SQL no Git **não** executa em prod (CF não migra).

---

## 7. Checklist ÚNICO do owner (ordem)

1. **Exportar Advisor** — Database + Auth Advisors: **39 warnings + 9 suggestions** linha a linha (código lint, objeto, mensagem) — CSV/JSON/colar. *(pedido único §8)*  
2. Colar `VERIFY-PROD-m3-security-complementar-READ-ONLY.sql` (RO).  
3. Autorizar ou rejeitar APPLY dos 2 DRAFTs (avatars + close_elapsed); se sim → APPLY → VERIFY-POST → smoke upload/círculo/board.  
4. Provisionar Free **descartável** + secrets `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` (nunca vitalícios) → `npm run e2e:auth`.  
5. Confirmar recebimento em `utimesuporte@gmail.com`.  
6. **O1** — nome civil, ID fiscal, endereço → docs definitivos (hoje `1.2-draft`).  
7. O8 jurídico PF / Apple 5.1.1(ix) / Data Safety.  
8. O7 RC + Apple/Google + produto anual + webhook **só quando pronto** (permanece off).  

**Não fazer agora:** APPLY sem auth; webhook on; inventar CPF/CNPJ; DELETE órfãos Auth; testar em Tiago/Francine; upsell Pro só por leaked password.

---

## 8. Pedido exato — export Advisor

No **Supabase Dashboard** do projeto UTime:

1. **Database** → **Advisors** (Security) — exportar/listar **cada warning** (esperado ~39).  
2. **Auth** → security / Advisors — incluir suggestions (ex.: leaked password; esperado no total de ~9 suggestions).  
3. Formato aceito: CSV, JSON ou colagem texto com colunas mínimas:  
   `level | lint_code | object_type | object_name | message`  
4. Anexar no chat/PR — **sem isso a §Advisor permanece aberta**.

---

## 9. Dependências externas RC / Apple / Google

| Item | Status |
|---|---|
| Conta Apple Developer + ASC | externo |
| Google Play Console | externo |
| Projeto RevenueCat | externo |
| Produto `utime_premium_annual` (ref. R$ 139,90) | definição no app; loja manda |
| Entitlement `premium` · Offering `default` | prep docs |
| SDK Purchases + EAS/dev build | não integrado |
| Webhook autenticado + edge | tabela prep; **runtime off** |
| Sandbox ≠ prod | contrato em `revenuecat-prep.ts` |
| Textos jurídicos definitivos | BLOCKED O1 |
| Submissão lojas | BLOCKED |

---

## 10. Evidências links

| Evidência | Link / valor |
|---|---|
| PR #60 merged | https://github.com/tiagohenrique3393/utime/pull/60 → `22a220c` |
| PR #61 merged | https://github.com/tiagohenrique3393/utime/pull/61 → tip `1558ff3` |
| CF prod tip `1558ff3` | SUCCESS — https://github.com/tiagohenrique3393/utime/runs/148614572201 · Build `9d1a58dd-4fde-40e6-9229-6bf1a050bcd2` |
| CF tip anterior `#60` | SUCCESS `22a220c` — Build `5e31b9d3-7d31-4f06-aaff-811bf3842df9` |
| Prod | https://utime.app.br → HTTP **200** (home/suporte/termos) |
| Relatório M3 complementar | `artifacts/auditoria-m3-seguranca-complementar.md` |
| Owner lista | `docs/owner-acoes-manuais.md` |

---

## 11. Publicação segura (Phase E)

- Conteúdo PR #61 = docs + VERIFY RO + DRAFT/ROLLBACK/VERIFY-POST — **não** dispara migrate no Cloudflare.  
- **MERGED** em `1558ff3` (2026-12-09T19:47:37Z); CF Workers Builds **SUCCESS**; HTTP prod **200**.  
- APPLY dos DRAFTs continua **manual** e **bloqueado** até autorização owner — merge **não** executou SQL em prod.

---

## 12. RevenueCat prep (Phase F — sem integração)

Prep estrutural OK (`docs/revenuecat-prep.md`, stubs, tabela eventos, never client-grant, lifetime coexistence).  
Integração SDK/webhook/billing: **não iniciada** e **não liberada** por este veredito.
