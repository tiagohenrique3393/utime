# UTIME — Merge + publicação: pontos individuais (PR #50)

## Merge
- PR: https://github.com/tiagohenrique3393/utime/pull/50
- Estado: **MERGED** (`gh pr merge 50 --merge --delete-branch=false`)
- Merged at: 2026-12-07T01:54:39Z
- Head: `4e8e8c5e13895e1d7e77f108f0af59a09f2f4be1`
- Merge commit em `main`: `7ce758811e2daa22ca1c279e851841a523c02771`
- Parents: `57884eb` + `4e8e8c5`
- Branch `cursor/progresso-pontos-individuais-5597` mantida

## Cloudflare Workers (produção)
- Check: Workers Builds: utime — **SUCCESS**
- Build ID: `8f792908-8c8b-4384-99c0-20bcfd5dd1e7`
- Version ID: `d84aef38-e43c-4698-a0c9-d999c61ce3ad`
- Dash: https://dash.cloudflare.com/fd61960b4ab6ef6b874666a8000fdcdc/workers/services/view/utime/production/builds/8f792908-8c8b-4384-99c0-20bcfd5dd1e7
- GitHub check: https://github.com/tiagohenrique3393/utime/runs/146344205448
- Commit deployado: `7ce7588` (main)
- Completed at: 2026-12-07T01:56:56Z

## Bundle em https://utime.app.br
| | Antes | Depois |
|---|---|---|
| entry | `entry-4d272d242c3e28b8105e4fc6828d15e5.js` | `entry-0411c3619f3d1b8eff88e0ea21107654.js` |
| entry sha256 | `4a6e2227…efd98a` | `a8606213…6629ee` |
| index sha256 | `548fd491…c3fd3f` | `957d4830…ea2063` |
| size | 2558023 B | 2558257 B |

### Markers no JS de produção
- `habitIntervalPercent`: 0 (função privada; minify remove o nome) — esperado
- `habitRatioThrough`: 3 (card/consolidado)
- `habitCountsOn`: 1
- `endLabelPlacement`: 0 → **2** (anti-overlap META deste PR)
- `metaLabelOffsetY`: 2

### Prova estrutural no bundle (pontos individuais)
**Antes (#49 acum):** `habit:t.map((n,l)=>{…N(t.slice(0,l+1).filter(…))})`  
**Depois (#50 individual):** `habit:t.map(t=>t>o?null:N([t],o,S,w,P))`  
Mês/Ano: `N(t.dates,…)` em vez de `slice(0,l+1).flatMap`.

## Evidências SEMANA / MÊS / ANO (fixture harness math)
Testes: `npx tsx --test progress-wellbeing` + `wellbeing-chart-visual` → pass.

### SEMANA (fixture 30/11–06/12)
```
SEG=72.73 | TER=72.73 | QUA=81.82 | QUI=81.82 | SEX=81.82 | SÁB=72.73 | DOM=63.64
acum #49 (ref): 72.73 | 72.73 | 75.76 | 77.27 | 78.18 | 77.27 | 75.32
card/etiqueta = 75.32%
DOM individual 63.64 ≠ card 75.32: true
```

### MÊS (PercentPoints)
```
points individual: 50.00 | 70.00 | 80.00 | 90.00
card consolidado: 72.5
última SEM 90 ≠ card 72.5: true
```

### ANO
```
Jan…Set=null | Out=60 | Nov=70 | Dez=null
card: 66.67  (Nov individual=70 ≠ card anual)
```

## Preview harness visual
`/progresso-charts-preview` ainda tem séries monotônicas de demo (não atualizadas neste PR). Evidência de individual ≠ consolidado veio dos testes/fixture + diff do bundle prod, não de screenshot autenticado.

## Limitações (auth)
- Sem login em produção: não foi possível abrir Progresso autenticado em utime.app.br com dados reais do usuário.
- Validação de produção = bundle hash + markers JS (`endLabelPlacement`) + padrão `N([t],…)` + CF SUCCESS + testes da math.
- Sem wrangler/Cloudflare API token local: status via GitHub Check Runs da app Cloudflare Workers and Pages.
- Subagent sem `cursor-subscriptions`: poll manual do check-run (SUCCESS em ~2 min).

## Segurança / escopo
- Sem alteração de código neste merge-run (somente merge + validação).
- Sem SQL. DIA timed / oficiais / America/Sao_Paulo / Free-Premium intactos.
