# Publicação oficial do XP: roteiro para o tablet

**Só começar depois da homologação aprovada e do SIM do owner.** Um arquivo por vez. Se o resultado não for o esperado, parar e enviar a tela ao agente.

**Integrar à `main` é publicar.** O Cloudflare monta e publica a produção a cada mudança na `main`. Por isso o banco vem primeiro e o merge só acontece no passo 12.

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
| 1 | `VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql` | 206 / 11.885 | `PODE SEGUIR`, `37 de 37` e `e4445fb786e6` |
| 2 | `ANALYZE-PROD-evolucao-xp-READ-ONLY.sql` (só leitura) | 114 / 6.974 | totais, sem erro |
| 3 | `BACKUP-PROD-copia-antes-do-xp.sql` | 53 / 2.620 | `COPIA PRONTA` |
| 3B | Cópia externa cifrada (opção B, abaixo) | | `ENSAIO APROVADO`, depois `ENCERRADO` e `CÓDIGO MORTO` |
| 4 | `APPLY-PROD-evolucao-xp-PARTE-1-de-7.sql` | 206 / 11.296 | `PARTE 1 DE 7 OK` |
| 5 | `...PARTE-2-de-7.sql` | 209 / 6.603 | `PARTE 2 DE 7 OK` |
| 6 | `...PARTE-3-de-7.sql` | 230 / 9.245 | `PARTE 3 DE 7 OK` |
| 7 | `...PARTE-4-de-7.sql` | 252 / 8.776 | `PARTE 4 DE 7 OK` |
| 8 | `...PARTE-5-de-7.sql` | 390 / 14.715 | `PARTE 5 DE 7 OK` |
| 9 | `...PARTE-6-de-7.sql` | 211 / 7.722 | `PARTE 6 DE 7 OK` |
| 10 | `...PARTE-7-de-7.sql` | 328 / 10.861 | `PARTE 7 DE 7 OK` |
| 11 | `VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql` | 86 / 5.065 | `PODE SEGUIR` |
| 12 | Merge do PR [#82](https://github.com/tiagohenrique3393/utime/pull/82), com SIM | | Cloudflare publica |
| 13 | Conferência do site (abaixo) | | tudo normal, sem XP |
| 14 | `ACTIVATE-PROD-evolucao-xp.sql`, sem mudar nada | 49 / 2.245 | `ATIVO` e a data de hoje |
| 15 | `APPLY-PROD-evolucao-xp-CRON.sql` | 53 / 2.401 | `AGENDADO` |
| 16 | Logo depois do 15, e de novo após a primeira meia-noite (a partir de 00:20): `STATUS-PROD-evolucao-xp-CRON-READ-ONLY.sql` | 44 / 2.348 | `ATIVO desde` a data certa, três agendamentos ligados, 0 falhas; depois da meia-noite, também 0 dias pendentes |

O arquivo único de 1.578 linhas e 60.487 caracteres não deve ser colado no tablet. As partes têm o mesmo conteúdo e a maior é menor que um SQL já colado antes neste projeto (21,7 mil caracteres). Cada parte exige a anterior, desfaz tudo se falhar e pode ser repetida. Até a parte 7 nada fica visível no aplicativo.

Entre os passos o site atual continua funcionando: o aplicativo atual ignora o pacote, e o novo esconde o XP enquanto ele não existe ou não está ativo.

## Parar imediatamente se

- o passo 1 ou o 11 mostrar `PARE` ou `FALHA`;
- aparecer `EVOLUCAO XP BLOQUEADO`, `COPIA BLOQUEADA` ou `PAROU`: nada mudou, enviar a tela;
- o editor mostrar tempo esgotado: rodar o passo 1 (antes da parte 1) ou o 11 (depois da parte 7) e enviar a tela;
- o aplicativo oficial deixar de entrar, salvar hábito ou abrir o ranking.

## Data de ativação

O passo 14 liga o XP no dia em que é executado, em qualquer dia da semana. A data vem do relógio do banco, em Brasília: colado depois da meia-noite, vale o dia novo. Rodar de novo só avisa que já está `ATIVO`. Rodar o 15 logo em seguida.

Para agendar, trocar `null` por uma data na linha marcada com `>>>`, por exemplo `date '2027-01-04'`. O resultado é `AGENDADO`, e dá para remarcar até a data chegar.

**O dia da ativação conta inteiro**, inclusive hábitos marcados antes do passo 14, porque o UTime apura o dia como um todo e só credita depois da meia-noite. Dias anteriores não contam. Para que nada marcado antes da ativação conte, agendar para o dia seguinte.

| Até 10/01, com tudo cumprido | Ligar em 30/12 | Ligar em 31/12 | Ligar em 04/01 |
|---|---|---|---|
| Dias com XP | 12 | 11 | 7 |
| Contratos que rendem XP e selo | terminam em 30/12 ou depois | 31/12 ou depois | 04/01 ou depois |
| Primeira semana do ranking com bônus | 04/01 a 10/01 | a mesma | a mesma |
| Semana de 28/12 a 03/01 | sem bônus | sem bônus | sem bônus |

Na virada, o ranking fecha às 00:00 (repetição às 00:05), os contratos às 00:05 e o XP entra às 00:15 de Brasília. Quem abrir o aplicativo antes recebe o próprio XP na hora, a partir de 00:01.

| | Segunda-feira | Meio da semana (exemplo: quarta) |
|---|---|---|
| XP diário | conta desde segunda, creditado depois da meia-noite | conta desde quarta |
| Sequência | começa do zero na segunda | começa do zero na quarta; dias anteriores não contam |
| Ranking semanal | a primeira semana inteira vale bônus | a semana já começada não vale; só a seguinte |
| Contratos | os concluídos a partir da data dão XP e selo inteiros, mesmo iniciados antes | igual |

Nada anterior à data é creditado.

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
| Quer adiar, data ainda não chegou | rodar `ACTIVATE` com outra data | nada mudou |
| Agendamento com erro | `PAUSE-PROD-evolucao-xp-CRON.sql` (13 linhas) | nada se perde; cada pessoa ainda recebe ao abrir |
| XP errado ou lento | `ROLLBACK-PROD-evolucao-xp.sql` (39 linhas) | XP some da tela; saldo, selos e extrato ficam guardados |
| Site com defeito e banco bom | Cloudflare → Workers → `utime` → Deployments → versão anterior → **Rollback** | nada muda no banco |
| Sumiram dados que não são de XP | parar tudo e chamar o agente; `RESTORE-PROD-copia-antes-do-xp.sql` só com confirmação | devolve só o que sumiu |

Para voltar depois do ROLLBACK: partes 1 a 7 e o passo 15. O saldo volta igual e os dias parados são processados.

## Cópia de segurança

O XP só cria objetos novos e retira do cliente quatro permissões sem uso em `profiles` (abaixo); ele não regrava hábitos, contratos nem ranking. A cópia protege contra engano humano.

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
| Como | passo 3, no tablet | `BACKUP-PROD-acesso-temporario-de-leitura.sql` e dois segredos no Cursor |
| Custo | nenhum | nenhum |
| Tabelas do aplicativo | sim | sim |
| Contas de login | não | sim |
| Fotos | não | sim, as do bucket público `avatars` |
| Perda do projeto inteiro | não cobre | cobre |
| Risco | ocupa espaço no banco; dados pessoais num esquema fechado | até o encerramento, quem tiver o código lê os dados do aplicativo, e-mails e senhas cifradas |

A opção B **não cria usuário, papel nem senha no banco**. Ela cria uma única função, `utime_copia_externa`, que só responde a quem tiver um código sorteado, por 24 horas. O motivo: no Supabase, um usuário do banco com login pode desligar a própria trava de leitura, criar objetos grandes e trocar a própria senha. Esses direitos vêm do Postgres para todos e não podem ser negados só a um.

### O que o código permite

| Quem tem o código pode | Não pode |
|---|---|
| receber a cópia inteira, quantas vezes quiser, até o encerramento | gravar, apagar, criar, agendar ou mudar permissões: a função é fixa e a API a executa em transação só de leitura |
| | escolher tabela, coluna ou comando |
| | ler sessões, códigos de recuperação, Vault, comandos dos agendamentos ou a cópia interna |

Limites que restam: o banco não conta quantas vezes o código foi usado; os registros internos do Supabase não foram inspecionados. Se uma cópia levasse mais de 10 segundos, o código poderia aparecer no log do banco, que só o dono do projeto lê (no teste levou menos de 1 segundo). Depois do encerramento o código não serve para nada.

### Opção B, passo a passo

Se o código se perdeu, ou não se sabe se o acesso antigo ainda existe, use o caminho de um arquivo só, abaixo. Os arquivos separados continuam valendo.

1. Owner: rodar `BACKUP-PROD-acesso-temporario-de-leitura.sql` (223 linhas, 25.118 caracteres) no projeto oficial. Resultado: `ACESSO CRIADO` e mais dez linhas. É um pouco maior que o maior SQL já colado (21,7 mil); se a colagem vier cortada, dá erro e nada muda. Se o editor avisar sobre RLS, tocar em **Run without RLS**. **Run and enable RLS** acrescenta um comando depois do COMMIT e falha, porque a tabela temporária já foi apagada; se o resultado já mostrou o código, ele vale.

### Código perdido: um arquivo só

`RENOVAR-PROD-acesso-temporario-de-leitura.sql` (313 linhas, 28.948 caracteres). Rode uma vez. Rodar de novo troca o código.

Ele encerra o que existir (a função nova e, se existirem, o papel e o esquema da versão antiga), confere as mesmas perguntas do VERIFY e só cria o código novo se a conferência der zero. O código novo nasce na mesma transação da conferência: se a colagem vier cortada antes do COMMIT, a função não fica criada. Se a versão antiga ainda tiver uma conexão, o arquivo para antes de criar o código e responde `PAROU: LEITURA CORTADA...`. Nesse caso, rodar `DROP-PROD-acesso-temporario-de-leitura.sql` de novo em alguns minutos e só depois este arquivo.

Resultado esperado, igual ao do arquivo de criação: `ACESSO CRIADO` e mais dez linhas. A última linha é o código. As outras podem ser enviadas ao agente. Se o editor avisar sobre RLS, **Run without RLS**.

Este arquivo é maior que o maior SQL já colado neste projeto (21,7 mil). Se a colagem vier cortada, nada de código novo fica aberto; colar de novo o arquivo inteiro.
2. Owner: criar dois segredos em <https://grok.com/dashboard/cloud-agents/secrets>, tipo **Runtime Secret**, para o repositório `utime`:

| Nome | Valor |
|---|---|
| `UTIME_COPIA_SENHA_LEITURA` | o código da última linha do passo 1, com 64 letras e números |
| `UTIME_COPIA_CIFRA` | uma frase inventada, 16 letras ou mais, guardada também fora do Cursor: sem ela a cópia não abre |

   O código vai direto do Supabase para os segredos, **nunca para o chat**. As outras dez linhas podem ser enviadas ao agente. Não existe mais um terceiro segredo (`UTIME_COPIA_ENDERECO`), e a senha principal do banco nunca deve ser cadastrada.
3. Owner: abrir uma **conversa nova**. Os segredos só entram quando um agente começa ([documentação](https://docs.grok.com/build/agents-window/cloud-agent/builds.md)).
4. Agente, só depois do SIM:

```bash
node scripts/evolucao-xp/copia-externa.mjs copiar --ref=svsxqpejzqejcvlshost --producao-autorizada --saida=/opt/cursor/artifacts
node scripts/evolucao-xp/copia-externa.mjs ensaiar --arquivo=/opt/cursor/artifacts/<arquivo>.tar.gz.enc
```

5. Owner: baixar o `.tar.gz.enc` e o `.conferencia.txt` para um lugar próprio. O ambiente do agente é temporário.
6. Owner: rodar `DROP-PROD-acesso-temporario-de-leitura.sql` (`ACESSO ENCERRADO`).
7. Owner: rodar `VERIFY-PROD-acesso-temporario-encerrado-READ-ONLY.sql`. A primeira linha deve dizer `ENCERRADO`.
8. Agente: `copia-externa.mjs provar-fim --ref=svsxqpejzqejcvlshost --producao-autorizada` (`CÓDIGO MORTO`). É um pedido comum à API: não passa pelo pooler e não causa bloqueio.
9. Owner: apagar os dois segredos.

**Desistir em qualquer ponto:** passos 6, 7 e 9. O passo 6 apaga só a função e, se existirem, o papel e o esquema da versão antiga deste arquivo. Pode ser repetido. Se responder `LEITURA CORTADA` (só na versão antiga), esperar 5 minutos e rodar de novo.

### O que a cópia leva

| Parte | Vai | Observação |
|---|---|---|
| Tabelas do aplicativo | todas as de `public`, pelo catálogo | as que o repositório não conhece aparecem pelo nome no passo 1 |
| Estrutura | tabelas, chaves, índices, funções, gatilhos, políticas, permissões, contadores | se existir algo que a cópia não sabe recriar, o passo 1 para e diz o nome |
| Contas | e-mail, identidades e senha cifrada | a senha cifrada é o que permite entrar com a mesma senha |
| Fotos | arquivos dos espaços públicos e a lista de todos | registro sem arquivo é avisado; arquivo de espaço privado não vai e é avisado |
| Agendamentos | nome, horário e situação | nunca o comando, que pode ter chave dentro |

### O que não volta e o que fazer

| Fica de fora | Como tratar |
|---|---|
| Sessões abertas | cada pessoa entra de novo |
| Links de confirmação e de nova senha já enviados | pedir outro |
| Verificação em duas etapas | o aplicativo não usa; o passo 1 mostra a quantidade. Se não for 0, avisar o agente |
| Configuração do Auth: SMTP, modelos de e-mail, Turnstile, Google, endereços permitidos | **antes de publicar**, o owner guarda telas de Authentication, sem as chaves. As chaves ficam com cada serviço |
| Chaves da API e do JWT | um projeto novo tem outras; trocar no Cloudflare e no código |
| Segredos e Edge Functions | o código de `send-welcome-email` está no repositório; os segredos são cadastrados de novo |
| Vault e gatilhos com chave (webhooks) | o passo 1 mostra os nomes; recriar à mão |
| Comandos dos agendamentos | recriar pelos arquivos do repositório; um desconhecido aparece pelo nome no passo 1 |
| Configuração do Cloudflare | não é tocada por esta cópia |

Não ensaiado: recriar um projeto Supabase **hospedado** inteiro a partir do arquivo.

### Como é conferida

- As tabelas saem do mesmo instante. O programa refaz a contagem e o resumo de cada uma e compara com os do banco.
- Cada foto é comparada com o tamanho e, quando o Storage informa, com o MD5 registrado.
- O arquivo é cifrado (AES-256) e autenticado (HMAC-SHA-256 com outra chave da mesma frase). Trocar um byte é percebido, mesmo por quem refizer o SHA-256. O conteúdo aberto só existe na memória do agente.
- `ensaiar` monta um Supabase descartável, sem internet, restaura como `postgres` e só responde `ENSAIO APROVADO` se dados e estrutura ficarem iguais, cada conta ativa com e-mail abrir sessão e vir só o que é dela, e cada foto reabrir igual pelo Storage. Não precisa da senha de ninguém e não envia e-mail.

Provado no projeto de teste, com pessoas fictícias, por `copia-externa-rest.mjs` (46 provas): 43 tabelas e 3.283 linhas iguais, 11 de 11 contas, uma senha original aceita e a errada recusada, 2 fotos iguais, um registro sem arquivo avisado, nenhuma mudança em dados, funções, papéis, permissões e agendamentos depois do encerramento. `copia-externa.test.ts` repete a ida e volta num banco local com casos difíceis.

### Abrir a cópia sem o Cursor

Precisa de um computador com `openssl` 3 e `tar`. No tablet dá para guardar o arquivo, não para abrir. O `openssl` pede a frase e não a mostra.

```bash
# 1. Autenticidade: o resultado deve ser igual ao hmac-sha256 do .conferencia.txt
openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -S <sal-do-hmac> -P
openssl dgst -sha256 -mac HMAC -macopt hexkey:<key mostrada acima> <arquivo>.tar.gz.enc
# 2. Abrir
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in <arquivo>.tar.gz.enc -out copia.tar.gz
mkdir copia && tar -xzf copia.tar.gz -C copia
```

`restaurar.sql` refaz tudo num projeto novo e vazio, com `psql --single-transaction -f restaurar.sql`; as fotos ficam em `fotos/` e são enviadas depois. O conteúdo aberto tem dados pessoais: apagar depois de usar.

Depois de 7 dias estáveis, apagar a cópia A com `DROP-PROD-copia-antes-do-xp.sql` (`COPIA APAGADA`). Ela guarda dados até de quem excluir a conta nesse período.

## O que o pacote usa da produção

Tabelas lidas: `auth.users`, `habit_day_logs`, `user_habits`, `habit_routines`, `profiles`, `challenge_contracts`, `circle_results`, `circle_closures`, `circle_events`, `circle_memberships`.
Funções chamadas: `auth.uid`, `challenge_sao_paulo_date`, `circle_today`, `circle_period_start`, `circle_day_points`, `challenge_is_premium`, `utime_require_premium`, `settle_challenge_contracts`, `circle_close_elapsed` (referência de cálculo), `utime_reject_closed_day` (gatilho dos dias encerrados), `delete_own_account`.

O passo 1 confere colunas, tipos, chaves, permissões, assinaturas e o texto das funções. Comentários e espaços são ignorados. Outra diferença aparece como FALHA, porque a consulta não sabe dizer se ela muda o comportamento. O código da primeira linha deve ser `e4445fb786e6`, o da base do repositório com as versões da produção. No projeto de teste é outro (`946db34edea3`), porque a lista de vitalícios de lá tem só um endereço fictício.

## Funções de Premium do banco oficial

O diagnóstico de 30/12/2026 mostrou que a produção usa versões mais novas que as do repositório. Foram analisadas, testadas e aceitas: a conferência reconhece só elas, na cadeia inteira que decide o plano.

| Função | Código | O que faz |
|---|---|---|
| `challenge_is_premium` | `f8c2fce1924b` | responde pela pessoa perguntada, com ou sem sessão |
| `utime_require_premium` | `b6b9a7acd6f0` | recusa quem não tem sessão ou não é Premium |
| `utime_ensure_lifetime_plan` | `76b37bf2135b` | vitalício é Premium; os outros seguem `profiles.plan`; não grava |
| `utime_user_is_lifetime`, `utime_user_has_lifetime_email`, `utime_user_has_lifetime` | `44835c1ef45b`, `47cd774a98a6`, `0760d97867ee` | procuram a pessoa na lista de vitalícios |
| `utime_lifetime_user_ids`, `utime_lifetime_emails` | `405de73475ce`, `dba08f224a01` | a lista; o segundo código fecha com os endereços que o repositório já tinha |
| `utime_my_plan` | `8ae6b0268bef` | o plano que o aplicativo mostra |
| `protect_profile_plan` | `af0b43881caa` | impede a pessoa de mudar o próprio plano; o gatilho também é conferido |

A cópia fica em `supabase/premium-funcoes-producao.sql`, **que não deve ser colada na produção**: serve à base de teste e não contém endereços.

**Corrigido no pacote: vitalício com perfil gratuito.** Na produção, uma conta vitalícia pode ter `profiles.plan = 'free'`. Ela recebia o XP, o nível e o bônus, mas extrato, selos e bônus da semana eram recusados e o período vinha incompleto, porque liam `profiles.plan` direto. Agora tudo usa `challenge_is_premium`. Para gratuito e Premium comum nada muda.

**Corrigido no pacote: permissões sem uso em `profiles`.** O papel `authenticated` tinha `TRUNCATE`, que ignora RLS. Não há caminho conhecido pelo aplicativo: a API não oferece esse comando e nenhuma função ao alcance do cliente o executa. A parte 7 retira `TRUNCATE`, `REFERENCES`, `TRIGGER` e `MAINTAIN`. A linha A12 do VERIFY-AFTER confere. O ROLLBACK não devolve. No repositório, outras 21 tabelas têm o mesmo excesso; na produção elas não foram consultadas.

### Se aparecer outra versão

O VERIFY-BEFORE acusa e o APPLY para. Não trocar o código antes de provar o texto real.

1. O owner cola `DIAGNOSE-PROD-funcoes-premium-READ-ONLY.sql` e envia o resultado inteiro (CSV, JSON ou Markdown). Salvar fora do repositório.
2. Montar as definições. Linha faltando ou texto que não bate com o código é recusado. A lista de vitalícios vem mascarada e só passa se o código fechar com os endereços do repositório:

```bash
node scripts/evolucao-xp/premium-defs.mjs montar /tmp/resultado.csv /tmp/definicoes.sql
```

3. Ler o texto. Se o plano vier de outra tabela, completar as chaves dela e as linhas `-- @plano` (exemplo no começo de `premium-defs.mjs`).
4. Provar, num Postgres local com a base carregada:

```bash
XP_PREMIUM_DEFS=/tmp/definicoes.sql XP_PREMIUM_RESULTADO=/tmp/resultado.csv npx tsx --test scripts/evolucao-xp/premium-gate.test.ts
```

5. Só com tudo certo e a análise aprovada: `premium-defs.mjs aceitar /tmp/definicoes.sql /tmp/resultado.csv`, conferir a lista e repetir com `--gravar`. O código novo **substitui** o anterior em VERIFY-BEFORE, APPLY, PARTE 1 e DIAGNOSE.
6. Carregar a base de novo, rodar `run-sql-tests.sh`, `staging.mjs atualizar` e `premium-gate-rest.mjs`. O código da primeira linha do VERIFY-BEFORE muda: trocar nesta página.

O XP exige que a função responda pela pessoa perguntada, sem sessão (`auth.uid()` vazio), porque o fechamento roda pelo agendamento. Um "não" errado perde o bônus daquela semana de vez e o STATUS continua mostrando 0 falhas. Um erro aparece no STATUS e o crédito entra depois da correção. Também exige que ela não grave: a API abre transação só de leitura para extrato, selos, período e bônus.

`premium-gate-variantes.test.ts` prova que o contrato acusa 20 implementações ruins (cerca de 7 minutos).

## Problemas que já existiam

| Problema | Situação |
|---|---|
| Hoje mostrava 0% sem conexão | corrigido: mantém a última leitura do dia ou mostra "—" com aviso |
| Erro 418 do React e 404 ao recarregar `/pilar/...` | corrigido: cada pilar tem a própria página |
| Voltar a ter conexão | hábitos do dia e XP recarregam sozinhos quando a leitura tinha falhado |
| Marcar hábito sem conexão | não corrigido: não existe fila; a marcação volta e aparece um aviso |
| Abrir sem conexão demora cerca de 8 segundos | não corrigido: espera do login |
| Buscar, convidar, aceitar e remover amigos e `utime_ranking` não conferem o Premium no banco | não corrigido: a tela bloqueia; `utime_ranking` mostra primeiro nome e pontos de todos a qualquer pessoa conectada |
| `circle_state` e outras sete funções do Círculo não chamam a trava de Premium na produção | não corrigido: existia antes do XP e o texto delas não foi consultado; `circle_board`, `circle_trajectory` e `circle_rank_as_of` chamam |
| Rascunho de contrato lê `profiles.plan` direto | não corrigido: um vitalício com perfil gratuito pode não conseguir salvar rascunho; assinar funciona |
| Apagar uma pessoa pelo painel do Supabase falha com `closed day` | não corrigido: usar a exclusão dentro do aplicativo |
