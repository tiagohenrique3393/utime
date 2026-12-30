# Publicação oficial do XP: roteiro para o tablet

**Só começar depois da homologação aprovada e do SIM do owner.** Um arquivo por vez. Se o resultado não for o esperado, parar e enviar a tela ao agente.

Não reaplicar nem reverter a correção do perfil. Não mexer em `challenge_sign`.

## Como rodar cada arquivo

1. Abrir a pasta `supabase` da branch no GitHub: <https://github.com/tiagohenrique3393/utime/tree/cursor/evolucao-xp-7c64/supabase>.
2. Abrir o arquivo e tocar no botão **Copy raw file**.
3. No Supabase, conferir que o projeto é o **oficial**, abrir **SQL Editor → New query**, colar e tocar em **Run**.
4. Conferir a palavra do resultado.

Se o editor avisar sobre comando destrutivo ou sobre RLS, pode executar sem mudar o arquivo: os próprios arquivos ligam a proteção das tabelas.

## Ordem

Todos os nomes começam pela pasta `supabase/`. Tamanho em linhas e em caracteres.

| Nº | Arquivo | Tamanho | Resultado esperado |
|---|---|---|---|
| 1 | `VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql` | 173 / 10.080 | `PODE SEGUIR` |
| 2 | `ANALYZE-PROD-evolucao-xp-READ-ONLY.sql` (só leitura) | 114 / 6.974 | totais, sem erro |
| 3 | `BACKUP-PROD-copia-antes-do-xp.sql` | 53 / 2.620 | `COPIA PRONTA` |
| 4 | `APPLY-PROD-evolucao-xp-PARTE-1-de-7.sql` | 189 / 10.096 | `PARTE 1 DE 7 OK` |
| 5 | `...PARTE-2-de-7.sql` | 209 / 6.603 | `PARTE 2 DE 7 OK` |
| 6 | `...PARTE-3-de-7.sql` | 230 / 9.245 | `PARTE 3 DE 7 OK` |
| 7 | `...PARTE-4-de-7.sql` | 252 / 8.776 | `PARTE 4 DE 7 OK` |
| 8 | `...PARTE-5-de-7.sql` | 390 / 14.715 | `PARTE 5 DE 7 OK` |
| 9 | `...PARTE-6-de-7.sql` | 211 / 7.722 | `PARTE 6 DE 7 OK` |
| 10 | `...PARTE-7-de-7.sql` | 325 / 10.615 | `PARTE 7 DE 7 OK` |
| 11 | `VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql` | 76 / 4.493 | `PODE SEGUIR` |
| 12 | Merge do PR [#82](https://github.com/tiagohenrique3393/utime/pull/82), com SIM | | Cloudflare publica |
| 13 | Conferência do site (abaixo) | | tudo normal, sem XP |
| 14 | `ACTIVATE-PROD-evolucao-xp.sql` | 37 / 1.560 | `REGISTRADO` e a segunda-feira certa |
| 15 | `APPLY-PROD-evolucao-xp-CRON.sql` | 53 / 2.401 | `AGENDADO` |
| 16 | Na segunda-feira e na terça: `STATUS-PROD-evolucao-xp-CRON-READ-ONLY.sql` | 44 / 2.348 | `ATIVO`, 0 falhas |

O arquivo único de 1.556 linhas e 58.877 caracteres não deve ser colado no tablet. As partes têm o mesmo conteúdo e a maior é menor que um SQL já colado antes neste projeto (21,7 mil caracteres). Cada parte exige a anterior, desfaz tudo se falhar e pode ser repetida. Até a parte 7 nada fica visível no aplicativo.

Entre os passos o site atual continua funcionando: o aplicativo atual ignora o pacote, e o novo esconde o XP enquanto ele não existe ou não está ativo.

## Parar imediatamente se

- o passo 1 ou o 11 mostrar `PARE` ou `FALHA`;
- aparecer `EVOLUCAO XP BLOQUEADO`, `COPIA BLOQUEADA` ou `PAROU`: nada mudou, enviar a tela;
- o editor mostrar tempo esgotado: rodar o passo 1 (antes da parte 1) ou o 11 (depois da parte 7) e enviar a tela;
- o aplicativo oficial deixar de entrar, salvar hábito ou abrir o ranking.

## Data de ativação

O arquivo já traz 04/01/2027. Para 11/01/2027, mudar só a data entre aspas na linha marcada com `>>>`. Ele recusa datas passadas, o próprio dia e qualquer dia que não seja segunda-feira. Pode ser rodado de novo para remarcar **antes** da data chegar. Depois, não.

| | Segunda-feira | Meio da semana (exemplo: quarta) |
|---|---|---|
| XP diário | conta desde segunda, creditado depois da meia-noite | conta desde quarta |
| Sequência | começa do zero na segunda | começa do zero na quarta; dias anteriores não contam |
| Ranking semanal | a primeira semana inteira vale bônus | a semana já começada não vale; só a seguinte |
| Contratos | os concluídos a partir da data dão XP e selo inteiros, mesmo iniciados antes | igual |

Nada anterior à data é creditado. Por isso a segunda-feira é a melhor escolha.

## Conferência do site (não grava nada)

1. Abrir <https://utime.app.br> numa aba nova. O aplicativo não tem service worker, e o servidor manda revalidar a cada abertura (`max-age=0, must-revalidate`): basta recarregar uma vez.
2. Abrir e só olhar: Hoje, Progresso, 3 Pilares, Constância, Círculo, Desafios, Perfil.
3. Abrir <https://utime.app.br/pilar/corpo> direto. Hoje esse endereço dá erro 404; depois da publicação abre.
4. Antes da ativação, nenhuma área de XP aparece.
5. No Supabase, rodar os passos 11 e 16, que são só leitura.

## Se algo der errado

| Situação | O que fazer | O que acontece com os dados |
|---|---|---|
| Uma parte falhou | nada; corrigir e repetir a mesma parte | nada mudou |
| Quer adiar, data ainda não chegou | rodar `ACTIVATE` com outra segunda-feira | nada mudou |
| Agendamento com erro | `PAUSE-PROD-evolucao-xp-CRON.sql` (13 linhas) | nada se perde; cada pessoa ainda recebe ao abrir |
| XP errado ou lento | `ROLLBACK-PROD-evolucao-xp.sql` (37 linhas) | XP some da tela; saldo, selos e extrato ficam guardados |
| Site com defeito e banco bom | Cloudflare → Workers → `utime` → Deployments → versão anterior → **Rollback** | nada muda no banco |
| Sumiram dados que não são de XP | parar tudo e chamar o agente; `RESTORE-PROD-copia-antes-do-xp.sql` só com confirmação | devolve só o que sumiu |

Para voltar depois do ROLLBACK: partes 1 a 7 e o passo 15. O saldo volta igual e os dias parados são processados.

## Cópia de segurança

O XP só cria objetos novos; ele não regrava hábitos, contratos nem ranking. A cópia protege contra engano humano.

Ver o plano atual em **Database → Backups**. Pela [documentação oficial](https://supabase.com/docs/guides/platform/backups):

| Plano | Cópia do Supabase |
|---|---|
| Free | nenhuma acessível |
| Pro | diária, últimos 7 dias |
| Team | diária, últimos 14 dias |
| Enterprise | diária, até 30 dias |
| PITR | complemento pago |

Nenhuma delas inclui os arquivos do Storage (fotos).

| | A. Cópia interna (recomendada) | B. Cópia externa pelo agente |
|---|---|---|
| Como | passo 3, no tablet | `BACKUP-PROD-acesso-temporario-de-leitura.sql` e a senha nos Secrets |
| Custo | nenhum | nenhum |
| Tabelas do aplicativo | sim | sim |
| Contas de login | não | sim |
| Fotos | não | não, só a lista |
| Perda do projeto inteiro | não cobre | cobre |
| Risco | ocupa espaço no banco; dados pessoais num esquema fechado | por 24 horas quem tiver a senha lê todos os dados, inclusive e-mails |

A opção B usa um papel que não grava, não apaga e expira em 24 horas. Nunca colocar nos Secrets a senha principal do banco de produção. O arquivo gerado contém dados pessoais e precisa ser cifrado antes de sair do ambiente.

Depois de 7 dias estáveis, apagar a cópia A com `DROP-PROD-copia-antes-do-xp.sql` (`COPIA APAGADA`). Ela guarda dados até de quem excluir a conta nesse período.

## O que o pacote usa da produção

Tabelas lidas: `auth.users`, `habit_day_logs`, `user_habits`, `habit_routines`, `profiles`, `challenge_contracts`, `circle_results`, `circle_closures`, `circle_events`, `circle_memberships`.
Funções chamadas: `auth.uid`, `challenge_sao_paulo_date`, `circle_today`, `circle_period_start`, `circle_day_points`, `challenge_is_premium`, `utime_require_premium`, `settle_challenge_contracts`, `circle_close_elapsed` (referência de cálculo), `utime_reject_closed_day` (gatilho dos dias encerrados), `delete_own_account`.

O passo 1 confere colunas, tipos, chaves, permissões, assinaturas e o texto das funções. Comentários e espaços são ignorados. Outra diferença aparece como FALHA, porque a consulta não sabe dizer se ela muda o comportamento. O código da primeira linha deve ser igual ao do projeto de teste: `2d10a6323fd2` na base do repositório.

## Problemas que já existiam

| Problema | Situação |
|---|---|
| Hoje mostrava 0% sem conexão | corrigido: mantém a última leitura do dia ou mostra "—" com aviso |
| Erro 418 do React e 404 ao recarregar `/pilar/...` | corrigido: cada pilar tem a própria página |
| Voltar a ter conexão | hábitos do dia e XP recarregam sozinhos quando a leitura tinha falhado |
| Marcar hábito sem conexão | não corrigido: não existe fila; a marcação volta e aparece um aviso |
| Abrir sem conexão demora cerca de 8 segundos | não corrigido: espera do login |
| Apagar uma pessoa pelo painel do Supabase falha com `closed day` | não corrigido: usar a exclusão dentro do aplicativo |
