# UTime — Finalização Auth PR #70

Branch `cursor/cadastro-simplificado-7c64` · https://github.com/tiagohenrique3393/utime/pull/70  
**NÃO mergeado.** Sem Confirm Email OFF / Google disable / welcome APPLY sem SIM.

## O que ficou

| Item | Status |
|---|---|
| Cadastro e-mail/senha/confirm + termos + CTA branco | **PASS** |
| Sucesso `/conta-criada` + ENTRAR NO UTIME branco | **PASS** |
| Login e-mail/senha + Esqueci minha senha | **PASS** |
| Google removido da UX cadastro/login | **PASS** (OAuth só exclusão #69) |
| **Definir / alterar senha** permanente (todos auth) | **PASS** `/alterar-senha` + Perfil + Configurações |
| Welcome Resend pacote | **PASS** código / **BLOCKED** APPLY até SIM |
| Francine login e-mail+senha | **PENDING_OWNER** |
| Exclusão #69 / lifetimes / A–D | **PASS** intocados |
| Confirm Email OFF / Google disable | **BLOCKED** até SIM |
| E2E secrets | **BLOCKED** |
| Merge | **BLOCKED** |

## Navegação senha

Perfil → **DEFINIR / ALTERAR SENHA** (abaixo do e-mail)  
ou Configurações → **DEFINIR / ALTERAR SENHA**  
Tela: Nova senha · Confirmar · show/hide · dicas · SALVAR SENHA · Cancelar  
Sucesso só após `updateUser` Auth: **SENHA ATUALIZADA COM SUCESSO**

## Ordem owner

1. Francine: login e-mail+senha no tip (`docs/francine-login-checklist.md`)  
2. Aceitar risco + **SIM** Confirm Email OFF (se quiser acesso imediato no cadastro)  
3. **SIM** welcome VERIFY→APPLY→VERIFY + Resend  
4. **SIM** Google disable só após Francine PASS + re-audit  
5. Merge só com autorização

## Screenshots

`artifacts/cadastro_criar_conta.png` · `cadastro_entrar.png` · `cadastro_sucesso.png`  
(+ captura alterar-senha / perfil se geradas neste tip)
