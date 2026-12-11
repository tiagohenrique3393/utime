# UTime — Finalização PR #70

Branch `cursor/cadastro-simplificado-7c64` · https://github.com/tiagohenrique3393/utime/pull/70  
**Sem merge** sem SIM owner.

## Removido nesta finalização

- Google da UX de cadastro/login (incl. “Já tenho conta com Google” / `/entrar-google`)  
- Fluxo temporário Definir senha (Perfil, Configurações, `/definir-senha-conta`)  
- `setLoggedInPassword`  
**Mantido:** OAuth Google só em exclusão (#69); `Esqueci minha senha`; visual conta criada; welcome package (SIM); `resolveAccountAccess` p/ exclusão.

## Auth UX final

- Cadastro/login: e-mail+senha only · CTA branco/preto · glow · Barlow/Manrope  
- Sucesso `/conta-criada` · welcome informativo (código)  
- Confirm Email OFF + Resend APPLY = **SIM** owner

## Ordem manual

1. Confirm Email OFF (SIM + riscos)  
2. Welcome VERIFY→APPLY→VERIFY + Resend (SIM)  
3. Francine prova login e-mail+senha (`docs/francine-login-checklist.md`)  
4. Google disable (SIM, só após 3)  
5. Merge #70 (SIM)

## Matriz

| Item | Status |
|---|---|
| Visual cadastro/sucesso/login | **PASS** |
| Google fora da UX auth | **PASS** |
| Temp Definir senha removido | **PASS** |
| Exclusão #69 / lifetimes | **PASS** |
| Francine login e-mail+senha | **PENDING_OWNER** |
| Confirm Email OFF | **BLOCKED** SIM |
| Welcome APPLY | **BLOCKED** SIM |
| Google disable | **BLOCKED** até Francine + SIM |
| tsc/lint/unit | ver tip |
| E2E | **BLOCKED** secrets |
| Merge | **BLOCKED** |
