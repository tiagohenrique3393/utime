# UTime — Ações manuais do proprietário (lista única)

Atualizado pós-validação final Desafios 28 (PR #51 merged + CF + owner APPLY). Itens que o código **não** pode fechar sozinho.

| # | Ação | Status esperado | Bloqueia Fase 2? |
|---|---|---|---|
| O1 | Publicar dados do responsável legal (razão social, CNPJ, endereço, contato jurídico) e incorporar em `/termos` e `/privacidade` | Pendente owner | **Sim** (jurídico definitivo) |
| O2 | Definir e publicar e-mail oficial de suporte (`EXPO_PUBLIC_SUPPORT_EMAIL` no build Cloudflare + DNS se necessário) | App já abre `mailto:` quando a variável existir | **Sim** (canal efetivo) |
| O3 | Confirmar no SQL Editor o VERIFY de avatars (`supabase/APPLY-PROD-avatars-VERIFY.sql`). Reaplicar consolidado só se VERIFY falhar | Probe HTTP já mostrou bucket/objetos ativos; confirmação owner | Não (se VERIFY ok) |
| O4 | Reexecutar idempotente `supabase/premium-plan-rpc.sql` e validar vitalícios com logout/login (só leitura) | Pendente owner | Recomendado antes da Fase 2 |
| O5 | Confirmar APPLY circle / sleep-mood / delete-account + rodar Advisor RLS no Dashboard | Pendente owner (sem service_role no agent) | Recomendado |
| O6 | Criar conta Free de teste isolada e guardar `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` no environment de agents | E2E smoke: `npm run e2e:auth` | Para QA autenticado; não substitui O1/O2 |
| O7 | (Fase 2) RevenueCat, EAS, App Store, Google Play | Fora desta rodada | Comercial |
| O8 | APPLY `supabase/APPLY-PROD-desafios-duracao-28.sql` + VERIFY `supabase/VERIFY-PROD-desafios-duracao-28-READ-ONLY.sql` (prod `svsxqpejzqejcvlshost`) | Owner declara APPLY feito. Agent: PR #51+CF+bundle 7/14/21/28 OK; VERIFY SQL não reexecutado (sem service_role). Relatório: `artifacts/desafios-28-post-sql-validacao-final.md` | Smoke autenticado criar desafio 28 (recomendado) |

## Não inventar

CNPJ, endereço físico e e-mail de suporte **não** foram inventados no app. O código descreve o funcionamento real e deixa placeholders explícitos para O1/O2.
