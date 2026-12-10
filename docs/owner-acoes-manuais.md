# UTime — Ações manuais do proprietário (lista ÚNICA, ordem)

Atualizado pós **B APPLIED+VALIDATED** (2026-12-10 17h22). Tip `main`: `dd9e39a` (#64). Follow-up docs PR **#65**.  
Itens que o código **não** fecha sozinho. Não inventar CPF/CNPJ/endereço/aceites. Agente: **0 APPLY**.

| # | Ordem | Ação | Status | Bloqueia? |
|---|---|---|---|---|
| M1 | — | Inventário RO R01–R10 | **VALIDADO** (#59) | — |
| Advisor | — | Totais 0/38/9 (listing removido Dashboard); re-export pós C/D | **CLASSIFICADO** | Fechar M3 pós C/D |
| M3-VERIFY | — | VERIFY BEFORE B/C/D pasted | **14 PASS · 5 WARN · 0 FAIL** | — |
| **M3-APPLY-A** | — | Avatars Dashboard harden | **ACCEPTED** (não re-APPLY SQL A) | — |
| **M3-APPLY-B** | — | `circle_close_elapsed` auth | **APPLIED + VALIDATED** (17h15/17h22) — não reaplicar | — |
| **M3-APPLY-C** | **1** | Autorizar APPLY `PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql` → VERIFY-POST friends | **Aguarda SIM C** | S08 / oráculo |
| **M3-APPLY-D** | **2** | Autorizar APPLY settle revoke → VERIFY-POST settle | **Após C** | least privilege desafios |
| Advisor-re | **3** | Re-export Advisor após C→D | **PENDENTE** | Fechar M3 |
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

## Ordem APPLY M3 restante (só com “sim” explícito)

1. ~~**A**~~ ACCEPTED Dashboard · ~~**B**~~ APPLIED+VALIDATED  
2. **C** `circle_are_friends_as_of` REVOKE ← **agora**  
3. **D** `settle_challenge_contracts` REVOKE ← após C  

Após cada um: VERIFY-POST + smoke mínimo. ROLLBACK-* só emergência explícita (não fluxo normal).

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
