# Runbook ÚNICO do owner — pós-CAPTCHA / pré-loja comercial

Atualizado **2026-12-14**. Tip `main` = `de066fd` (PR #73).  
Relatório: `artifacts/auditoria-pos-captcha-teststore-2026-12-14.md`.  
**GO** para RevenueCat **Test Store** (sandbox). Sem charges / sem store submit.

Agente: **0** rotate keys · **0** Confirm Email OFF · **0** Google Disable sem SIM · **0** ALTER templates.

## Já evidenciado (não refazer)

1. Tip `main` `de066fd` · CF Workers Builds **SUCCESS** · `https://utime.app.br` **200**  
2. CAPTCHA Auth **ON** — probes sem token → `400 captcha_failed` (signup/login/recover)  
3. Bundle: site key + `captchaToken` + soft-gate  
4. DNS: DKIM Resend + DMARC + CNAME `send`/`rsend`  
5. SMTP custom Resend + templates bilíngues (owner) — **não alterar**  
6. Vulns npm: **3 moderate** (`css-what` via svg) · 0 high/critical  
7. M3 A–D · Advisor 0/34/9 · lifetime claims prévios  
8. Confirm Email **ON** · Google UI removida  

## Ordem de ações manuais restantes

| # | Ação | Path / artefato | Critério de done | Bloqueia Test Store? |
|---|---|---|---|---|
| 1 | Inbox Auth 3 templates | Conta teste | Links `https://utime.app.br` | Não |
| 2 | Welcome SQL | `OWNER-CONSOLIDATED-…sql` Bloco A→B→A | `welcome_emails` EXISTS + RLS | Não |
| 3 | Welcome Edge | Secrets + `functions deploy send-welcome-email` | Invoke OK ou fail sem bloquear app | Não |
| 4 | Google audit + Francine | Bloco D + `docs/francine-login-checklist.md` | SIM → Providers → Google Disable | Não (higiene loja) |
| 5 | Redirects limpos | Auth → URL Configuration | Só `utime.app.br` | Não |
| 6 | Lifetime RO | Bloco E | 2 vitalícios premium | Não |
| 7 | E2E Free | `UTIME_E2E_*` → `npm run e2e:auth` | Opcional | Não |
| 8 | Confirm Email OFF? | Só com SIM + residual aceito | **Manter ON** por padrão | N/A |

## Não fazer agora

- Rotacionar Turnstile  
- `npm audit fix --force` / downgrade `react-native-svg`  
- APPLY SQL destrutivo / desligar RLS  
- Webhook RevenueCat **prod** / store submit  
- Desligar Confirm Email ou Google sem SIM + evidência  
- Alterar templates Auth bilíngues  
