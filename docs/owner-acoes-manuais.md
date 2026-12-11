# UTime — Ações manuais do proprietário (lista ÚNICA)

Atualizado **2026-12-11** pós-merge **#67**. Tip `main` **`b7ee41c`**.  
Security-review **encerrado**. Agente: **0 APPLY** / **0 ROLLBACK**. Não inventar CPF/CNPJ/endereço.

## Parecer rápido

| Fase | Veredito | Notas |
|---|---|---|
| **1 — Iniciar RC sandbox** | **GO** | #66+#67 em main; Advisor 34; A–D tip intacto |
| **2 — Validar RC** | Em aberto | Compra/restore/webhook sandbox — §14 |
| **3 — Publicar lojas** | **NO-GO** | O1/O8/O9/M11 + FASE 2 |

## Testes manuais — **não aprovados**

| # | Teste | Status |
|---|---|---|
| Advisor export | **FEITO** 0/34/9 | — |
| E2E Free `UTIME_E2E_*` | **PENDING_MANUAL** | não PASS |
| Smoke Premium board/amigos/desafios | **PENDING_MANUAL** | não aprovado |
| Cron Dashboard verify | **PENDING_MANUAL** | não aprovado |
| Lifetime login opcional | **PENDING_MANUAL** | não aprovado |

## Ações

| # | Ordem | Ação | Status | Fase |
|---|---|---|---|---|
| M1 | — | Inventário R01–R10 | **PASS** | — |
| M3 A–D | — | Harden prod | **PASS** | 1 ✓ |
| **#66** | — | Tip sync merge | **MERGED** `3567d1a` | 1 ✓ |
| **#67** | — | Advisor 34 relatório | **MERGED** `b7ee41c` | 1 ✓ |
| Advisor | — | Security Advisor | **FEITO** 0/34/9 | — |
| M5-E2E | **1** | Free + `UTIME_E2E_*` → `e2e:auth` | **PENDING_MANUAL** | opcional |
| Smoke | **2** | Premium board/amigos/desafios | **PENDING_MANUAL** | opcional |
| Cron | **3** | Dashboard cron jobs | **PENDING_MANUAL** | opcional |
| Lifetime | **4** | Login vitalício opcional | **PENDING_MANUAL** | opcional |
| M6 | **5** | Inbox `utimesuporte@gmail.com` | **PENDING_INTERNAL** | — |
| M10 | **6** | Integração RC sandbox | **Trabalho FASE 1→2** | 1–2 |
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
