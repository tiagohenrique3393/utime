# UTime — Finalização cadastro/login/email — PR #70

Branch `cursor/cadastro-simplificado-7c64` · https://github.com/tiagohenrique3393/utime/pull/70  
**NÃO mergeado.** Sem Confirm Email OFF / welcome APPLY / Google disable sem SIM.

## Google audit (owner — usar estes números)

`total=9` · `email_only=8` · `google_only=1` · `google_and_email=0`  
Única `google_only` = **Francine** (lifetime). Tiago = e-mail/senha (não google_only).

## ETAPA 1 — implementado + fix visibilidade

**Bug:** `getAccountAccess` tratava identities vazias + e-mail como “já tem senha”, escondendo o botão da Francine.  
**Fix:** `resolveAccountAccess` usa identities + `app_metadata.providers`; `needsPassword = google && !emailIdentity`.  
Botão em **Perfil** e **Configurações**.

- `/entrar-google` + link em Entrar  
- `/definir-senha-conta` (Nova senha / Confirmar nova senha / show-hide / SALVAR SENHA)  
- Doc: `docs/francine-definir-senha.md`  
- Prova login Francine: **PENDING_OWNER**

## Checklist validação Francine (PENDING_OWNER)

| # | Passo | Owner |
|---|---|---|
| 1 | Abrir preview tip | |
| 2 | Entrar via “Já tenho conta com Google” | |
| 3 | Configurações → Definir senha | |
| 4 | Salvar senha (só ela escolhe; sem chat) | |
| 5 | Sair | |
| 6 | Entrar e-mail+senha | |
| 7 | Premium/dados intactos | |
| 8 | AUDIT-POST-FRANCINE-PASSWORD → google_only=0 | |

## Ordem ações manuais seguintes

1. Francine completar checklist (acima).  
2. Re-audit SQL pós-senha.  
3. Aceitar riscos Confirm Email OFF (`docs/auth-signup-risks.md`) + **SIM**.  
4. Confirm Email OFF (`docs/auth-confirm-email-procedure.md`).  
5. **SIM** welcome: VERIFY-BEFORE → APPLY → VERIFY-AFTER + Resend + deploy.  
6. **SIM** separado para disable Google (só se google_only=0 e exclusão reauth ok).  
7. Merge #70 só com autorização.

## Screenshots

`artifacts/cadastro_criar_conta.png` · `cadastro_sucesso.png` · `cadastro_entrar.png`

## Matriz

| Item | Status |
|---|---|
| Visual oficial | **PASS** |
| Set-password Francine (código) | **PASS** |
| Prova login Francine | **PENDING_OWNER** |
| Re-audit pós-senha | **PENDING** |
| Confirm Email OFF | **BLOCKED** até SIM+risco |
| Welcome APPLY | **BLOCKED** até SIM |
| Google disable | **BLOCKED** até Francine PASS + SIM |
| Exclusão #69 / lifetimes | **PASS** (intocados) |
| tsc/lint/unit | ver tip |
| E2E secrets | **BLOCKED** |
| Preview/CI | ver resposta tip |
