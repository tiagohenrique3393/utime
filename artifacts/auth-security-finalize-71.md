# Finalização PR #71 — auth security / publicação

**PR:** https://github.com/tiagohenrique3393/utime/pull/71 → **MERGED**  
**Merge:** `5d0129f4a4065b83eb25aa449542c77900ea4346`  
**Tip feature:** `8519253`  
**Workers Builds main:** **SUCCESS**  
**Prod:** https://utime.app.br → HTTP 200 (`cf-cache-status` HIT/MISS — hard refresh / unregister SW se UI antiga)  
**Confirm Email:** **ON** — **não** desligar neste ciclo  
**Captcha enforcement:** **OFF** (Auth ainda não exige token; login probe → `invalid_credentials` 400, não captcha)

## Automação neste ambiente

| Capacidade | Resultado |
|---|---|
| Secrets env / Cloudflare / Supabase management / Resend | **BLOCKED** — credenciais ausentes no agent |
| Turnstile widget create via API | **BLOCKED** |
| Bot/Abuse Turnstile enable | **BLOCKED** (Dashboard) |
| Welcome APPLY + function deploy | **PENDING_OWNER** (`welcome_emails` ausente — PGRST205) |
| Auth SMTP fix (500 confirmation) | **PENDING_OWNER** — 500 ainda reproduzível |
| Google disable | **PENDING_OWNER** — AUDIT-POST + Dashboard |
| DKIM Resend DNS | **PASS/INFO** — `resend._domainkey.utime.app.br` |
| Soft captcha merge-safe | **PASS** |
| Alterar senha rota/código | **PASS** (Perfil+Config → `/alterar-senha`) |
| Francine e-mail+senha | **PASS** (owner prévio) |
| E2E disposable | **BLOCKED** (sem `UTIME_E2E_*`) |

## Rollback

`docs/auth-config-rollback.md` — desligar CAPTCHA Dashboard se lockout; Confirm Email permanece ON como estado seguro.
