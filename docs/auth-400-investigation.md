# Investigação — erro Auth no cadastro (reportado como 400)

## Evidência reproduzida (2026-12-12, agente)

```http
POST https://svsxqpejzqejcvlshost.supabase.co/auth/v1/signup
→ HTTP 500
{"code":500,"error_code":"unexpected_failure","msg":"Error sending confirmation email","error_id":"…"}
```

Com senha curta:

```http
→ HTTP 422 weak_password (Password should be at least 6 characters)
```

`GET /auth/v1/settings` → `mailer_autoconfirm: false` (Confirm Email **ON**).  
Signup tenta enviar e-mail de **confirmação Auth**; o mailer falha → usuário vê erro genérico no app.

## Causa raiz

Não é bug do formulário visual. É **falha do mailer Auth** ao enviar confirmation enquanto Confirm Email está ligado (built-in SMTP limitado / SMTP custom ausente ou mal configurado / rate 2 e-mails/h).

## Correções neste pacote

1. Mensagem UX específica para “Error sending confirmation email”.  
2. Docs: SMTP custom / Resend no Auth para recovery+confirmation.  
3. Turnstile + cooldown (abuso).  
4. Soft verification: não tratar `email_confirmed_at` como posse.  
5. **Confirm Email permanece ON** — não usamos OFF como “fix” do mailer.

## O que o owner deve fazer

1. Authentication → SMTP: configurar **custom SMTP** (Resend SMTP ok) para Auth.  
2. Testar signup descartável e ver se o e-mail de confirmação Auth chega.  
3. Só depois do pacote de segurança + aceitação de residual: avaliar Confirm Email OFF.
