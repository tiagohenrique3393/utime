# UTime — Ações manuais do proprietário (lista ÚNICA, ordem)

Atualizado na **auditoria M3 definitiva de segurança** (2026-12-09).  
Tip `main`: `d8d06d5` (PR #62). M2 D01–D06 e M3 V01–V07: **PASS**. VERIFY complementar paste: **13 PASS · 3 WARN (S02/S03/S08) · 3 INFO · 0 FAIL**.  
Itens que o código **não** fecha sozinho. Não inventar CPF/CNPJ/endereço/aceites.

| # | Ordem | Ação | Status | Bloqueia? |
|---|---|---|---|---|
| M1 | — | Inventário RO R01–R10 | **VALIDADO** (#59) | — |
| Advisor | — | Totais 0/39/9; matriz 48 reconstruída em `artifacts/auditoria-m3-definitiva-seguranca.md` | **CLASSIFICADO** (re-export pós-APPLY) | Fechar M3 pós-APPLY |
| M3-VERIFY | **1** | Colar `VERIFY-PROD-m3-security-complementar-READ-ONLY.sql` + `VERIFY-PROD-m3-definitiva-prioridades-READ-ONLY.sql` | Paste complementar **OK**; prioridades **PENDENTE** paste | Confiança |
| **M3-APPLY-A** | **2** | Autorizar APPLY `PREPARE-PROD-avatars-list-hardening-DRAFT.sql` → VERIFY-POST avatars | **DRAFT pronto / APPLY bloqueado** | S03 |
| **M3-APPLY-B** | **3** | Autorizar APPLY `PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` → VERIFY-POST close | **DRAFT pronto / APPLY bloqueado** | S02 |
| **M3-APPLY-C** | **4** | Autorizar APPLY `PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql` → VERIFY-POST friends | **DRAFT pronto / APPLY bloqueado** | S08 |
| **M3-APPLY-D** | **5** | Autorizar APPLY `PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql` → VERIFY-POST settle | **DRAFT pronto / APPLY bloqueado** | least privilege desafios |
| Advisor-re | **6** | Re-export Advisor após A→B→C→D | **PENDENTE** | Fechar M3 |
| M2 | — | VERIFY desafios 28 D01–D06 | **PASS** | — |
| M3-V01–V07 | — | VERIFY avatars V01–V07 | **PASS** | — |
| M4 | — | Vitalícios / `protect_profile_plan` | **VALIDADO** R08/R09 | — |
| M5 | **7** | Conta Free **descartável** + `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` → `npm run e2e:auth` (nunca Tiago/Francine) | Suite local; E2E **BLOCKED** | Smoke auth |
| M6 | **8** | Confirmar recebimento em `utimesuporte@gmail.com` | Código **PASS**; caixa **PENDENTE** | Suporte |
| M7 | **9** | **O1** — nome civil, ID fiscal, endereço → `/termos` `/privacidade` (hoje `1.2-draft`) | Draft **PASS**; O1 **BLOCKED** | Jurídico |
| M8 | **10** | **O9** — versões definitivas só após O1 | **BLOCKED** até O1 | Lojas |
| M9 | **11** | **O8** — PF vs Apple 5.1.1(ix) / health + Data Safety Google | Checklist; **PENDENTE jurídico** | Submissão |
| M10 | **12** | **O7** — RevenueCat + Apple/Google + anual R$ 139,90 + webhook autenticado (**webhook desligado**) | Prep **PASS**; comercial **BLOCKED** | Monetização |
| M11 | **13** | Checklist §16 contas/contratos lojas | Externo | Publicação |
| M12 | — | Backfill legal metadata→espelho | **N/A** (R06=0) | — |
| Leaked-pw | — | Mitigações Free (min length ≥8); Pro HIBP opcional — **sem** upsell forçado | **PENDING/INFO** | — |

## Ordem APPLY M3 (só com “sim” explícito)

1. **A** avatars list hardening  
2. **B** `circle_close_elapsed` auth  
3. **C** `circle_are_friends_as_of` REVOKE  
4. **D** `settle_challenge_contracts` REVOKE  

Após cada um: VERIFY-POST do pacote + smoke mínimo. ROLLBACK-* só se regressão.

## Separação A / B / C

- **A — Repo/agente:** tip/CF, M1/M2/M4/M12, suite local, draft legal, prep RC, CI sem migrate SQL, DRAFTs M3 prepare-only, matriz 48, FAIL=0 código.
- **B — Owner:** VERIFY RO, autorizar DRAFTs A→B→C→D, re-export Advisor, E2E secrets, caixa suporte, O1.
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

- PR #62 merged → tip `d8d06d5`; CF SUCCESS; `utime.app.br` OK
- PR #61 / #60 merges prévios
- M2 D01–D06 PASS; M3 V01–V07 PASS; VERIFY complementar 13 PASS / 3 WARN / 0 FAIL
- DRAFTs M3 A/B/C/D no Git — **não** aplicados em prod
- Vitalícios 2/2 + `protect_profile_plan`
- CI/CD Cloudflare: só `expo export` — **não** aplica migrações SQL
- Free não eleva no cliente (`clientMayGrantPremium()===false`)

## Órfãos Auth (3) — política

- Só SQL RO de classificação; **sem** excluir/modificar nesta fase
- Nunca DELETE Auth sem backup + auth explícita

## Não inventar

CPF, CNPJ, endereço e aceites **não** foram inventados.  
Relatório: `artifacts/auditoria-m3-definitiva-seguranca.md`.
