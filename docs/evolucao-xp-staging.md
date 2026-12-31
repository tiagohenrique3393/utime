# Projeto de teste (staging) do XP

O projeto de teste nunca é o oficial. Referência da produção: `svsxqpejzqejcvlshost`.

**Nunca cole senhas ou chaves no chat, em arquivos ou em pull requests.**

## O que só o owner pode fazer, uma ação por vez

1. Abrir <https://supabase.com/dashboard> e tocar em **New project**. Nome `utime-teste`, mesma região do oficial, senha nova do banco. Antes de confirmar, conferir na tela se aparece algum custo. Se aparecer, parar.
2. Esperar o projeto ficar pronto. Em **Project Settings → General**, conferir que o **Reference ID** é diferente de `svsxqpejzqejcvlshost`.
3. Em **Cursor Dashboard → Cloud Agents → Secrets**, no repositório `utime`, criar quatro segredos:

| Nome | Onde achar, sempre no projeto `utime-teste` |
|---|---|
| `STAGING_DATABASE_URL` | botão **Connect** → **Session pooler** (porta 5432), trocando `[YOUR-PASSWORD]` pela senha do banco |
| `STAGING_SUPABASE_URL` | Project Settings → API → Project URL |
| `STAGING_SUPABASE_ANON_KEY` | Project Settings → API Keys → **publishable** |
| `STAGING_TEST_PASSWORD` | uma senha inventada, com 8 letras ou mais, para as pessoas fictícias |

4. Abrir uma **nova** conversa (segredos só entram em ambientes novos) e escrever: "O projeto de teste do XP está pronto. Rode a homologação."

Não criar segredo com `service_role` ou `sb_secret_`: o instalador recusa.

## O que o owner não precisa fazer

| Configuração | Por quê |
|---|---|
| Ligar o `pg_cron` | o instalador liga por SQL |
| Desligar a confirmação de e-mail | as pessoas fictícias já nascem confirmadas |
| Criar usuários | criados por SQL em `auth.users` e `auth.identities`; o login é o real, pela API do Auth. O cadastro pela API não serve: o Supabase recusa endereços de exemplo (`email_address_invalid`) |
| Criar o bucket `avatars` | faz parte da estrutura |
| Mexer em CAPTCHA | nasce desligado; o oficial não é tocado |

## Comandos do agente

```bash
sudo apt-get install -y postgresql-client          # só se faltar o psql
node scripts/evolucao-xp/staging.mjs conferir      # não grava nada
node scripts/evolucao-xp/staging.mjs rodar         # instala e testa tudo; se parar, o mesmo comando continua
node scripts/evolucao-xp/staging.mjs atualizar     # repete as funções de Premium da produção e o pacote; não mexe em pessoas
node scripts/evolucao-xp/staging.mjs situacao
node scripts/evolucao-xp/staging.mjs rodar --refazer=regras,cron
```

O instalador recusa e não grava nada se a referência da produção aparecer em qualquer variável, se o banco, a API e a chave forem de projetos diferentes, se a chave for secreta, ou se o banco tiver conteúdo sem a nossa marca (`utime_teste.marca`). Senhas, chaves e tokens são trocados por `[oculto]` na tela e no relatório.

Etapas: estrutura, antes-do-xp, conferencia, pacote (as 7 partes e o arquivo único), ativacao, agendamento, regras, uso-real, seguranca, planos, cron, reversao, conta, demonstracao. A etapa `cron` muda o agendamento para cada minuto, espera execuções reais do `pg_cron` e volta ao horário oficial.

**Ensaiado** do zero com o Supabase oficial rodando em Docker neste ambiente (Postgres 17, Auth, REST, Storage e `pg_cron` reais).

**Homologado em 30/12/2026** no projeto hospedado `UTime Homologacao XP` (`aupoyizpmgfpsqpbztzs`, Free, Postgres 17.12): 169 provas do roteiro, incluindo reversão e reinstalação. No mesmo dia, em contas fictícias novas:

| Conferência | Resultado |
|---|---|
| Fechamento semanal pelo próprio `circle-close-brasilia` e crédito pelo próprio `experience-close-all`, com horário temporário já restaurado | uma semana, um crédito |
| 14 sessões de banco e 10 chamadas da API ao mesmo tempo, em dois aparelhos | total exato, um selo, nenhum deadlock |
| Acesso direto às tabelas de XP e funções internas, com e sem login | tudo recusado |
| Plano gratuito → Premium → gratuito → Premium | saldo, nível e selo mantidos |
| Telas Man Time e Woman Time em tablet e celular, com comemorações, assinatura e foto | aprovadas |

A virada de 31/12 para 01/01 e a segunda-feira 04/01/2027 foram executadas pelo `pg_cron` num Postgres local com relógio controlado. No projeto hospedado, a primeira segunda-feira real ainda não aconteceu.

As contas `demo1` a `demo7` criadas em 30/12/2026 têm um crédito artificial de "90 dias" com valor fora da tabela (5.700 XP na `demo1`). O roteiro foi corrigido, mas as contas só mudam se a etapa `demonstracao` for refeita, o que apaga e recria essas pessoas.

Ensaio local: os mesmos comandos com `--local`, que só aceita 127.0.0.1.

## Preview para abrir no tablet

| Opção | A favor | Contra |
|---|---|---|
| **Branch só de teste (recomendada)** | link abre no tablet; nenhuma configuração do Cloudflare muda; o endereço oficial não é afetado | o link é público para quem o tiver, mas só há dados fictícios e é preciso login |
| Variáveis de Preview no Cloudflare | não precisa de branch | mudar a tela errada atinge o site oficial; todas as branches passariam a usar o teste |
| Exportar e hospedar em outro lugar | separado de tudo | nova conta e novo serviço |

Depois do staging aprovado, o agente cria uma branch só de teste (em 30/12/2026, `cursor/xp-preview-teste-7c64`) a partir da branch do PR, com:

1. `scripts/evolucao-xp/staging-publico.json` com `{"url": "...", "chave": "sb_publishable_..."}`. Os dois valores são públicos por natureza.
2. Em `wrangler.toml`, `command = "node scripts/evolucao-xp/build-web-teste.mjs"`.

Essa branch nunca vira PR e é apagada no fim. Travas:

- a montagem falha na branch `main`, com o endereço da produção ou com chave secreta;
- com a marca de teste, o aplicativo falha na montagem se o banco for o oficial, inclusive quando falta o endereço;
- a etiqueta "VERSÃO DE TESTE · DADOS FICTÍCIOS" aparece em todas as telas. Com o banco oficial ela não pode aparecer.

Antes de entregar o link, o agente confere o cabeçalho `X-UTime-Ambiente: teste` e que todas as chamadas vão para o projeto de teste.
