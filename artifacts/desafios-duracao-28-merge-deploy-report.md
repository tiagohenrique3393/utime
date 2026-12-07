# UTime — Merge + publicação: Desafios 30→28 (PR #51)

## Merge
- PR: https://github.com/tiagohenrique3393/utime/pull/51
- Estado: **MERGED** (`gh pr merge 51 --merge --delete-branch=false`)
- Merged at: `2026-12-07T02:43:53Z`
- Head: `8fe76ed3b83633caf1576ed93e6ec4f129fc79ea`
- Merge commit em `main`: `600450d36587050ac644e41700e0b83a4b252256`
- Parents: `7ce758811e2daa22ca1c279e851841a523c02771` + `8fe76ed3b83633caf1576ed93e6ec4f129fc79ea`
- Branch `cursor/desafios-duracao-28-7c64`: **preservada** (não deletada)

## Cloudflare Workers (produção)
- Check: Workers Builds: utime — **SUCCESS**
- Build ID: `c4c1aeb5-6691-438f-88b3-a86ae66f02c5`
- Version ID: `3b5331d6-0e7c-4659-b5c0-39b9ccf46b3f`
- Dash: https://dash.cloudflare.com/fd61960b4ab6ef6b874666a8000fdcdc/workers/services/view/utime/production/builds/c4c1aeb5-6691-438f-88b3-a86ae66f02c5
- GitHub check: https://github.com/tiagohenrique3393/utime/runs/146362127790
- Commit deployado: `600450d` (main)

## Bundle em https://utime.app.br

| | Antes | Depois |
|---|---|---|
| entry | `entry-0411c3619f3d1b8eff88e0ea21107654.js` | `entry-4ea323257eb641a010b8cfe325c2595d.js` |
| entry sha256 | `a8606213…6629ee` | `51998515…4ef799` |
| index sha256 | `957d4830…ea2063` | `a4237d0d…958f38` |
| size | 2558257 B | 2559092 B |
| cf-cache-status (amostra) | HIT | MISS (pós-deploy) |

### Markers no JS de produção
| Marker | Antes | Depois |
|---|---|---|
| `[7,14,21,28]` (`CHALLENGE_DURATIONS`) | 0 | **1** |
| `[7,14,21,30]` como lista padrão | **2** | 0 (só via `durationChoices` legado) |
| `LEGACY_CHALLENGE_DURATIONS` / `n=[30]` | ausente | presente |
| `durationChoices(30) → [7,14,21,30]` | N/A (30 era padrão) | presente (legado ativo) |
| chips usam `CHALLENGE_DURATIONS.includes(e)` | — | **2** usos (criação / UI) |

Snippet pós-deploy (lib):
```js
const t=[7,14,21,28],n=[30],o='desafios-1',...
e.isChallengeDuration=f,
e.isStoredChallengeDuration=function(t){return f(t)||30===t},
e.durationChoices=function(n){if(30===n)return[7,14,21,30];return t}
```

Snippet pós-deploy (UI chips):
```js
n=C.CHALLENGE_DURATIONS.includes(e);
// disabled quando não está em CHALLENGE_DURATIONS → opção 30 não clicável em criações novas
```

Conclusão bundle: **novo contrato de duração 7/14/21/28 está no JS de produção**; 30 permanece só para legado (`isStoredChallengeDuration` / `durationChoices`).

## SQL produção — **PENDÊNCIA OBRIGATÓRIA**
- Arquivo: `supabase/APPLY-PROD-desafios-duracao-28.sql`
- VERIFY: `supabase/VERIFY-PROD-desafios-duracao-28-READ-ONLY.sql`
- Status neste agent: **NÃO APLICADO**
- Motivo: sem `service_role` / Management API / Postgres URL nesta VM; sem secret autorizado para DDL Supabase.
- Risco se não aplicar: constraint / RPC antiga em prod ainda pode **rejeitar `duration_days=28`** na assinatura (UI já oferece 28).
- Ação owner: colar o APPLY inteiro no SQL Editor do projeto `svsxqpejzqejcvlshost` → Run → rodar VERIFY read-only.
- Migração: não destrutiva (contratos 30 preservados; drafts 30→NULL; contracts aceitam 28+30; drafts/RPC só 7/14/21/28).

## Limitações (auth)
- Sem login Premium em produção: não foi possível abrir Desafios autenticado e criar um contrato 28 dias end-to-end.
- Validação de produção = merge + CF SUCCESS + troca de entry hash + markers JS (28 padrão / 30 só legado).
- Sem wrangler / Cloudflare API token local: status via GitHub Check Runs da app Cloudflare Workers and Pages.
- SQL APPLY exige ação humana no Dashboard Supabase (ou secret service_role futuro).

## App code
Nenhuma alteração de código da app nesta rodada (somente merge + validação + este relatório / pendência documentada).
