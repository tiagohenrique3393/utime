# Auth / Cadastro — estado de produção (investigação)

Data da leitura via API pública Auth Settings: **2026-12-11**.  
Projeto: `svsxqpejzqejcvlshost.supabase.co`.  
**Nenhum** ajuste automático foi feito no Dashboard.

## Estado observado (`GET /auth/v1/settings`)

| Item | Valor prod | Implicação |
|---|---|---|
| `external.email` | **true** | Cadastro e-mail/senha OK |
| `external.google` | **true** | Provider Google ainda habilitado no Auth |
| `mailer_autoconfirm` | **false** | **Confirm Email LIGADO** — signup sem sessão até confirmar |
| `disable_signup` | **false** | Novos cadastros permitidos |
| Apple / phone / outros OAuth | false | Fora de escopo |

## Acesso imediato (produto)

O fluxo de sucesso + sessão autenticada **exige** `mailer_autoconfirm = true` (Confirm Email **OFF** no Dashboard → Authentication → Providers → Email).

### Instrução ao owner (manual — NÃO auto-aplicar)

Procedimento passo a passo: **`docs/auth-confirm-email-procedure.md`**.

Resumo: Dashboard → **Authentication** → **Providers** → **Email** → desligar **Confirm email** → Save.  
Efeito: `mailer_autoconfirm=true`; signup devolve `session`; app abre `/conta-criada` sem ativação.  
Welcome Resend = informativo (pacote separado). Riscos: `docs/auth-signup-risks.md`.

Enquanto Confirm Email permanecer ligado:

- `signUp` pode criar o usuário **sem** `session` → app mostra aviso honesto (sem tela de sucesso com acesso).  
- Supabase pode enviar e-mail de **ativação** (diferente do welcome informativo).

## SMTP / Resend

- Auth recovery (`resetPasswordForEmail`) continua via mailer Supabase (SMTP configurável no Dashboard).  
- Welcome informativo: Edge Function `send-welcome-email` + Resend (`docs/welcome-email-owner-package.md`).  
- **Sem** `RESEND_API_KEY` no frontend.

## Redirect URLs

- OAuth / signup redirect app: origem web ou scheme `youtime`.  
- Reset senha: `https://utime.app.br/redefinir-senha` (já no código).  
- Welcome CTA: `https://utime.app.br/` (sem tokens).

## Google

- UI de cadastro/login **sem** botão Google.  
- `signInWithGoogle` permanece para reauth de **exclusão de conta** (PR #69).  
- Antes de desligar o provider no Dashboard: rodar `supabase/AUDIT-PROD-google-identities-READ-ONLY.sql` e seguir `docs/google-auth-transition.md`.
