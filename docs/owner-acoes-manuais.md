# UTime — Ações manuais do proprietário (lista ÚNICA)

Atualizado **2026-12-14** pós re-auditoria pré-RC. Tip `main` base `5715aff` (+ PR desta finalização).  
**Fonte canônica ordenada:** `docs/owner-runbook-pre-rc.md`.

## Parecer rápido

| Fase | Veredito | Notas |
|---|---|---|
| **0 — Auth/mailer/CAPTCHA/welcome** | **NO-GO** até runbook 1–7 | SMTP/SPF/DMARC, CAPTCHA Dashboard, welcome |
| **1 — Iniciar RC sandbox** | **NO-GO** nesta data | Depende da Fase 0 |
| **2 — Validar RC** | Em aberto | Compra/restore/webhook sandbox |
| **3 — Publicar lojas** | **NO-GO** | O1/O8/O9/M11 + FASE 2 |

## Já fechado (não refazer)

| Item | Status |
|---|---|
| PR #72 vulns + Turnstile sticky | **MERGED** · CF SUCCESS |
| Turnstile widget + site key prod | **FEITO** (não recriar/rotacionar) |
| M3 A–D / Advisor 0/34/9 | **PASS** |
| Lifetime Tiago/Francine (prévio) | **PASS** · RO opcional |
| Google botão UI | **Removido** · provider Dashboard PENDING |
| Confirm Email | **ON** (não desligar sem SIM) |

## Pendências (ver runbook)

1. Templates Auth paste  
2. URL Configuration  
3. SMTP Resend Auth  
4. DNS SPF + DMARC  
5. CAPTCHA Enable + Secret  
6–7. Welcome VERIFY→APPLY→deploy  
8. Google Disable pós Francine  
9. Confirm Email OFF (opcional, residual)  
10. E2E `UTIME_E2E_*`  
11. Lifetime RO paste  
12. Inbox suporte  

## E2E setup (sem colar senhas)

```bash
export UTIME_E2E_FREE_EMAIL='…'
export UTIME_E2E_FREE_PASSWORD='…'
npm run e2e:auth
```

## Não fazer

- Re-APPLY M3 A–D sem regressão  
- `npm audit fix --force`  
- Webhook/cobrança prod  
- Desligar RLS deny-all  
- Rotacionar Turnstile sem necessidade  
