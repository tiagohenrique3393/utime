# SMTP Auth / Resend / DNS — evidência pública (re-probe 2026-12-14 noite)

## Evidência dig (re-probe)

| Registro | Resultado |
|---|---|
| `TXT utime.app.br` (SPF apex) | **vazio** (SPF via subdomínio `send` — padrão Resend) |
| `TXT resend._domainkey.utime.app.br` (DKIM) | **PRESENTE** |
| `TXT _dmarc.utime.app.br` | **PRESENTE** `v=DMARC1; p=none;` |
| `CNAME send.utime.app.br` | → `send.forge.rmta.net.` (+ SPF no target) |
| `CNAME rsend.utime.app.br` | → `rsend-sae1.forge.rmta.net.` |
| NS | Cloudflare (`arvind` / `monika`) |

**Conclusão DNS:** DKIM + DMARC + CNAME send/rsend **OK**. Owner: domínio Resend verificado + SMTP Auth custom **ON** (não refazer). Entrega inbox = confirmação **1×** do owner (agente sem mailbox).

## SMTP Auth (Dashboard) — feito pelo owner (não rotacionar)

Supabase → Authentication → SMTP:

| Campo | Valor esperado |
|---|---|
| Enable custom SMTP | ON |
| Host | `smtp.resend.com` |
| Port | `587` |
| Username | `resend` |
| Password | API key Resend (**nunca no chat / nunca no app**) |
| Sender name | `UTime` |
| Sender email | domínio verificado Resend |
| Reply-To (se houver) | `utimesuporte@gmail.com` |

## Auth probes (re-probe CAPTCHA ON)

| Chamada | Resultado |
|---|---|
| `GET /auth/v1/settings` | `mailer_autoconfirm=false` · `email=true` · `google=true` |
| `POST /token` sem captcha | `400 captcha_failed` |
| `POST /recover` sem captcha | `400 captcha_failed` |
| `POST /signup` sem captcha | `400 captcha_failed` |
| `welcome_emails` REST | `PGRST205` tabela **ainda ausente** |

## Diferenciação de erros (app)

| Sintoma | Causa provável |
|---|---|
| `invalid_credentials` / 400 login | senha/e-mail errados (não mailer) — **após** passar captcha |
| `captcha_failed` / 400 | token ausente/inválido (Turnstile) |
| `Error sending confirmation email` / 500 signup | mailer Auth (SMTP) com Confirm ON |
| mensagem Turnstile na UI | soft-gate / widget |
