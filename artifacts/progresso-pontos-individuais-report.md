# UTIME — Validação final: pontos individuais nos gráficos de Progresso

## Branch / PR
- Branch: `cursor/progresso-pontos-individuais-5597`
- Commit: `f2cca04`
- Push: OK → `origin/cursor/progresso-pontos-individuais-5597`
- **PR URL (criar):** https://github.com/tiagohenrique3393/utime/pull/new/cursor/progresso-pontos-individuais-5597
- `gh pr create` / ManagePullRequest: indisponíveis nesta sessão (GraphQL createPullRequest denied). Parent deve abrir/mergear o PR.

## Problemas encontrados (auditoria)
1. **Math pós-#49 errada vs regra desta tarefa:** `wellbeingSeries` acumulava até o ponto (`dates.slice(0,i+1)` + `habitRatioThrough` / `cumulativeAverage`). Y da ponta = card; intermediários = acumulado.
2. **Overlap etiqueta × META 70%:** badge na ponta direita ~70% colidia com texto `META 70%` (refs anexadas).
3. Tooltips herdavam a série — ficavam acumulados; corrigidos automaticamente ao trocar a origem dos pontos.

## Antes → Depois

### SEMANA (fixture 30/11–06/12, 58/77)
| Dia | Individual real | Ponto #49 (acum) | Ponto agora |
|-----|-----------------|------------------|-------------|
| SEG | 72,73 | 72,73 | **72,73** |
| TER | 72,73 | 72,73 | **72,73** |
| QUA | 81,82 | 75,76 | **81,82** |
| QUI | 81,82 | 77,27 | **81,82** |
| SEX | 81,82 | 78,18 | **81,82** |
| SÁB | 72,73 | 77,27 | **72,73** |
| DOM | 63,64 | 75,32 | **63,64** |
| Card/etiqueta/círculo | 75,32 | 75,32 | **75,32** (≠ Y DOM) |

### MÊS (exemplo PercentPoints)
Antes (acum): 50 → 60 → 66,67 → 72,5 (=card)  
Agora (individual): **50 → 70 → 80 → 90**; card **72,5**

### ANO
Ponto DEZ = consolidado do MÊS dezembro (mesma razão nas datas do mês).  
Card anual = razão oficial do ano (pode diferir do ponto DEZ).

## Origem dos pontos
| Período | Função | Intervalo do ponto | Card/etiqueta |
|---------|--------|--------------------|---------------|
| SEMANA | `habitIntervalPercent([day])` / `sleepOn` / `moodOnDay` | dia civil | `habitRatioThrough(elapsed week)` |
| MÊS | `habitIntervalPercent(bucket.dates)` | 1–7 / 8–14 / 15–21 / 22–último | `habitRatioThrough(month)` |
| ANO | `habitIntervalPercent(month.dates)` | mês civil | `habitRatioThrough(year)` |
| DIA | timed intacto (`cumulativeDayHabitsSeries`) | — | — |

Fonte de hábitos: `habitLogs` → Σ done/Σ planned no intervalo; fallback `PercentPoint` → média dos dias presentes. Ausência ≠ 0%; futuro = null. Origem visual 0% só no SVG.

## Arquivos
- `src/lib/progress-wellbeing.ts` — séries individuais
- `src/lib/progress-wellbeing.test.ts`
- `src/lib/wellbeing-chart-visual.ts` — `endLabelPlacement` + `metaLabelOffsetY` reforçado
- `src/lib/wellbeing-chart-visual.test.ts`
- `src/components/wellbeing-chart.tsx`
- `src/app/progresso.tsx` (comentário)
- `src/app/progresso-charts-preview.tsx` (comentário)
- `artifacts/progresso-pontos-individuais-diagnostico.txt`

## Testes locais
- `npx tsc --noEmit` → OK
- `npx expo lint` → OK
- `npm test` → OK (incl. progress-wellbeing + wellbeing-chart-visual)

## CI / Cloudflare / produção
- Sem workflows Actions no repo; deploy CF dispara no merge em `main`.
- **Pendência parent:** abrir PR → merge → aguardar Workers Builds SUCCESS → confirmar bundle em https://utime.app.br
- Sem login prod: não dá para screenshot autenticado dos charts com dados reais nesta sessão.

## Segurança
- Sem SQL. Histórico / oficiais / America/Sao_Paulo / Free-Premium / outras features: intactos.
- Visual UI não redesenhado (só math + anti-overlap da etiqueta).

## Pendências
1. Parent cria e mergeia PR a partir da URL acima.
2. Após CF SUCCESS: validar markers `habitInterval` / séries e hashes do bundle em utime.app.br.
3. Screenshot SEMANA/MÊS/ANO autenticado (opcional; requer sessão).
