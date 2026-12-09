# UTime — Ações manuais do proprietário (lista ÚNICA, ordem)

Atualizado na auditoria R01–R10 (pós PR #57/#58; tip `main` @ `7348484`, CF SUCCESS).  
Itens que o código **não** fecha sozinho. Não inventar CPF/CNPJ/endereço/aceites.

| # | Ordem | Ação | Status | Bloqueia? |
|---|---|---|---|---|
| M1 | 1 | Inventário RO R01–R10 (`AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql`) | **VALIDADO** (owner R01–R10) — gap: detalhe literal R02/R03 cortado nas imagens; classificação órfãos via `AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql` se precisar dos e-mails | Fecha INFO 9×6 / aceites / planos |
| M2 | 2 | VERIFY desafios 28: preferir `VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql` (D01–D06). Se FAIL → APPLY `APPLY-PROD-desafios-duracao-28.sql` **com autorização** | **PENDENTE owner** (código 7/14/21/28+legado 30 **PASS** no repo) | Assinar desafio 28 em prod |
| M3 | 3 | VERIFY avatars/segurança: `VERIFY-PROD-avatars-security-READ-ONLY.sql` (V01–V08) + Advisor RLS no Dashboard | **PENDENTE owner** (estático no repo **PASS**) | Estabilidade Círculo |
| M4 | 4 | Vitalícios / `protect_profile_plan` | **VALIDADO** por R08 PASS (2/2/2) + R09 PASS — reexecutar `premium-plan-rpc.sql` só se dúvida operacional | Vitalício |
| M5 | 5 | Conta Free **descartável** + secrets `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` (nunca Tiago/Francine) | **BLOCKED** secrets | Smoke E2E |
| M6 | 6 | Caixa `utimesuporte@gmail.com` acessível e atendimento | **Operacional** — **não** exige DNS custom (é Gmail); só login/atenção da caixa | Suporte |
| M7 | 7 | **O1** — nome civil, identificação fiscal, endereço → `/termos` e `/privacidade` (hoje `1.2-draft`) | **BLOCKED externo** | Jurídico definitivo |
| M8 | 8 | **O9** — publicar versões **definitivas** só após O1 | **BLOCKED** até O1 | Lojas |
| M9 | 9 | **O8** — elegibilidade PF vs Apple 5.1.1(ix) / health + Data Safety Google | **PENDENTE jurídico** | Pode bloquear submissão |
| M10 | 10 | **O7** — RevenueCat + Apple/Google + produto anual R$ 139,90 + webhook autenticado + sandbox (**webhook desligado**) | **BLOCKED comercial** | Monetização |
| M11 | 11 | Checklist §16 contas/contratos lojas (abaixo) | Externo | Publicação |
| M12 | 12 | Backfill legal metadata→espelho | **NÃO APLICÁVEL agora** — R04=0 / R05=0 / R06=0 (nada recuperável). Reabrir só se metadata real aparecer; simulação em `SIMULATE-PROD-legal-mirror-backfill-AUTHORIZED-ONLY.sql` (**nunca fictício**) | Analítico |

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

- PR #57/#58 merged; tip `7348484`; CF Workers Builds **SUCCESS**
- SQL legal A/B RESTORE + VERIFY unificado (claim: 15 PASS / 3 INFO / 0 FAIL)
- Estrutura RC prep (tabela + RLS; webhook **não** ativo; R10 PASS, 0 rows)
- Vitalícios 2/2 + `protect_profile_plan` (R08/R09)
- Inventário R01–R10 (contagens/planos/consent/estrutura)
- CI/CD Cloudflare: só `expo export` — **não** aplica migrações SQL
- Free não eleva no cliente (`clientMayGrantPremium()===false`)

## Órfãos Auth (3) — política

- Investigar com SQL RO de classificação; **sem** excluir/modificar nesta fase
- Restaurar profile **só** se `inconsistencia` confirmada de usuário real (proposta + autorização)
- Nunca criar profile “para fechar contagem”; nunca DELETE Auth sem backup + auth

## Não inventar

CPF, CNPJ, endereço físico e aceites legais **não** foram inventados. Documentos exibem disclaimer até O1.
