# UTime — Ações manuais do proprietário (lista única)

Atualizado na rodada suporte/legal/RevenueCat prep. Itens que o código **não** fecha sozinho.

| # | Ação | Status esperado | Bloqueia comercial? |
|---|---|---|---|
| O1 | Confirmar nome civil, identificação fiscal e endereço exigidos; incorporar em `/termos` e `/privacidade` (hoje: rascunho revisável) | Pendente owner | **Sim** (jurídico definitivo) |
| O2 | Canal de suporte: `utimesuporte@gmail.com` já embutido; garantir DNS/caixa e atendimento | App usa mailto oficial | Operacional |
| O3 | Confirmar VERIFY avatars / Advisor RLS / APPLYs pendentes no SQL Editor | Pendente owner | Recomendado |
| O4 | Reexecutar idempotente `supabase/premium-plan-rpc.sql` e validar vitalícios (logout/login) | Pendente owner | Recomendado |
| O5 | Revisar e, se aprovado, aplicar `supabase/legal-consent.sql` (colunas opcionais; não bloqueia legado) | Opcional | Não |
| O6 | Conta Free de teste + secrets `UTIME_E2E_*` para agents | E2E: `npm run e2e:auth` | QA |
| O7 | RevenueCat + Apple/Google + produto anual + webhook autenticado | Fora desta rodada | **Sim** comercial |
| O8 | Confirmar elegibilidade PF vs Apple 5.1.1(ix) / health data | Pendente owner/jurídico | Pode bloquear submissão |
| O9 | Publicar versões **definitivas** de termos/privacidade só após O1 | Não promover rascunho como final | Lojas |

## Checklist §16 — contas manuais (próxima etapa)

- [ ] RevenueCat projeto UTime
- [ ] Apple Developer + App Store Connect
- [ ] Google Play Console
- [ ] Contratos comerciais / fiscal / bancário das lojas
- [ ] Identificação do app nas lojas
- [ ] Produto anual `utime_premium_annual`
- [ ] Entitlement `premium` · Offering `default`
- [ ] Credenciais públicas (app) vs secrets (servidor)
- [ ] Webhook autenticado → Supabase (após `revenuecat-webhook-prep.sql`)
- [ ] Ambiente sandbox + TestFlight + compras sandbox

## Não inventar

CPF, CNPJ e endereço físico **não** foram inventados. Documentos legais exibem disclaimer de revisão até O1.
