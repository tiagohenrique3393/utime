# UTime — Ações manuais do proprietário (lista ÚNICA)

Atualizado **2026-12-11** (Advisor 0/34/9). Tip `main` **#66** `3567d1a`.  
Agente: **0 APPLY** / **0 merge**. Não inventar CPF/CNPJ/endereço.

## Parecer rápido

| Fase | Veredito | Notas |
|---|---|---|
| **1 — Iniciar RC sandbox** | **GO** | A–D OK; #66 merged; Advisor 34 confirma B/C/D fora |
| **2 — Validar RC** | Em aberto | Compra/restore/webhook sandbox — §14 |
| **3 — Publicar lojas** | **NO-GO** | O1/O8/O9/M11 + FASE 2 |

## Ações

| # | Ordem | Ação | Status | Fase |
|---|---|---|---|---|
| M1 | — | Inventário R01–R10 | **PASS** | — |
| M3 A–D | — | Harden prod | **PASS** | 1 ✓ |
| **#66** | — | Tip sync merge | **MERGED** `3567d1a` | 1 ✓ |
| Advisor | — | Security Advisor | **FEITO** 0/34/9 · 9 RLS detalhe opcional | — |
| M5-E2E | **1** | Free descartável + `UTIME_E2E_*` → `npm run e2e:auth` | **PENDING_INTERNAL** | 1 opcional / 2 |
| M6 | **2** | Confirmar inbox `utimesuporte@gmail.com` | **PENDING_INTERNAL** | — |
| M10 | **3** | Integração RC (SDK/webhook sandbox) | **Trabalho FASE 1→2** | 1–2 |
| M7 | — | O1 dados legais | **BLOCKED_EXTERNAL** | 3 |
| M8 | — | O9 versões | **BLOCKED_EXTERNAL** | 3 |
| M9 | — | O8 PF/Data Safety | **BLOCKED_EXTERNAL** | 3 |
| M11 | — | Contas lojas | **BLOCKED_EXTERNAL** | 3 |
| M4 | — | Vitalícios | **PASS** | — |
| M12 | — | Backfill legal | **N/A** | — |
| Leaked | — | Free: residual INFO; Pro opcional | **Não bloqueia FASE 1** | — |

## E2E setup (sem colar senhas)

```bash
# Conta Free isolada no Supabase Auth (não vitalícias)
export UTIME_E2E_FREE_EMAIL='…'
export UTIME_E2E_FREE_PASSWORD='…'
# opcional: EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY
npm run e2e:auth
```

## Não fazer

- Re-APPLY/ROLLBACK A–D sem regressão VERIFY  
- Merge sem `SIM` explícito  
- Ativar webhook/cobrança **prod** antes dos critérios FASE 2  
- Desligar RLS deny-all  
