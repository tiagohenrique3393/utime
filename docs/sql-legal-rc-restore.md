# Restauração pós-rollback — legal + RevenueCat (PR #54)

**Status prod (claim owner pós-#55):** RESTORE A (legal) + B (RC) + VERIFY unificado → **15 PASS / 3 INFO / 0 FAIL**. Webhook **não** conectado.  
**Agente:** sem secrets Supabase; **não** reexecuta APPLY/RESTORE em prod. Ver `docs/sql-legal-rc-execution.md` e `docs/owner-acoes-manuais.md` (M1 **VALIDADO** com R01–R10).

## Contexto

1. Owner aplicou `legal-consent.sql` + `revenuecat-webhook-prep.sql` (PR #54).
2. Owner executou ROLLBACK: drop das 4 colunas legais em `profiles` + drop de `revenuecat_webhook_events`.
3. Estrutura precisa ser restaurada sem prejuízo a contas, hábitos, histórico, config, assinaturas ou vitalícios.

## Ordem de execução manual (SQL Editor)

> **Já executado em prod (claim owner):** passos 1–3 abaixo. Não reaplicar sem necessidade.  
> **M1 concluído:** inventário R01–R10 validado. Próximos RO owner: M2 (desafios 28) e M3 (avatars/Advisor).

1. **RESTORE Bloco A** — `supabase/RESTORE-PROD-legal-consent.sql`
2. **RESTORE Bloco B** — `supabase/RESTORE-PROD-revenuecat-webhook-prep.sql`
3. **VERIFY unificado RO** — `supabase/VERIFY-PROD-legal-rc-RESTORE-UNIFIED-READ-ONLY.sql`  
   → cola o resultado completo (uma tabela: `check_id`, `detail`, `verdict`)

Artefatos originais PR #54 (`legal-consent.sql`, `revenuecat-webhook-prep.sql`, DIAGNOSE/VERIFY/ROLLBACK por tema) permanecem válidos; os `RESTORE-*` são o pacote explícito pós-rollback (mesmo DDL idempotente).

## O que NÃO fazer nesta restauração

- Não ativar webhook RevenueCat
- Não processar eventos / não conceder Premium
- Não inventar backfill de aceite em `profiles` a partir de nada
- Não alterar layout/features do app
- Não dropar/alterar `profiles.plan`, hábitos, círculo, desafios

## Risco de perda (avaliação)

| Artefato | Efeito do ROLLBACK | Perda real? |
|---|---|---|
| 4 colunas `profiles` | `DROP COLUMN` apaga valores de espelho | Se houve writes pós-APPLY no espelho → **valores em profiles perdidos**. Fonte de verdade (`auth.users.raw_user_meta_data`) **não** é tocada pelos scripts ROLLBACK/RESTORE. |
| `revenuecat_webhook_events` | `DROP TABLE` | Se tabela estava **vazia** (webhook nunca conectado) → **perda nula**. |

App: `persistLegalConsentIfMissing` grava metadata Auth primeiro; espelho em `profiles` é best-effort e é pulado se `terms_version` já existe no metadata — após RESTORE, espelho pode permanecer NULL mesmo com metadata intacto (esperado; não inventar sync sem autorização).
