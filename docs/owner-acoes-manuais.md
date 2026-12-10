# UTime — Ações manuais do proprietário (lista ÚNICA, ordem)

Atualizado pós **A–D APPLIED+VALIDATED** (2026-12-10). Tip `main`: `dd9e39a` (#64). Sync tip: branch `cursor/m3-bcd-repo-sync-7c64`.  
Agente: **0 APPLY** prod. Não inventar CPF/CNPJ/endereço/aceites.

| # | Ordem | Ação | Status | Bloqueia GO RC? |
|---|---|---|---|---|
| M1 | — | Inventário RO R01–R10 | **VALIDADO** | — |
| **M3-A** | — | Avatars Dashboard | **ACCEPTED** | — |
| **M3-B** | — | `circle_close_elapsed` | **APPLIED+VALIDATED** | — |
| **M3-C** | — | friends_as_of REVOKE | **APPLIED+VALIDATED** | — |
| **M3-D** | — | settle REVOKE | **APPLIED+VALIDATED** | — |
| Advisor-re | **1** | Re-export Security Advisor pós B/C/D | **PENDENTE** | Confiança M3 |
| RLS-nine | **2** | Colar VERIFY RLS nine (se falta) | **PENDENTE** paste | Confiança |
| M5-E2E | **3** | `UTIME_E2E_FREE_*` → `npm run e2e:auth` | **BLOCKED** secrets | Smoke auth |
| M2 | — | Desafios 28 D01–D06 | **PASS** | — |
| M4 | — | Vitalícios | **PASS** | — |
| M6 | **4** | Caixa `utimesuporte@gmail.com` | **PENDING** | Suporte |
| M7 | **5** | O1 dados legais → termos/privacidade | **BLOCKED** | Jurídico |
| M8 | **6** | O9 versões definitivas | **BLOCKED** até O1 | Lojas |
| M9 | **7** | O8 PF / Apple / Data Safety | **PENDING** | Submissão |
| M10 | **8** | O7 RevenueCat + webhook autenticado | **BLOCKED** (webhook off) | Monetização |
| M11 | **9** | Contas/contratos lojas | **BLOCKED** | Publicação |
| M12 | — | Backfill legal | **N/A** | — |
| Leaked-pw | — | Free: min length / MFA; Pro HIBP | **PENDING/INFO** | — |

## Não fazer

- Re-APPLY / ROLLBACK A–D sem regressão VERIFY  
- Re-aplicar `circle.sql` / `desafios.sql` / friends CONSOLIDATED **antigos** que GRANT EXECUTE (tip sync já removeu)  
- Ativar webhook RC sem GO  
- Desligar RLS nas 9 tabelas deny-all  
- E2E / delete nas contas vitalícias Tiago & Francine  

## Tip sync

- `supabase/APPLY-PROD-m3-bcd-hardening-SYNC.sql` — REVOKEs B/C/D (já em prod; só se VERIFY falhar)  
- Canônicos: `circle.sql` (corpo B + revoke), `desafios.sql` (revoke settle), friends APPLY sem GRANT cliente  

## Veredito

**NO-GO RevenueCat** até Advisor re-export + (desejável) E2E + O7/webhook + O1/O8/O9/M11 conforme matriz acima.
