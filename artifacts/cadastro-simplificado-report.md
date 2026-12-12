# UTime — PR #70 finalize gate (honesto)

Tip `21704fa` · https://github.com/tiagohenrique3393/utime/pull/70  
Preview: https://c29ffdc9-utime.tiagohenrique3393.workers.dev  
CI Workers Builds: **SUCCESS**  
**MERGE NÃO EXECUTADO** — faltam confirmações owner (Francine PASS, Confirm OFF done, welcome APPLY evidence).

## Checklist código (tip)

| Item | Status |
|---|---|
| Cadastro e-mail/senha/confirm + termos + CTA branco | **PASS** |
| `/conta-criada` + ENTRAR NO UTIME | **PASS** |
| Login e-mail/senha + Esqueci minha senha | **PASS** |
| Google fora da UX cadastro/login | **PASS** |
| Definir/alterar senha permanente (todos auth) | **PASS** |
| Welcome package VERIFY/APPLY/VERIFY + function | **PASS** (código) |
| OAuth Google só exclusão #69 | **PASS** |
| Exclusão / lifetimes / A–D / visual | **PASS** intocados |
| tsc/lint/unit | **PASS** (último push) |
| Screenshots artifacts | **PASS** |

## Gates owner (bloqueiam merge/prod)

| Gate | Status | Evidência necessária |
|---|---|---|
| Francine login e-mail+senha | **PENDING_OWNER** | Frase explícita: “Francine entrou com e-mail e senha OK” |
| Confirm Email OFF | **PENDING_OWNER** | Owner confirma toggle OFF no Dashboard |
| Welcome APPLY + secrets + deploy function | **PENDING_OWNER** | SIM WELCOME executado + VERIFY AFTER PASS |
| Google disable | **BLOCKED** | Só após Francine PASS + re-audit `google_only=0` + SIM |
| Merge → utime.app.br | **BLOCKED** | Resposta **SIM MERGE** após gates acima |
| E2E `UTIME_E2E_*` | **BLOCKED** | secrets ausentes (não bloqueia se owner aceitar) |

## Sequência manual AGORA (uma de cada vez)

1. **Francine** no preview tip: Entrar só e-mail+senha → Premium/Woman Time OK → responder no chat: login OK.  
2. **Confirm Email OFF** (Dashboard) — passos em `docs/auth-confirm-email-procedure.md` → confirmar no chat.  
3. **Welcome:** VERIFY-BEFORE → APPLY (`APPLY-PROD-welcome-email-DRAFT.sql`) → secrets Resend → deploy function → VERIFY-AFTER → smoke. Guia: `docs/welcome-email-owner-package.md`.  
4. Re-audit Google: `AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql` (esperar `google_only=0`).  
5. Se PASS: **SIM** disable Google (Dashboard Providers → Google OFF). Avaliar reauth exclusão #69.  
6. Responder **SIM MERGE** → aí sim merge + CF + smoke `https://utime.app.br`.

## Riscos Confirm Email (já doc)

`docs/auth-signup-risks.md` — squatting residual; aceitação owner requerida (autorizada para OFF após validação).
