# Finalização PR #71 — auth security / publicação

**PR:** https://github.com/tiagohenrique3393/utime/pull/71  
**Branch tip:** `db7a3ff` · CI Workers Builds tip: **SUCCESS**  
**Prod:** https://utime.app.br  
**Confirm Email:** **ON** (não desligar neste ciclo)

## Automação neste ambiente

| Capacidade | Resultado |
|---|---|
| Secrets no env / list-available-secrets | **BLOCKED** — nenhuma credencial Turnstile/Supabase management/Resend/Cloudflare API presente |
| supabase CLI autenticado | **BLOCKED** — CLI/token ausentes |
| wrangler auth / CF API token | **BLOCKED** |
| gh secrets list | **BLOCKED** (403 integration) |
| Captcha soft-gate (sem site key) | **PASS** — `isTurnstileConfigured()===false` → login não exige token |
| CI tip | **PASS** |
| Probe signup | **FAIL mailer** — HTTP 500 `Error sending confirmation email` (Confirm ON) |
| `welcome_emails` em prod | **PENDING** — REST PGRST205 table missing |
| DKIM Resend DNS | **PASS/INFO** — `resend._domainkey.utime.app.br` TXT presente |
| SPF apex | **PENDING_OWNER** — sem TXT SPF claro na leitura dig |
| Google disable | **PENDING_OWNER** — precisa AUDIT-POST + Dashboard/API |
| E2E disposable | **BLOCKED** — sem `UTIME_E2E_*` |

## Gates de merge de CÓDIGO

- Captcha **opcional** até site key + Dashboard secret → **não** lockout no merge.  
- Soft verify + recovery + docs 500 → no tip.  
- Alterar senha permanente intacto (`/alterar-senha`, Perfil+Config).  
- Exclusão #69 / lifetimes / visual / RC → preservados / sem RC.
