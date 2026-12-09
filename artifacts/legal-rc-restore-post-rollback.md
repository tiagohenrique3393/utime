# Parecer técnico — Restauração pós-rollback migrações PR #54

**Branch:** `cursor/legal-rc-restore-post-rollback-e847`  
**Base:** `main` @ merge PR #54 (`73bcf97`)  
**Data:** 2026-12-09  
**APPLY nesta sessão:** nenhum (proposital)

---

## 1. Parecer

O rollback removeu **somente** estrutura aditiva da PR #54:

- 4 colunas nullable em `public.profiles` (aceite legal espelho)
- tabela `public.revenuecat_webhook_events` (prep idempotência RC)

Não há indício de que o ROLLBACK tenha tocado contas, hábitos, histórico, config, `profiles.plan` ou guards vitalícios. A restauração correta é **recriar a mesma estrutura idempotente** (IF NOT EXISTS), na ordem **A → B**, e validar com VERIFY unificado RO.

Risco operacional da restauração: **baixo** — DDL aditivo, sem UPDATE/DELETE em dados de produto, sem grants amplos, sem webhook.

---

## 2. Dependências no código

### Aceite legal

| Camada | Comportamento |
|---|---|
| Fonte de verdade | `auth.users.raw_user_meta_data` / `user_metadata` via `consentToUserMetadata` (`src/lib/legal-consent.ts`) |
| Cadastro e-mail | `signUpWithEmail` passa metadata no `signUp` (`src/lib/accounts.ts`) |
| Google | stash + `persistLegalConsentIfMissing` / `flushPendingLegalConsent` |
| Espelho `profiles` | `persistLegalConsentIfMissing` faz `.from('profiles').update({ terms_*, privacy_* })` **após** updateUser; falha silenciosa se colunas ausentes |
| Legado | Sem backfill inventado; `shouldPersistConsentMetadata` evita sobrescrever metadata existente |

Conclusão: app **funciona** sem as colunas (espelho opcional). Com colunas restauradas, novos aceites voltam a espelhar. Metadata Auth sobrevivente ao DROP COLUMN.

### RevenueCat

| Camada | Comportamento |
|---|---|
| App | Prep apenas (`src/lib/revenuecat-prep.ts`): dedupe key, never client-grant, stubs — **não** lê/escreve a tabela |
| Tabela | Reservada a service_role / edge function futura |
| Webhook | **Não conectado** — não ativar nesta restauração |

Conclusão: tabela ausente não quebra app atual; restauração só prepara estrutura futura.

### Vitalícios Tiago + Francine

Independem destas migrações (`premium-plan-rpc.sql` / `premium-lifetime-uuid-pin.sql`, `protect_profile_plan`). RESTORE não as altera. VERIFY unificado checa presença das funções e `plan='premium'` nas duas contas.

---

## 3. Risco de perda pelo rollback

1. **Colunas legais:** se alguém preencheu o espelho em `profiles` entre APPLY e ROLLBACK, esses valores foram perdidos com `DROP COLUMN`. Metadata em `auth.users` tipicamente **sobrevive** (ROLLBACK legal não toca Auth). RESTORE recria colunas NULL — **não** rehidrata espelho automaticamente (evitar inventar dados).
2. **Tabela RC:** se vazia (webhook nunca conectado), perda **nula**. Se houvesse linhas (improvável), teriam sido perdidas no DROP TABLE.

---

## 4. Artefatos entregues

| Arquivo | Função |
|---|---|
| `supabase/RESTORE-PROD-legal-consent.sql` | Bloco A |
| `supabase/RESTORE-PROD-revenuecat-webhook-prep.sql` | Bloco B |
| `supabase/VERIFY-PROD-legal-rc-RESTORE-UNIFIED-READ-ONLY.sql` | VERIFY 1 tabela |
| `docs/sql-legal-rc-restore.md` | Ordem + riscos |
| Este relatório | Parecer |

---

## 5. Pendente até owner aplicar e colar VERIFY

- Execução manual A → B → VERIFY em prod
- Confirmação de todos os `PASS` estruturais + INFO de metadata/mirror
- Confirmação S03 vitalícios 2/2 premium
- Decisão futura (opcional, fora desta entrega): backfill autorizado metadata→profiles, se desejado
- Ativação webhook RC: **fora de escopo** / bloqueada até secrets + auth + sandbox
