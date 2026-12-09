# SQLs legal-consent e revenuecat-webhook-prep — ordem e artefatos

**Status código:** validados localmente (testes de texto/segurança).  
**Status prod (claim owner pós-#55):** RESTORE A (legal) + B (RC) + VERIFY unificado → **15 PASS / 3 INFO / 0 FAIL**. Webhook **não** conectado.  
**Pendente owner:** inventário RO `AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql` (R01–R10). Sem secrets Supabase neste ambiente de agente.

## Ordem de execução (quando autorizado)

1. `legal-consent` (aditivo em `profiles`, independente de RC)
2. `revenuecat-webhook-prep` (tabela de eventos; ainda sem webhook)

Vitalícios (`premium-plan-rpc.sql` / `premium-lifetime-uuid-pin.sql`) **não** fazem parte destas duas migrações; devem existir antes de qualquer webhook real (ver O4).

## Por migração — 4 artefatos

### A) `legal-consent`

| # | Artefato | Função |
|---|---|---|
| 1 | `supabase/DIAGNOSE-PROD-legal-consent-READ-ONLY.sql` | Pré-voo RO: profiles, colunas, RLS |
| 2 | `supabase/legal-consent.sql` | APPLY idempotente: 4 colunas nullable |
| 3 | `supabase/VERIFY-PROD-legal-consent-READ-ONLY.sql` | Pós-voo RO: tipos, RLS, nulos de legado |
| 4 | `supabase/ROLLBACK-PROD-legal-consent.sql` | DROP das 4 colunas apenas |

**O que muda no APPLY:** apenas `ADD COLUMN IF NOT EXISTS` em `public.profiles` (`terms_version`, `privacy_version`, `terms_accepted_at`, `privacy_acknowledged_at`). Não bloqueia legado. Não mexe em plano/vitalício.

### B) `revenuecat-webhook-prep`

| # | Artefato | Função |
|---|---|---|
| 1 | `supabase/DIAGNOSE-PROD-revenuecat-webhook-prep-READ-ONLY.sql` | Pré-voo RO: tabela, guards vitalício, plan |
| 2 | `supabase/revenuecat-webhook-prep.sql` | APPLY: tabela + RLS + revoke |
| 3 | `supabase/VERIFY-PROD-revenuecat-webhook-prep-READ-ONLY.sql` | Pós-voo RO: PK, check env, grants |
| 4 | `supabase/ROLLBACK-PROD-revenuecat-webhook-prep.sql` | DROP TABLE da prep |

**O que muda no APPLY:** cria `public.revenuecat_webhook_events` para idempotência futura; RLS on; sem grants a anon/authenticated. **Não** conecta webhook, **não** concede Premium, **não** altera vitalícios.

## Sem duplicar migrações

Há um único APPLY por tema (`legal-consent.sql`, `revenuecat-webhook-prep.sql`). DIAGNOSE/VERIFY/ROLLBACK são satélites, não cópias do APPLY.

## Pós-rollback (restauração)

Se o ROLLBACK já removeu as colunas / a tabela, usar o pacote explícito (mesmo DDL idempotente):

1. `supabase/RESTORE-PROD-legal-consent.sql` (Bloco A)
2. `supabase/RESTORE-PROD-revenuecat-webhook-prep.sql` (Bloco B)
3. `supabase/VERIFY-PROD-legal-rc-RESTORE-UNIFIED-READ-ONLY.sql` (uma tabela RO)

Detalhes e risco de perda: `docs/sql-legal-rc-restore.md`.

## Validação local (agente)

```bash
npm run test:sql   # inclui legal-consent-sql.test.mjs
npm run typecheck
npm run lint
npm test
```
