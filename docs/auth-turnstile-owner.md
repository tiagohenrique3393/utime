# Turnstile (CAPTCHA) — passos manuais owner (SIM)

**Ordem obrigatória:** frontend com widget + `captchaToken` **primeiro** → só depois ativar enforcement no Supabase.  
Secret key **nunca** no app / `EXPO_PUBLIC_*`.

## 1) Cloudflare Turnstile — widget já existe

**Não criar outro widget. Não rotacionar a Secret Key de novo. Não colar a Secret Key no chat.**

Widget atual (owner): domínio `utime.app.br`, modo **Managed**, Pre-clearance **OFF**.  
Site key pública já está em Cloudflare Builds como `EXPO_PUBLIC_TURNSTILE_SITE_KEY`.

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

## 5) Native iOS / Android

**NOT APPROVED** para CAPTCHA obrigatório. Turnstile roda no web (`auth-captcha.web.tsx`). O stub nativo **não** emite token; com site key no build o soft-gate bloqueia submit e orienta usar `utime.app.br`. Não declarar apps nativos prontos sem teste em device (WebView / build de desenvolvimento).

## 6) Enforcement — estado 2026-12-14

Probes sem `captchaToken`: login → `invalid_credentials`; recover → `200`.  
→ Secret Key + Enable CAPTCHA no Dashboard ainda **PENDING_OWNER** (código + site key em prod OK).
