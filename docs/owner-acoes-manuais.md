# UTime — Ações manuais do proprietário (lista ÚNICA, ordem)

Atualizado na **auditoria definitiva pré-RevenueCat** (2026-12-09).  
Tip `main`: `1558ff3` (PR #61 merged; CF SUCCESS). M2 D01–D06 e M3 V01–V07: **PASS** (paste owner).  
Itens que o código **não** fecha sozinho. Não inventar CPF/CNPJ/endereço/aceites.

| # | Ordem | Ação | Status | Bloqueia? |
|---|---|---|---|---|
| M1 | — | Inventário RO R01–R10 | **VALIDADO** (#59) | — |
| **Advisor** | **1** | Exportar Security Advisor **39 warnings + 9 suggestions** linha a linha (`level \| lint_code \| object \| message`) do Dashboard Database+Auth | **PENDENTE** (só totais) | Fechar M3 |
| M3-VERIFY | **2** | Colar `VERIFY-PROD-m3-security-complementar-READ-ONLY.sql` | **PENDENTE** paste | Confiança residual |
| M3-APPLY | **3** | Autorizar/rejeitar APPLY DRAFTs: `PREPARE-PROD-avatars-list-hardening-DRAFT.sql` + `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` → se sim, VERIFY-POST + smoke | **DRAFT pronto / APPLY bloqueado** | Residual crítico M3 |
| M2 | — | VERIFY desafios 28 D01–D06 | **PASS** (owner) | — |
| M3-V01–V07 | — | VERIFY avatars V01–V07 | **PASS** (owner) | — |
| M4 | — | Vitalícios / `protect_profile_plan` | **VALIDADO** R08/R09 | — |
| M5 | **4** | Conta Free **descartável** + `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` → `npm run e2e:auth` (nunca Tiago/Francine) | Suite local **PASS**; E2E **BLOCKED** | Smoke autenticado |
| M6 | **5** | Confirmar recebimento em `utimesuporte@gmail.com` | Código **PASS**; caixa **PENDENTE** | Suporte operacional |
| M7 | **6** | **O1** — nome civil, ID fiscal, endereço → `/termos` `/privacidade` (hoje `1.2-draft`) | Draft **PASS**; O1 **BLOCKED** | Jurídico definitivo |
| M8 | **7** | **O9** — versões definitivas só após O1 | **BLOCKED** até O1 | Lojas |
| M9 | **8** | **O8** — PF vs Apple 5.1.1(ix) / health + Data Safety Google | Checklist pronto; **PENDENTE jurídico** | Pode bloquear submissão |
| M10 | **9** | **O7** — RevenueCat + Apple/Google + anual R$ 139,90 + webhook autenticado (**webhook desligado**) | Prep **PASS**; comercial **BLOCKED** | Monetização |
| M11 | **10** | Checklist §16 contas/contratos lojas | Externo | Publicação |
| M12 | — | Backfill legal metadata→espelho | **N/A** (R06=0) | — |

## Separação A / B / C

- **A — Repo/agente:** tip/CF, M1/M2/M4/M12, suite local, draft legal, prep RC, CI sem migrate SQL, DRAFTs M3 prepare-only, FAIL=0 código.
- **B — Owner:** Advisor export, VERIFY complementar, autorizar DRAFTs, E2E secrets, caixa suporte, O1.
- **C — RC/Apple/Google:** contas lojas, produto/entitlement, webhook quando pronto, O8, docs definitivos, submissão.

## Checklist §16 — contas manuais (depende RC/lojas)

- [ ] RevenueCat projeto UTime
- [ ] Apple Developer + App Store Connect
- [ ] Google Play Console
- [ ] Contratos comerciais / fiscal / bancário das lojas
- [ ] Identificação do app nas lojas
- [ ] Produto anual `utime_premium_annual` (ref. R$ 139,90 — preço loja manda)
- [ ] Entitlement `premium` · Offering `default`
- [ ] Credenciais públicas (app) vs secrets (servidor)
- [ ] Webhook autenticado → Supabase (após prep + edge; **não** antes)
- [ ] Ambiente sandbox + TestFlight + compras sandbox

## Já resolvido / validado (não repetir sem revalidação)

- PR #61 merged → tip `1558ff3`; CF Workers Builds **SUCCESS**; `utime.app.br` **200**
- PR #60 merged → tip prévio `22a220c`
- M2 D01–D06 PASS (owner); M3 V01–V07 PASS (owner)
- DRAFTs M3 no Git (avatars + close_elapsed) — **não** aplicados em prod
- SQL legal/RC RESTORE + VERIFY unificado (histórico)
- Vitalícios 2/2 + `protect_profile_plan`
- CI/CD Cloudflare: só `expo export` — **não** aplica migrações SQL
- Free não eleva no cliente (`clientMayGrantPremium()===false`)
- Suite local: `tsc` / `lint` / `npm test` **PASS** (auditoria definitiva)

## Pedido único — export Advisor

Dashboard Supabase → Database Advisors + Auth: exportar **cada** warning/suggestion com `level | lint_code | object_type | object_name | message`. Totais já confirmados (0/39/9); falta linha a linha.

## Órfãos Auth (3) — política

- Só SQL RO de classificação; **sem** excluir/modificar nesta fase
- Nunca DELETE Auth sem backup + auth explícita

## Não inventar

CPF, CNPJ, endereço e aceites **não** foram inventados.  
Relatório: `artifacts/auditoria-definitiva-pre-revenuecat.md`.
