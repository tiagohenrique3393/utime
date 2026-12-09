# Auditoria — aceite legal (userId / versão / timestamp / tipo)

Data: 2026-12-09 · Versão docs: `1.2-draft`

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

Espelho opcional em `profiles` (após APPLY de `legal-consent.sql`): update aditivo das 4 colunas; falha silenciosa se schema ainda sem colunas.

## Usuários existentes

- **Não** recebem aceites fictícios
- Colunas/metadata nulas = legado sem registro desta rodada
- Atualização de versão futura: novo aceite/ciência quando a natureza da mudança exigir; nunca backfill inventado

## SQL

Ver `docs/sql-legal-rc-execution.md`. APPLY em prod = **PENDENTE DE EXECUÇÃO** (autorização owner).
