# UTime — Ações manuais do proprietário (lista ÚNICA, ordem)

Atualizado na auditoria pré-lançamento definitiva (PR #57 merged → `main` @ `371f060`).  
Itens que o código **não** fecha sozinho. Não inventar CPF/CNPJ/endereço/aceites.

| # | Ordem | Ação | Status | Bloqueia? |
|---|---|---|---|---|
| M1 | 1 | Colar no SQL Editor o inventário RO `supabase/AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql` e **devolver resultados R01–R10** | **PENDENTE owner** | Fecha INFO 9×6 / aceites |
| M2 | 2 | Colar VERIFY desafios 28: `supabase/VERIFY-PROD-desafios-duracao-28-READ-ONLY.sql` (se falhar constraint 28 → APPLY `APPLY-PROD-desafios-duracao-28.sql` **com autorização**) | **PENDENTE owner** | Assinar desafio 28 em prod |
| M3 | 3 | Opcional: VERIFY avatars `APPLY-PROD-avatars-VERIFY.sql` + Advisor RLS | Recomendado | Estabilidade Círculo |
| M4 | 4 | O4: reexecutar idempotente `supabase/premium-plan-rpc.sql` se houver dúvida; validar vitalícios (logout/login) | Recomendado | Vitalício |
| M5 | 5 | Conta Free **descartável** + secrets `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` (nunca Tiago/Francine) | QA | Smoke E2E |
| M6 | 6 | O2: garantir DNS/caixa `utimesuporte@gmail.com` e atendimento | Operacional | Suporte |
| M7 | 7 | **O1** — nome civil, identificação fiscal, endereço → incorporar em `/termos` e `/privacidade` (hoje `1.2-draft`) | **BLOCKED externo** | Jurídico definitivo |
| M8 | 8 | **O9** — publicar versões **definitivas** só após O1 (não promover rascunho) | **BLOCKED** até O1 | Lojas |
| M9 | 9 | **O8** — elegibilidade PF vs Apple 5.1.1(ix) / health data + Data Safety Google | **PENDENTE jurídico** | Pode bloquear submissão |
| M10 | 10 | **O7** — RevenueCat + Apple/Google + produto anual + webhook autenticado + sandbox (**webhook continua desligado**) | **BLOCKED comercial** | Monetização |
| M11 | 11 | Checklist §16 contas/contratos lojas (ver abaixo) | Externo | Publicação |
| M12 | 12 | Se após M1 houver metadata Auth sem espelho: decidir backfill — preview RO em `SIMULATE-PROD-legal-mirror-backfill-AUTHORIZED-ONLY.sql` (**nunca fictício**; APPLY só com autorização) | Opcional | Analítico |

## Checklist §16 — contas manuais

- [ ] RevenueCat projeto UTime
- [ ] Apple Developer + App Store Connect
- [ ] Google Play Console
- [ ] Contratos comerciais / fiscal / bancário das lojas
- [ ] Identificação do app nas lojas
- [ ] Produto anual `utime_premium_annual`
- [ ] Entitlement `premium` · Offering `default`
- [ ] Credenciais públicas (app) vs secrets (servidor)
- [ ] Webhook autenticado → Supabase (após prep + edge function; **não** antes)
- [ ] Ambiente sandbox + TestFlight + compras sandbox

## Já resolvido no repo / prod (não repetir sem revalidação)

- SQL legal A/B RESTORE + VERIFY unificado (claim owner: 15 PASS / 3 INFO / 0 FAIL) — PRs #55/#56
- Estrutura RC prep (tabela + RLS; webhook **não** ativo)
- Vitalícios 2/2 (claim VERIFY)
- CI/CD Cloudflare (`wrangler.toml`): só `expo export` — **não** aplica migrações SQL

## Não inventar

CPF, CNPJ, endereço físico e aceites legais **não** foram inventados. Documentos exibem disclaimer até O1.
