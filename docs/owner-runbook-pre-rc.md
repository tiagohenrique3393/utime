# Runbook ÚNICO do owner — pré-RevenueCat (ordem)

Atualizado **2026-12-14**. Não colar secrets no chat. Agente: **0** APPLY SQL / **0** rotate keys / **0** Confirm Email OFF / **0** Google Disable sem SIM.

## Já evidenciado (não refazer)

1. Tip `main` `5715aff` (#72) · CF Workers Builds **SUCCESS** · `https://utime.app.br` **200**  
2. Turnstile no bundle prod (site key + `captchaToken`) · widget Managed domínio `utime.app.br`  
3. Vulns npm: **3 moderate** (`css-what` via `react-native-svg`) · 0 high/critical  
4. M3 A–D harden · Advisor 0/34/9 · lifetime Tiago/Francine (claims prévios)  
5. Confirm Email **ON** · Google UI removida · `/alterar-senha` existe  

## Ordem de ações manuais

| # | Ação | Path / artefato | Critério de done |
|---|---|---|---|
| 1 | Colar templates Auth bilíngues | Auth → Email Templates · `docs/auth-email-templates-paste.md` | 1 e-mail/teste por ação |
| 2 | Site URL + Redirects | Auth → URL Configuration · Site `https://utime.app.br` · redirects `https://utime.app.br/**` + `/redefinir-senha` | Sem localhost prod |
| 3 | SMTP Auth Resend | Auth SMTP · `docs/auth-smtp-dns.md` | Confirmation + reset chegam; SPF+DMARC apex |
| 4 | DNS SPF + DMARC | Cloudflare DNS do `utime.app.br` | TXT SPF + `_dmarc` (não clobber DKIM Resend) |
| 5 | CAPTCHA enforcement | Auth → Bot and Abuse → Turnstile Secret + Enable | curl sem token falha; login web OK |
| 6 | Welcome SQL | VERIFY unificado → SIM → APPLY → VERIFY · `docs/welcome-email-owner-package.md` | `welcome_emails` existe (hoje PGRST205) |
| 7 | Welcome Edge Function | Secrets `RESEND_API_KEY` + `WELCOME_EMAIL_FROM` → deploy `send-welcome-email` | Falha não bloqueia app |
| 8 | Google disable | Francine checklist PASS → `AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql` → SIM → Providers → Google Disable | Sem google-only lockout |
| 9 | Confirm Email OFF? | Só após 3–5 + aceitação residual · `docs/auth-confirm-email-procedure.md` | **SIM explícito**; senão manter ON |
| 10 | E2E Free descartável | Secrets `UTIME_E2E_*` → `npm run e2e:auth` | Opcional pré-RC sandbox |
| 11 | Lifetime RO (opcional) | `supabase/AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql` | R08/R09 = 2 vitalícios |
| 12 | Inbox suporte | `utimesuporte@gmail.com` | Recebe Reply-To / suporte |

## Não fazer agora

- Rotacionar Turnstile sem necessidade  
- `npm audit fix --force` / downgrade `react-native-svg`  
- APPLY SQL destrutivo / desligar RLS  
- Webhook RevenueCat prod / store submit  
- Desligar Confirm Email ou Google sem SIM + evidência  
