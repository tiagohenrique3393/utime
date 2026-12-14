# Templates Auth bilíngues — pacote owner (Dashboard)

**Uma ação por e-mail** (não enviar dois e-mails). Colar no Supabase; o código no repo é a fonte canônica.

Fonte: `src/lib/auth-email-templates.ts` (testado).

> Se o brief original (§8.1–8.3) tiver wording diferente, **substitua só o texto** no Dashboard antes de Save. Variáveis `{{ .ConfirmationURL }}` / `{{ .SiteURL }}` / `{{ .Email }}` devem permanecer.

## Onde colar

Supabase Dashboard → **Authentication** → **Email Templates**

| Template Dashboard | ID repo | Assunto |
|---|---|---|
| **Confirm signup** | `confirm_signup` | `Confirme seu e-mail no UTime` |
| **Reset password** | `reset_password` | `Redefina sua senha no UTime` |
| **Change email address** | `change_email` | `Confirme a alteração do seu e-mail no UTime` |

Para cada um:

1. Subject → assunto da tabela.  
2. Body → HTML do arquivo / gerado pelos testes (fundo preto, ouro, 1 CTA).  
3. Save.  
4. Enviar **um** e-mail de teste por ação (cadastro / recuperar / alteração).

## Footer obrigatório (já no HTML)

```
UTime
Sua evolução começa com você.
Your growth starts with you.
Support: utimesuporte@gmail.com
```

## Não alterar neste pacote

- **Magic Link / Invite / Reauthentication** — não usados no fluxo web atual (`AUTH_EMAIL_OPTIONAL_UNUSED`). Manter default ou revisar só se o produto passar a usá-los.  
- Click tracking: no **Resend** (se SMTP Auth = Resend), desligar click tracking para e-mails Auth se a UI permitir.  
- Remetente Auth: `UTime <no-reply@utime.app.br>` **somente** com domínio verificado + SMTP custom configurado.

## Site URL / Redirect

Authentication → **URL Configuration**:

| Campo | Valor |
|---|---|
| Site URL | `https://utime.app.br` |
| Redirect URLs | `https://utime.app.br/**` · `https://utime.app.br/redefinir-senha` |

**Não** incluir `localhost` em produção. Deep links nativos (`youtime://`) = futuro; **não** marcar como funcionando sem build nativo.
