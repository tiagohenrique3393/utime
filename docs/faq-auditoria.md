# Auditoria FAQ oficiais (1–45) vs código/DB

Data: 2026-12-09 · Branch: `cursor/suporte-legal-revenuecat-prep-7c64`

Regra: divergência → ajustar texto (não mudar regras aprovadas).

| # | Tema | Resultado | Evidência |
|---|---|---|---|
| 12 | % progresso | **Texto ajustado** | `exactDailyPercent` / `habitRatioThrough`: (done÷planned)×100; relevância não entra |
| 13 | Relevância | OK | Ranking usa alta/média/baixa (`circle.ts`) |
| 15 | Cores | OK | `getProgressColor`: &lt;70 vermelho, &lt;100 verde, 100 dourado |
| 19 | 10 hábitos | OK | `essentialSlots` 2/4/4 |
| 20 | 100+10 | **Texto expandido** | essenciais 20/10/5; bônus 5/2.5/1 cap 10; `DAY_CAP` 110 |
| 21 | Ciclos | OK | semana=segunda, mês=dia 1, ano=1º jan; `America/Sao_Paulo` |
| 23 | Sair ranking | **Texto expandido** | `circle_leave` + UI: zera ciclos em andamento; histórico preservado |
| 25 | Duração | OK | `CHALLENGE_DURATIONS` 7/14/21/28; legado 30 |
| 26 | Um contrato | OK | unique index `challenge_contracts_one_active` |
| 30 | Humor incompleto | **Texto expandido** | `dailyMoodAverage` ignora ausentes; ausência ≠ 0 |
| 33 | Preço | **Texto ajustado** | R$ 139,90 referência BR; cobrança ainda não ativa; loja manda depois |
| 31 | Hidratação | OK | hidratação oficial fora do score de hábitos |
| demais | — | OK com copy da minuta | alinhado ao produto atual |

Arquivo publicado: `src/lib/support-faq.ts` (45 itens).
