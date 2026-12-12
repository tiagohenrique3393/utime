# Pacote owner — e-mail INFORMÁTIVO de boas-vindas (SIM gated)

**NÃO aplicar sem `SIM` explícito.** Agente não altera prod Auth/Resend/SQL sozinho.  
Este e-mail é **aviso** — **não** ativa conta, **não** carrega tokens, **não** bloqueia acesso se falhar.

## Conteúdo

| Campo | Valor |
|---|---|
| Assunto | `Sua conta no UTime foi criada com sucesso!` |
| CTA | **ACESSAR** → `https://utime.app.br/` (sem query auth) |
| Formatos | HTML escuro/dourado + plain text |
| Destinatário | `auth.getUser().email` (JWT) — nunca do body do cliente |
| Frequência | 1× por conta (`welcome_emails.user_id` PK) |

Código: `supabase/functions/send-welcome-email/index.ts` · `src/lib/welcome-email-content.ts`.

## Pré-requisitos (ordem)

1. Confirm Email **OFF** (`docs/auth-confirm-email-procedure.md`) — senão não há sessão para invocar a function.  
2. Domínio/remetente verificados no **Resend** (DNS abaixo).  
3. Secrets na Edge Function.  
4. `SIM` para SQL + deploy.

## DNS / Resend (checklist)

1. Conta Resend → Domains → Add domain (ex. `utime.app.br` ou subdomínio `mail.`).  
2. Publicar registros DNS que o Resend indicar (SPF / DKIM; DMARC recomendado).  
3. Aguardar status **Verified**.  
4. Definir remetente: ex. `UTime <onboarding@utime.app.br>` (domínio verificado).  
5. **Não** colocar `RESEND_API_KEY` no app / `EXPO_PUBLIC_*`.

> Se o Auth SMTP já usa Resend, o welcome ainda é **canal separado** (Edge Function), não o mailer de recovery.

## Secrets (Supabase → Edge Functions → Secrets)

| Secret | Uso |
|---|---|
| `RESEND_API_KEY` | API Resend |
| `WELCOME_EMAIL_FROM` | Remetente verificado |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Injetados automaticamente no runtime das functions |

## SQL — VERIFY BEFORE → APPLY → VERIFY AFTER

```text
1) VERIFY-BEFORE (READ-ONLY, sem SIM)
   supabase/VERIFY-BEFORE-PROD-welcome-email-READ-ONLY.sql
   Esperado: W00=MISSING / PENDING_APPLY

2) APPLY (só com SIM)
   supabase/APPLY-PROD-welcome-email-DRAFT.sql
   (espelho: supabase/welcome-email.sql)

3) VERIFY-AFTER (READ-ONLY)
   supabase/VERIFY-POST-APPLY-PROD-welcome-email-READ-ONLY.sql
   Esperado: W00=EXISTS, W01=RLS_ON, W02=0 policies cliente → PASS
```

Alias legado READ-ONLY: `VERIFY-PROD-welcome-email-READ-ONLY.sql` (mesmo espírito do BEFORE).

## Deploy Edge Function (só com SIM)

```bash
# Exemplo — owner/CI com CLI autenticada (não rodar neste agente sem SIM)
supabase functions deploy send-welcome-email --project-ref svsxqpejzqejcvlshost
# Confirmar secrets RESEND_API_KEY + WELCOME_EMAIL_FROM no Dashboard
```

Fonte: `supabase/functions/send-welcome-email/`.

## Smoke pós-SIM

1. Signup teste → sessão → app chama `functions.invoke('send-welcome-email')`.  
2. `/conta-criada?email=sent` se Resend aceitar; `email=failed` se não — **acesso liberado nos dois casos**.  
3. Segunda chamada → `alreadySent` (ledger).  
4. Abrir inbox: sem link de ativação; botão ACESSAR só abre o site.

## Diff vs recovery

| | Welcome | Recuperar senha |
|---|---|---|
| Canal | Resend via Edge Function | Supabase Auth mailer/SMTP |
| Ativação | **Não** | Link seguro de reset |
| Token | **Não** | Sim (Auth) |
| Bloqueia app? | **Não** | Só se usuário não resetar |
