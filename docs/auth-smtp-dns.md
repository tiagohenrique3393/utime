# SMTP Auth / Resend / DNS — evidência pública (2026-12-14)

## Evidência dig (esta sessão)

| Registro | Resultado |
|---|---|
| `TXT utime.app.br` (SPF) | **AUSENTE** (1.1.1.1 e 8.8.8.8) |
| `TXT resend._domainkey.utime.app.br` (DKIM Resend) | **PRESENTE** (p=MIGf… RSA) |
| `TXT _dmarc.utime.app.br` | **AUSENTE** |
| `CNAME/TXT send.utime.app.br` | **AUSENTE** |
| NS | Cloudflare (`arvind` / `monika`) |

**Conclusão:** DKIM Resend no apex existe; **SPF e DMARC no apex ainda não**. Não declarar SMTP Auth “feito”. Um e-mail que chegou uma vez ≠ mailer estável.

## SMTP Auth (Dashboard) — PENDING_OWNER

Supabase → **Project Settings** → **Authentication** → **SMTP Settings** (ou Authentication → SMTP):

| Campo | Valor esperado |
|---|---|
| Enable custom SMTP | ON |
| Host | `smtp.resend.com` |
| Port | `587` |
| Username | `resend` |
| Password | API key Resend (**nunca no chat / nunca no app**) |
| Sender name | `UTime` |
| Sender email | `no-reply@utime.app.br` (**domínio verificado**) |
| Reply-To (se houver) | `utimesuporte@gmail.com` |

**Proibido:** usar Gmail como `from` no Resend sem domínio autorizado.

Resend → Domains → domínio verificado → desligar **click tracking** em e-mails Auth se configurável.

## Auth probes (esta sessão)

| Chamada | Resultado |
|---|---|
| `GET /auth/v1/settings` | `mailer_autoconfirm=false` · `email=true` · `google=true` |
| `POST /token` sem captcha | `400 invalid_credentials` |
| `POST /recover` sem captcha | `200` (CAPTCHA Auth **ainda OFF**) |
| `welcome_emails` REST | `PGRST205` tabela **ausente** |

## Diferenciação de erros (app)

| Sintoma | Causa provável |
|---|---|
| `invalid_credentials` / 400 login | senha/e-mail errados (não mailer) |
| `Error sending confirmation email` / 500 signup | mailer Auth (SMTP) com Confirm ON |
| mensagem Turnstile | captcha inválido/ausente após enforcement |
