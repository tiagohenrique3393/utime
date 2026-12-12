# UTime — PR #70 merge + publish report

**PR:** https://github.com/tiagohenrique3393/utime/pull/70 → **MERGED**  
**Merge commit:** `eec1373696c71b356bc20e61586050745b61e8f4` (`eec1373`)  
**Tip feature:** `6e460594aec4d37e2e9cd50bb4afe1758e44216b`  
**Prod:** https://utime.app.br  
**RevenueCat:** não tocado

## Owner gates (código vs Dashboard)

| Gate | Status | Evidência |
|---|---|---|
| Francine login e-mail+senha | **PASS** | Owner: “Francine consegue entrar utilizando e-mail e senha.” |
| Merge PR #70 | **DONE** | `gh pr merge 70 --merge` → `eec1373` |
| Workers Builds main | **SUCCESS** | check-run no SHA `eec1373` |
| Confirm Email OFF | **PENDING_OWNER** | Agente **não** toggled Dashboard |
| Welcome APPLY + Resend + deploy | **PENDING_OWNER** | Agente **não** aplicou SQL/secrets/deploy |
| Google disable | **PENDING_OWNER** | Só após AUDIT `google_only=0` + owner confirma toggle OFF |

## Checklist código (merged)

| Item | Status |
|---|---|
| Cadastro e-mail/senha + termos + CTA branco | **PASS** |
| `/conta-criada` + ENTRAR NO UTIME | **PASS** |
| Login e-mail/senha + Esqueci minha senha | **PASS** |
| Google fora da UX cadastro/login | **PASS** (código) |
| Definir/alterar senha permanente (todos auth) | **PASS** |
| Welcome package VERIFY/APPLY/VERIFY + function | **PASS** (código no repo; prod **PENDING**) |
| OAuth Google só exclusão #69 | **PASS** |
| Exclusão #69 / lifetimes / visual / features | **PRESERVADOS** (não reaplicados) |

## Prod smoke (agente; sem destruir lifetimes)

- `GET https://utime.app.br` → HTTP **200** (`cf-cache-status: HIT` — hard refresh / unregister SW se UI antiga)
- `/entrar` → **200**, texto e-mail/senha, **sem CTA Google** — `artifacts/prod_smoke_entrar.png`
- `/cadastro` → **200**, e-mail/senha/termos, **sem CTA Google** — `artifacts/prod_smoke_cadastro.png`
- `/alterar-senha` → redireciona para `/` sem sessão (esperado; rota autenticada presente no bundle)
- JSON: `artifacts/prod-smoke-auth.json`

## Manual restante (owner — A → B → C)

Ver resposta final / `docs/auth-confirm-email-procedure.md` + `docs/welcome-email-owner-package.md` + `supabase/AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql`.
