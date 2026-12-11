# Pacote owner — e-mail informativo de boas-vindas (Resend)

**NÃO aplicar sem `SIM` explícito.** Agente não altera prod Auth/Resend sozinho.

## O que é

- Assunto: `Sua conta no UTime foi criada com sucesso!`  
- Conteúdo: informativo — **não** ativa conta; CTA **ACESSAR** → `https://utime.app.br/` (sem token).  
- 1× por conta (`public.welcome_emails`).  
- HTML escuro/dourado + plain text.  
- Destinatário = e-mail da sessão (JWT), nunca do body do cliente.

## Pré-requisitos

1. Confirm Email **OFF** (acesso imediato) — ver `docs/auth-config-cadastro.md`.  
2. Domínio/remetente verificados no Resend.  
3. Secrets na Edge Function: `RESEND_API_KEY`, `WELCOME_EMAIL_FROM`.

## VERIFY (READ-ONLY)

Rodar no SQL Editor:

```text
supabase/VERIFY-PROD-welcome-email-READ-ONLY.sql
```

Esperado pré-APPLY: `W00_table=MISSING/PENDING`.

## APPLY (só com SIM)

1. SQL Editor → colar `supabase/welcome-email.sql` → Run.  
2. Redeploy Edge Function `supabase/functions/send-welcome-email`.  
3. Configurar secrets Resend.  
4. Re-rodar VERIFY: `W00=EXISTS`, `W01=RLS_ON`, `W02` sem policies cliente.  
5. Smoke: criar conta teste → `/conta-criada?email=sent` → inbox.

## Falha de envio

App **não** bloqueia acesso: tela de sucesso com mensagem honesta (`email=failed`).

## Diff vs recovery

| | Welcome | Recuperar senha |
|---|---|---|
| Canal | Resend via Edge Function | Supabase Auth mailer/SMTP |
| Ativação | Não | Link seguro de reset |
| Token | Não | Sim (Auth) |
