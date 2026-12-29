# Projeto de teste (staging) do XP: passo a passo para o owner

Hoje não existe projeto de teste do UTime: o repositório só conhece o Supabase de produção (`svsxqpejzqejcvlshost`) e um endereço antigo desativado. O preview da branch no Cloudflare também usa o banco de **produção**.

**Nunca cole senhas ou chaves no chat, em arquivos ou em pull requests.**

O arquivo de estrutura foi testado num Postgres local com partes do Supabase simuladas. Ele ainda não foi testado num projeto Supabase real.

## 1. Criar o projeto

1. Abra <https://supabase.com/dashboard> e clique em **New project**.
2. Nome: `utime-teste`. Região: a mesma do projeto atual. Guarde a senha do banco no seu gerenciador de senhas.
3. Antes de confirmar, confira na própria tela se o Supabase mostra algum custo para um segundo projeto.
4. Em **Project Settings**, anote o **Reference ID**. Ele precisa ser **diferente** de `svsxqpejzqejcvlshost`. Se for igual, pare: é a produção.

## 2. Criar a estrutura (sem dados de usuários)

Em todas as etapas, confira o nome `utime-teste` no topo da tela.

1. **Database → Extensions**: ligue `pg_cron`.
2. **SQL Editor → New query**: cole `xp-final-staging-1-estrutura.sql` inteiro e clique em **Run**. O resultado esperado é `ESTRUTURA PRONTA`. Se aparecer `PARE`, o projeto não está vazio.
3. Uma consulta por arquivo, nesta ordem, todos da pasta `supabase/`:
   1. `VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql`: nenhuma linha `FAIL`.
   2. `ANALYZE-PROD-evolucao-xp-READ-ONLY.sql`: só mostra totais (zeros num projeto novo).
   3. `APPLY-PROD-evolucao-xp.sql`: termina com `Success`.
   4. `VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql`: nenhuma linha `FAIL`.
   5. `ACTIVATE-PROD-evolucao-xp.sql`: troque `AAAA-MM-DD` pela data de hoje, tire os dois traços do começo da linha e rode.
   6. `PREPARE-PROD-evolucao-xp-cron-DRAFT.sql`: apague a linha `/*` e a linha `*/` e rode.

Se o editor avisar sobre comando destrutivo no `APPLY` ou no `ROLLBACK`, é por causa da troca de gatilhos e funções do próprio XP. Pode confirmar no projeto de teste.

Se a etapa 2 falhar, envie só a mensagem de erro. A alternativa é uma cópia **somente da estrutura** da produção, feita por você no seu computador com o Supabase CLI (`supabase db dump`, que por padrão não inclui dados). Confira que o arquivo não tem linhas `INSERT` nem `COPY` antes de usar.

## 3. Configurar o acesso

1. **Authentication → Providers → Email**: ligado. **Confirm email**: desligado, só no projeto de teste.
2. **Authentication → Attack Protection**: deixe o CAPTCHA desligado. Se quiser testá-lo, use as chaves públicas de teste do Cloudflare: site `1x00000000000000000000AA` e secreta `1x0000000000000000000000000000000AA`. Nunca as chaves reais.
3. **Storage**: confira se existe o bucket `avatars`, criado na etapa 2.
4. **Authentication → Users → Add user**: crie quatro pessoas fictícias, com e-mails `@example.com` e senhas novas.
5. **Table Editor → profiles**: em duas delas, troque `plan` para `premium`.

## 4. Entregar o acesso ao agente

Em **Cursor Dashboard → Cloud Agents → Secrets**, no repositório `utime`, crie:

| Nome | Onde achar no projeto `utime-teste` |
|---|---|
| `STAGING_SUPABASE_URL` | Project Settings → API → Project URL |
| `STAGING_SUPABASE_ANON_KEY` | Project Settings → API Keys → chave **publishable** |
| `STAGING_DATABASE_URL` | botão **Connect** → Session pooler |
| `STAGING_TEST_PASSWORD` | a senha das pessoas fictícias |

Não crie segredo com a chave `service_role` ou `sb_secret_`: os testes não precisam dela.

Depois abra uma nova conversa e escreva: "O projeto de teste do XP está pronto e autorizado. Confirme que não é a produção e rode os testes."

## 5. Preview ligado ao projeto de teste

No Cloudflare, em **Workers → utime → Settings → Builds → Variables**, as variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` definem o banco. Só mude se a tela permitir separar **Preview** de **Production**. Se não permitir, não mude nada: a troca atingiria o site oficial.
