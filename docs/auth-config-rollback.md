# Rollback / emergência — configs Auth (owner)

Usar só se login/cadastro quebrar após mudança no Dashboard.

## A) Captcha Turnstile lockout

**Sintoma:** todos os logins falham com captcha / verification failed.  
**Causa típica:** enforcement ON no Supabase **antes** do frontend com site key estar em produção.

**Rollback:**
1. Supabase → Authentication → Bot and Abuse Protection → **Disable CAPTCHA** → Save.  
2. Hard refresh / unregister SW em https://utime.app.br  
3. Confirmar `/entrar` sem site key ainda funciona.  
4. Só reativar depois: deploy com `EXPO_PUBLIC_TURNSTILE_SITE_KEY` + smoke + então secret no Dashboard.

## B) Confirm Email

**Estado seguro atual:** Confirm Email **ON** (`mailer_autoconfirm=false`).  
**Não** desligar sem aceitação explícita de squatting.  
Se alguém desligar por engano e quiser reverter: Providers → Email → Confirm email **ON** → Save.

## C) Welcome SQL

APPLY `welcome_emails` é aditivo. Sem ROLLBACK automático neste pacote; tabela pode ficar vazia. Não drop sem SIM.

## D) Google provider

Desligar só com audit `google_only=0`. Reativar: Providers → Google → Enable (client IDs já salvos).

## E) Código (git)

```bash
# último main bom conhecido pré-#71 (exemplo)
git revert <merge-commit-sha>   # ou restore tip anterior
# Workers Builds redeploya automaticamente no push a main
```
