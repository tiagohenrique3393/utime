# UTime — Ações manuais do proprietário (lista ÚNICA, ordem)

Atualizado na finalização pré-RC (pós PR #59; tip `main` @ `005adf5`, CF SUCCESS).  
Itens que o código **não** fecha sozinho. Não inventar CPF/CNPJ/endereço/aceites.

| # | Ordem | Ação | Status | Bloqueia? |
|---|---|---|---|---|
| M1 | 1 | Inventário RO R01–R10 | **VALIDADO** (#59) — gap detalhe R02/R03 opcional via `AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql` | — |
| M2 | 2 | VERIFY desafios 28: `VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql` (D01–D06). Se FAIL → APPLY `APPLY-PROD-desafios-duracao-28.sql` **com autorização** | **PENDENTE owner** (código/schema **PASS**) | Assinar desafio 28 em prod |
| M3 | 3 | VERIFY avatars: `VERIFY-PROD-avatars-security-READ-ONLY.sql` (V01–V08) + **Advisor Dashboard** (RLS / Security Definer / leaked password) | **PENDENTE owner** (estático **PASS**) | Confiança Storage/Círculo |
| M4 | 4 | Vitalícios / `protect_profile_plan` | **VALIDADO** R08/R09 — reexecutar só se dúvida | — |
| M5 | 5 | Conta Free **descartável** + `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` (nunca Tiago/Francine) | Suite local **PASS**; E2E **BLOCKED** secrets | Smoke autenticado |
| M6 | 6 | Confirmar **recebimento**/atenção em `utimesuporte@gmail.com` | Código/FAQ/perfil **PASS**; caixa **PENDENTE** owner — **não** exige DNS custom | Suporte operacional |
| M7 | 7 | **O1** — nome civil, identificação fiscal, endereço → `/termos` e `/privacidade` (hoje `1.2-draft`) | Draft interno **PASS**; O1 **BLOCKED externo** | Jurídico definitivo |
| M8 | 8 | **O9** — versões **definitivas** só após O1 | **BLOCKED** até O1 | Lojas |
| M9 | 9 | **O8** — elegibilidade PF vs Apple 5.1.1(ix) / health + Data Safety Google | Checklist pronto; **PENDENTE jurídico** | Pode bloquear submissão |
| M10 | 10 | **O7** — RevenueCat + Apple/Google + produto anual R$ 139,90 + webhook autenticado + sandbox (**webhook desligado**) | Prep **PASS**; comercial **BLOCKED** — **não** concluído | Monetização |
| M11 | 11 | Checklist §16 contas/contratos lojas (abaixo) | Externo | Publicação |
| M12 | 12 | Backfill legal metadata→espelho | **NÃO APLICÁVEL** (R06=0). Reabrir só com metadata real; simulação `SIMULATE-PROD-legal-mirror-backfill-AUTHORIZED-ONLY.sql` | Analítico |

## Separação A / B / C

- **A — Auditoria interna concluída:** tip/CF, M1/M4/M12, código M2/M3/M5 local/M6 canal, draft legal, prep RC, CI sem migrate SQL, FAIL=0.
- **B — Intervenção owner:** VERIFY M2/M3 + Advisor, E2E secrets, caixa suporte, O1, órfãos RO opcional.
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
- [ ] Webhook autenticado → Supabase (após prep + edge function; **não** antes)
- [ ] Ambiente sandbox + TestFlight + compras sandbox

## Já resolvido / validado (não repetir sem revalidação)

- PR #59 merged; tip `005adf5`; CF Workers Builds **SUCCESS**
- SQL legal A/B RESTORE + VERIFY unificado (claim: 15 PASS / 3 INFO / 0 FAIL)
- Estrutura RC prep (tabela + RLS; webhook **não** ativo; R10 PASS, 0 rows)
- Vitalícios 2/2 + `protect_profile_plan` (R08/R09)
- Inventário R01–R10 (contagens/planos/consent/estrutura)
- CI/CD Cloudflare: só `expo export` — **não** aplica migrações SQL
- Free não eleva no cliente (`clientMayGrantPremium()===false`)
- Suite local: `tsc` / `lint` / `npm test` **PASS** (sessão finalização)

## Órfãos Auth (3) — política

- Investigar com SQL RO de classificação; **sem** excluir/modificar nesta fase
- Restaurar profile **só** se `inconsistencia` confirmada de usuário real (proposta + autorização)
- Nunca criar profile “para fechar contagem”; nunca DELETE Auth sem backup + auth

## Não inventar

CPF, CNPJ, endereço físico e aceites legais **não** foram inventados. Documentos exibem disclaimer até O1.
Relatório: `artifacts/auditoria-pre-rc-finalizacao.md`.
