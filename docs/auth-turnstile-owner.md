# Turnstile (CAPTCHA) — passos manuais owner (SIM)

**Ordem obrigatória:** frontend com widget + `captchaToken` **primeiro** → só depois ativar enforcement no Supabase.  
Secret key **nunca** no app / `EXPO_PUBLIC_*`.

## 1) Cloudflare Turnstile

1. Cloudflare Dashboard → **Turnstile** → Add widget.  
2. Hostnames: `utime.app.br`, `*.tiagohenrique3393.workers.dev`, `localhost`.  
3. Mode: Managed (ou Invisible).  
4. Copiar **Site key** (pública) e **Secret key** (privada).

## 2) App (site key pública)

Definir no build / EAS / **Cloudflare Workers Builds → Variables** (não commitar):

```bash
EXPO_PUBLIC_TURNSTILE_SITE_KEY=<site-key-publica>
```

Sem essa var, o widget **não** aparece e o app **não** bloqueia submit (safe merge).  
Auth ainda ignora token até o passo 3.

**Ordem anti-lockout:** (2) deploy com site key → smoke login → (3) secret + enforcement.  
Rollback: `docs/auth-config-rollback.md`.

## 3) Supabase (secret + enforcement) — só após deploy do frontend

1. Supabase → **Authentication** → **Bot and Abuse Protection** (ou Attack Protection).  
2. Enable CAPTCHA protection → provider **Cloudflare Turnstile**.  
3. Colar **Secret key** → Save.  
4. Testar `/cadastro`, `/entrar`, `/recuperar` no web.  
5. Sem token (curl direto) deve falhar após enforcement.

## 4) Confirm Email

**Permanece LIGADO** até greenlight separado. Este pacote **não** autoriza Confirm Email OFF.
