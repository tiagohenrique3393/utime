# UTime — Cadastro simplificado (#70) — relatório owner

Branch: `cursor/cadastro-simplificado-7c64` · PR https://github.com/tiagohenrique3393/utime/pull/70  
Base `main` @ `7e11ae8` (#69). **NÃO mergeado.** Sem APPLY Auth/Resend/SQL. Sem A/B/C/D. Sem ROLLBACK. Sem RC.

## Ordem de ações manuais (resumo)

1. Aceitar risco residual Confirm Email OFF (`docs/auth-signup-risks.md`) **ou** manter Confirm ON (sem acesso imediato).  
2. Procedimento Confirm Email: `docs/auth-confirm-email-procedure.md`.  
3. Rodar `AUDIT-PROD-google-identities-READ-ONLY.sql` — **não** desligar Google ainda.  
4. Só com `SIM`: VERIFY-BEFORE → APPLY welcome → VERIFY-AFTER + deploy function + secrets Resend.  
5. Smoke signup / welcome / login / exclusão no preview CF.  
6. Merge só com autorização explícita.

## Matriz

| Item | Status |
|---|---|
| Visual criar/sucesso/entrar | **PASS** — screenshots `artifacts/cadastro_*.png` |
| Google fora da UI; OAuth exclusão intacto | **PASS** |
| Confirm Email prod OFF | **PENDING** owner (`mailer_autoconfirm=false` hoje) |
| Google audit SQL | **PASS** pacote / **PENDING** run owner |
| Welcome informativo (código) | **PASS** |
| Welcome APPLY/deploy | **BLOCKED** até SIM |
| Exclusão #69 / lifetime / outros | **PASS** (fora do diff) |
| Riscos squatting | **CONDITIONAL** — aceitação owner |
| tsc/lint/unit | **PASS** |
| E2E | **BLOCKED** sem `UTIME_E2E_*` |
| CI Workers Builds @ `741c7ed` | **PASS** (SUCCESS) |
| Preview URL tip | `https://b5debb0a-utime.tiagohenrique3393.workers.dev` (+ alias branch `https://cursor-cadastro-simplificado-7c64-utime.tiagohenrique3393.workers.dev`) — novo push gera URL nova no comentário CF do #70 |

## Diff escopo (não toca)

Sem mudanças em: `excluir-conta*`, `delete-account*`, `premium*`, `account-plan*`, SQL A/B/C/D, RevenueCat.

## Docs pacote

- `docs/auth-confirm-email-procedure.md`  
- `docs/google-auth-transition.md` + `supabase/AUDIT-PROD-google-identities-READ-ONLY.sql`  
- `docs/welcome-email-owner-package.md`  
- `supabase/VERIFY-BEFORE-PROD-welcome-email-READ-ONLY.sql`  
- `supabase/APPLY-PROD-welcome-email-DRAFT.sql`  
- `supabase/VERIFY-POST-APPLY-PROD-welcome-email-READ-ONLY.sql`  
- `docs/auth-signup-risks.md`
