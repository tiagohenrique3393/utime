# Confirm Email — procedimento (NÃO desligar ainda)

**Estado prod (leitura 2026-12-11 / reconfirmado 2026-12-12):**  
`mailer_autoconfirm` = **false** → **Confirm Email LIGADO**.  
Signup cria usuário **sem** `session` até o link de ativação do Auth.  
**Nenhum agente deve alterar isso sem `SIM` do owner.**

## Status deste pacote de segurança

**Confirm Email permanece ON.**  
Não desligar até: Turnstile site key + secret no Dashboard, SMTP Auth estável, aceitação explícita do residual de squatting (`docs/auth-signup-risks.md`), e greenlight do owner.

## Quando (e só quando) o owner autorizar OFF

1. Abrir [Supabase Dashboard](https://supabase.com/dashboard) → projeto **utime** (`svsxqpejzqejcvlshost`).  
2. **Authentication** → **Providers** → **Email**.  
3. **Confirm email** → **OFF** → **Save**.  
4. Validar: signup retorna `session` → `/conta-criada`.

## Não confundir

- **Confirm Email (Auth)** = ativação obrigatória.  
- **Welcome Resend** = e-mail informativo do app (SIM gated).  
- **Recuperar senha** = link seguro Auth (distinto).  
- Soft verification: `docs/auth-soft-verification.md`.
