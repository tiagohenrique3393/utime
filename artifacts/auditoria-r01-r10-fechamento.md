# UTime — Auditoria pré-lançamento · fechamento R01–R10

**Repo:** `tiagohenrique3393/utime`  
**Tip `main` confirmado:** `7348484` (merge PR #58; inclui #57)  
**CF prod:** Workers Builds **SUCCESS** em `7348484` (`Workers Builds: utime`)  
**Branch desta entrega:** `cursor/auditoria-r01-r10-fechamento-7c64`  
**Data:** 2026-12-09  
**Modo:** zero DROP/TRUNCATE/DELETE/CASCADE/migração auto em prod; zero webhook; zero aceites fictícios; zero alteração visual; sem declarar teste não executado como PASS.

---

## 0. Pré-condições (obrigatórias)

| Check | Evidência | Status |
|---|---|---|
| Tip `main` | `git fetch` + `git rev-parse origin/main` → `73484846452be53f03d1583d2a25b5faf5e97ef3` | **PASS** |
| PR #57/#58 | Histórico: `371f060` (#57), `7348484` (#58) | **PASS** |
| CF SUCCESS | `check-runs` no commit: `Workers Builds: utime` → `conclusion=success` | **PASS** |
| Imagens R02/R03 | Sem assets recentes de paste SQL no repo; usado texto owner; gap de detalhe literal documentado | **INFO** |

---

## 1. Resultados owner R01–R10 → M1 **VALIDADO**

| ID | Resultado owner | Interpretação | Veredito |
|---|---|---|---|
| R01 | 9 auth / 6 profiles / 3 orphan auth / 0 profiles sem auth | Gap Auth→profile unidirecional; **não** profiles órfãos | **INFO** (esperado investigável) |
| R02 | 3 órfãos identificados | Detalhe e-mail/datas **parcialmente cortado** nas imagens → SQL classificação entregue (sem excluir/modificar) | **INFO** + gap |
| R03 | analisar perfis | Overview literal cortado; R07 já fecha distribuição de plano | **INFO** + gap |
| R04 | 0 consent em metadata | Nenhuma `terms_version` em Auth metadata consultada | **INFO** |
| R05 | 0 consent em profiles | Espelho legal vazio (coerente pós-DROP) | **INFO** |
| R06 | 0 recuperável meta→espelho | **Nada** a backfillar agora | **INFO** → M12 N/A |
| R07 | 2 Premium / 4 Free / 0 nulo | 6=2+4; sem planos nulos | **PASS** (distribuição coerente) |
| R08 | PASS vitalícios 2/2/2 | Tiago+Francine em Auth+profile+premium | **PASS** |
| R09 | PASS `protect_profile_plan` | Guard presente | **PASS** |
| R10 | PASS 4 cols legais + tabela RC (0 rows); webhook n/a | Estrutura RESTORE OK; webhook **não** avaliado (correto) | **PASS** |

**M1 = VALIDADO** com estes resultados. Paste integral R02/R03 **não** pedido: contagens + R07–R10 bastam para fechar inventário; detalhe de órfãos cobrado só se owner for agir sobre contas específicas (usar SQL novo abaixo).

### 1.1 Órfãos (3) — classificação e política

Sem e-mails literais (corte R02), classes possíveis:

| Classe | Heurística | Ação permitida nesta fase |
|---|---|---|
| **incompleto** | e-mail não confirmado e/ou nunca sign-in | Nenhuma — deixar; não criar profile |
| **teste_provavel** | padrão test/temp/exemplo no e-mail | Nenhuma — não criar profile; exclusão Auth só com auth + backup |
| **inconsistencia** | confirmado + já sign-in + sem profile | Investigar; profile mínimo `free` **só** com autorização explícita |

**SQL RO:** `supabase/AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql`  
**Consequências se restaurar profile:** conta passa a aparecer em contagens Free; gates Premium/Círculo/Desafios passam a resolver plano; **não** inventa onboarding nem consent.  
**Backups:** não documentados no repo — não assumir dump de Auth/profiles.  
**Proibido:** criar profiles em massa “para fechar 9=6”; DELETE/ALTER Auth; INSERT sem autorização.

### 1.2 Consent / legado / M12

- Novos cadastros: gates + metadata + espelho best-effort (**PASS** código).
- Legado: login **sem** forçar reaceitação; NULL = sem registro desta rodada (**PASS** / adequado).
- R04=R05=R06=0 → **M12 NÃO APLICÁVEL** até existir metadata real. Zero fictício.

---

## 2. Desafios 7/14/21/28 + 28 bolinhas + legado 30

| Camada | Evidência | Status |
|---|---|---|
| Código | `CHALLENGE_DURATIONS=[7,14,21,28]`; `LEGACY=30`; `dayMarks(…,28)` → 28; testes unitários | **PASS** |
| SQL fonte | `desafios.sql` contracts (7,14,21,28,30); drafts (7,14,21,28) | **PASS** (repo) |
| Prod constraint | VERIFY unificado D01–D06 entregue; APPLY existente | **PENDING** M2 owner |
| Visual | sem mudança nesta rodada | **PASS** |

Artefato novo: `supabase/VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql` (paste único).

---

## 3. Segurança (avatars / RLS / RPC / secrets / Advisors)

| Tema | Achado | Status |
|---|---|---|
| Avatars Storage | policies pasta `auth.uid()`; bucket público leitura; insert/update/delete own; `protect_avatar_path`; `circle_avatars` SECURITY DEFINER + auth + limit 200 | **PASS** estático |
| VERIFY prod | `VERIFY-PROD-avatars-security-READ-ONLY.sql` (V01–V08) | **PENDING** M3 owner |
| Advisor Dashboard | não substituível por SQL — V08 INFO | **PENDING** M3 |
| Client secrets | rejeita `service_role`; só anon key | **PASS** (unit) |
| Isolamento own-row | schema RLS hábitos/hidratação/sono/desafios/círculo | **PASS** estático |
| CI migrate SQL? | wrangler = `expo export` only | **PASS** |
| Fake payments | `clientMayGrantPremium()===false`; stubs compra | **PASS** |

---

## 4. Free / Premium / vitalícios / R$ 139,90

| Item | Evidência | Status |
|---|---|---|
| Distribuição | R07 2/4/0 | **PASS** |
| Vitalícios | R08 2/2/2 | **PASS** |
| Protect | R09 | **PASS** |
| Prep preço | catálogo + FAQ R$ 139,90; “ainda não ativas” | **PASS** prep |
| Cobrança | stubs; webhook off; R10 rows=0 | **PASS** (não ativar) |

---

## 5. Testes desta sessão

| Comando | Resultado |
|---|---|
| `npm run typecheck` | **PASS** (exit 0) |
| `npm run lint` | **PASS** (exit 0) |
| `npm test` | **PASS** — 52 unit + SQL static (incl. 3 novos) exit 0 |
| `npm run e2e:auth` | **BLOCKED** (sem `UTIME_E2E_*`) — **não** declarado PASS |

---

## 6. Suporte / Legal / Lojas·RC

| Tema | Status |
|---|---|
| `utimesuporte@gmail.com` | **PASS** código; M6 operacional = **acesso à caixa** (Gmail **não** exige DNS utime.app.br) |
| Legal draft `1.2-draft` + O1 listado | **PASS** adequado / O1 **BLOCKED** |
| Fluxo aceite legado | **PASS** (sem fictício; R04–R06=0) |
| Prep RC + checklist lojas | **PASS** docs internos; O7/O8/M10/M11 externos |

### O1 — dados listados (não inventar)

Nome civil definitivo, identificação fiscal (CPF/CNPJ), endereço físico do fornecedor — pendentes do responsável para `/termos` e `/privacidade`.

---

## 7. M1–M12 (atualizado)

| ID | Status |
|---|---|
| **M1** | **VALIDADO** (R01–R10; gap detalhe R02/R03) |
| **M2** | **PENDING** owner (VERIFY unificado pronto; código PASS) |
| **M3** | **PENDING** owner (VERIFY avatars+Advisor; estático PASS) |
| **M4** | **VALIDADO** (R08+R09) |
| **M5** | **BLOCKED** secrets E2E |
| **M6** | Operacional — caixa Gmail (sem DNS custom) |
| **M7** | **BLOCKED** O1 |
| **M8** | **BLOCKED** O9 até O1 |
| **M9** | **PENDING** O8 jurídico |
| **M10** | **BLOCKED** O7 comercial |
| **M11** | Externo checklist lojas |
| **M12** | **NÃO APLICÁVEL** (R06=0) |

**Solucionáveis internamente nesta rodada:** M1, M4, M12 (fecho documental); SQL/docs M2/M3; clarificação M6; revalidação testes.  
**Restam owner/externo:** M2, M3, M5, M6 caixa, M7–M11.

---

## §19 — 27 itens de auditoria

| ID | Item | Veredito |
|---|---|---|
| A01 | Tip `main` `7348484` + CF SUCCESS | **PASS** |
| A02 | SQL A/B RESTORE + VERIFY unificado (claim histórico) | **PASS** |
| A03 | Inventário R01–R10 recebido e coerente | **PASS** (M1) |
| A04 | Auth×profiles 9×6 / 3 órfãos / 0 profiles sem auth | **INFO** |
| A05 | Classificação órfãos (heurística + SQL RO; sem mutate) | **INFO** |
| A06 | Consent Auth metadata = 0 (R04) | **INFO** |
| A07 | Espelho legal profiles = 0 (R05) | **INFO** |
| A08 | Recuperável meta→espelho = 0 (R06) → M12 N/A | **PASS** (fecho) |
| A09 | Fluxo cadastro + legado sem fictício | **PASS** |
| A10 | Planos 2 Premium / 4 Free / 0 nulo (R07) | **PASS** |
| A11 | Vitalícios 2/2/2 (R08) | **PASS** |
| A12 | `protect_profile_plan` (R09) | **PASS** |
| A13 | Estrutura legal 4 cols + RC table 0 rows (R10) | **PASS** |
| A14 | Webhook RC não avaliado / desligado | **PASS** |
| A15 | Desafios código 7/14/21/28 + bolinhas 28 + legado 30 | **PASS** |
| A16 | Desafios SQL prod VERIFY/APPLY | **PENDING** M2 |
| A17 | Avatars RLS/RPC estático | **PASS** |
| A18 | Avatars VERIFY prod + Advisor | **PENDING** M3 |
| A19 | Free não eleva no cliente / sem fake payment | **PASS** |
| A20 | Prep R$ 139,90 / IDs RC | **PASS** |
| A21 | Suporte e-mail (código); DNS Gmail N/A | **PASS** |
| A22 | Legal draft + O1 BLOCKED | **PASS** / **BLOCKED** |
| A23 | O7/O8/O9 / lojas | **BLOCKED** / **PENDING** |
| A24 | CI não migra SQL prod | **PASS** |
| A25 | tsc / lint / unit+sql | **PASS** (após suite) |
| A26 | E2E autenticado | **BLOCKED** |
| A27 | Visual aprovado preservado (zero UI change) | **PASS** |

### Totais §19 (27 itens; A22 conta como BLOCKED O1)

| Veredito | Qtd | IDs |
|---|---|---|
| **PASS** | **18** | A01–A03, A08–A15, A17, A19–A21, A24–A25, A27 |
| **INFO** | **4** | A04–A07 |
| **PENDING** | **2** | A16 (M2), A18 (M3) |
| **BLOCKED** | **3** | A22 (O1), A23 (O7/O8/O9/lojas), A26 (E2E) |
| **FAIL** | **0** | — |

---

## Lista ÚNICA — ações manuais owner (ordem)

1. **M2** — Colar `VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql`; se FAIL → autorizar APPLY  
2. **M3** — Colar `VERIFY-PROD-avatars-security-READ-ONLY.sql` + Advisor Dashboard  
3. *(Opcional)* Classificar 3 órfãos com `AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql` — **sem** mutate  
4. **M5** — Conta Free descartável + secrets E2E  
5. **M6** — Garantir acesso/atenção `utimesuporte@gmail.com` (sem DNS custom)  
6. **M7→M8** — O1 dados fiscais → docs definitivos  
7. **M9** — O8 elegibilidade PF / Apple / Google Data Safety  
8. **M10–M11** — O7 RC + checklist lojas; **webhook continua desligado** até pronto  

**Não fazer agora:** backfill legal (M12 N/A); ativar webhook; inventar aceites/CPF; excluir Auth órfãos sem auth.

---

## O que depende RC / lojas

- Contas Apple / Google / RevenueCat  
- Produto `utime_premium_annual` + entitlement + offering  
- Webhook autenticado + edge function + sandbox≠prod  
- Textos jurídicos definitivos (O1) e elegibilidade PF (O8)  
- Submissão App Store / Play  

**Não depende de RC/lojas (já fechável no produto interno):** M1, M4, M12 documental, código desafios 28, stubs Premium, suporte mailto, CI, testes locais.

---

## Artefatos desta entrega

| Arquivo | Função |
|---|---|
| `supabase/AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql` | Classificar 3 órfãos (RO) |
| `supabase/VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql` | M2 paste único D01–D06 |
| `supabase/VERIFY-PROD-avatars-security-READ-ONLY.sql` | M3 paste V01–V08 |
| `docs/owner-acoes-manuais.md` | Lista M1–M12 atualizada |
| `docs/legal-consent-audit.md` / `premium-pendencias.md` / sql-legal-* | Alinhados a R01–R10 |
| `src/lib/*-sql.test.mjs` (3) | Guardas READ-ONLY dos novos SQLs |
| Este relatório | Encerramento R01–R10 |

**Intervenção prod:** nenhuma.  
**Alteração visual:** nenhuma.
