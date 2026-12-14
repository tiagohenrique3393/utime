# UTime — Ações manuais do proprietário (lista ÚNICA)

Atualizado **2026-12-14** pós CAPTCHA ON + tip `de066fd` (PR #73).  
**Relatório canônico:** `artifacts/auditoria-pos-captcha-teststore-2026-12-14.md`.  
**SQL único:** `supabase/OWNER-CONSOLIDATED-welcome-google-lifetime.sql`.

## Parecer rápido

| Fase | Veredito | Notas |
|---|---|---|
| **0 — Auth CAPTCHA / DNS Resend** | **PASS** (evidência agente) | CAPTCHA enforce; DKIM/DMARC/CNAME send/rsend |
| **1 — Iniciar RC Test Store** | **GO** | Sem charges · sem store submit · welcome/confirm **não** bloqueiam |
| **2 — Validar RC sandbox** | Em aberto | Compra/restore Test Store |
| **3 — Publicar lojas** | **NO-GO** | Google Francine · checklist lojas · E2E residual |

## Já fechado (não refazer)

| Item | Status |
|---|---|
| PR #73 + tip `de066fd` · CF SUCCESS | **FEITO** |
| Resend domínio + DKIM/DMARC/CNAME + SMTP Auth | **FEITO** (owner) |
| Templates Auth bilíngues | **FEITO** — não alterar |
| Turnstile CAPTCHA Enable + Secret | **FEITO** — não rotacionar |
| M3 A–D / Advisor 0/34/9 | **PASS** (citado) |
| Lifetime Tiago/Francine (prévio) | **PASS*** · re-VERIFY Bloco E |
| Google botão UI | **Removido** · provider Dashboard ainda ON |
| Confirm Email | **ON** (manter; não desligar sem SIM) |

## Pendências mínimas (não bloqueiam Test Store)

1. Inbox: 1× confirm + 1× reset (+ change) — validar links `utime.app.br`  
2. SQL consolidado: VERIFY → APPLY welcome → VERIFY + AUDIT Google + lifetime  
3. Secrets Resend Edge + `supabase functions deploy send-welcome-email`  
4. Francine checklist → SIM → Disable Google  
5. Limpar redirects localhost/preview no Dashboard se existirem  
6. (Opcional) `UTIME_E2E_*` → `npm run e2e:auth`

## E2E setup (sem colar senhas)

```bash
export UTIME_E2E_FREE_EMAIL='…'
export UTIME_E2E_FREE_PASSWORD='…'
npm run e2e:auth
```

## Não fazer

- Re-APPLY M3 A–D sem regressão  
- `npm audit fix --force`  
- Webhook/cobrança prod / store submit  
- Desligar RLS deny-all  
- Rotacionar Turnstile / recriar widget  
- Alterar templates Auth  
- Desligar Confirm Email ou Google sem SIM + evidência  
