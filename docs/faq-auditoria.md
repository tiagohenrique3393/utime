# Auditoria FAQ oficiais (1–45) vs código/DB

Data: 2026-12-09 · Branch: `cursor/legal-sql-rc-final-7c64` (revalidação pós-PR #53)

Regra: divergência → ajustar texto (não mudar regras aprovadas).

| # | Tema | Resultado | Evidência |
|---|---|---|---|
| 4 | Cadastro | OK | Aceite Termos + ciência Privacidade no `cadastro.tsx` |
| 8 | Exclusão | OK | `/excluir-conta` + aviso de assinatura na loja |
| 12 | % progresso | OK (PR #53) | `exactDailyPercent` / acumulado; relevância fora |
| 13 | Relevância | OK | Ranking usa alta/média/baixa |
| 15 | Cores | OK | `<70` vermelho, `<100` verde, `100` dourado |
| 19 | 10 hábitos | OK | slots 2/4/4 |
| 20 | 100+10 | OK (PR #53) | essenciais + bônus cap 10; `DAY_CAP` 110 |
| 21 | Ciclos | OK | semana/mês/ano · `America/Sao_Paulo` |
| 23 | Sair ranking | OK (PR #53) | zera ciclos em andamento; histórico preservado |
| 25 | Duração | OK | 7/14/21/28; legado 30 |
| 26 | Um contrato | OK | unique active |
| 28 | Multa | OK | sem multa financeira |
| 30 | Humor incompleto | OK (PR #53) | ausência ≠ 0 |
| 32 | Diagnóstico médico | OK | explícito “não” |
| 33 | Preço | OK (PR #53) | R$ 139,90 ref.; cobrança não ativa |
| 37–39 | Cancel/restore | OK | vitalício preservado; restore ainda não ativo |
| 40–42 | Reembolso/CDC | OK | links loja + suporte; sem prazos inventados além dos 7 dias legais |
| 45 | Contato | OK | `utimesuporte@gmail.com` |
| demais | — | OK | alinhado ao produto atual |

Arquivo publicado: `src/lib/support-faq.ts` (45 itens). Mailto confirmado em `support-channel.ts`. Acesso: Perfil + rota pública `/suporte`. Links legais no cadastro.
