# Auditoria — aceite legal (userId / versão / timestamp / tipo)

Data: 2026-12-09 · Versão docs: `1.2-draft` · Base: `main` tip pós-#55/#56

## Distinções

| Tipo | Campo / kind | Significado |
|---|---|---|
| Aceite dos Termos | `terms_acceptance` | Manifestação explícita de aceite |
| Ciência da Privacidade | `privacy_acknowledgement` | Ciência do documento (≠ consentimento sensível) |
| Consentimento sensível bem-estar | `sensitive_wellbeing_consent` | **Reservado** — não embutido no cadastro geral |

O aceite geral **não** autoriza automaticamente todo tratamento de dados sensíveis de sono/humor.

## Registro atual (app)

Cadastro e-mail (`signUpWithEmail`):

- Grava em `auth.users.raw_user_meta_data` / user_metadata:
  - `terms_version`, `privacy_version`
  - `terms_accepted_at`, `privacy_acknowledged_at` (ISO UTC)
  - `terms_record_kind`, `privacy_record_kind`
- `userId` = `auth.users.id` da conta criada (vínculo implícito ao usuário Auth)

Cadastro Google:

- UI exige os mesmos checkboxes
- Consent é guardado em `sessionStorage` e persistido via `updateUser` após sessão (sem sobrescrever se `terms_version` já existir)
- Sem aceite retroativo para contas que já tinham metadata

Espelho em `profiles` (4 colunas): estrutura **restaurada** (RESTORE A / claim VERIFY). Valores tipicamente **NULL** até novos writes ou backfill autorizado a partir de metadata real.

## Usuários existentes

- **Não** recebem aceites fictícios
- Colunas/metadata nulas = legado sem registro desta rodada
- Atualização de versão futura: novo aceite/ciência quando a natureza da mudança exigir; nunca backfill inventado
- Login (`entrar.tsx`): **sem** gate de reaceitação forçada

## SQL / status prod

| Artefato | Status |
|---|---|
| Estrutura colunas legais + tabela RC | **Restaurada** (R10 PASS: 4 cols + tabela RC; 0 rows; webhook não avaliado) |
| Inventário Auth×profiles×aceites | **VALIDADO** R01–R10 (9/6/3/0; R04–R06 = 0 consent Auth e espelho; R06=0 recuperável) |
| Backfill metadata→profiles | **NÃO APLICÁVEL** enquanto R06=0; simulação permanece em `SIMULATE-PROD-legal-mirror-backfill-AUTHORIZED-ONLY.sql` (**nunca fictício**) |
| Fluxo legado | Sem gate forçado no login; NULL = sem registro desta rodada (**adequado**) |

Ver `docs/sql-legal-rc-execution.md` e `docs/owner-acoes-manuais.md` (M1 VALIDADO / M12 N/A).
