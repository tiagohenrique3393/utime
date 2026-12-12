# Soft e-mail verification (Confirm Email permanece ON)

## Estado atual

- Prod: `mailer_autoconfirm=false` → **Confirm Email LIGADO**.  
- Signup **sem** sessão até confirmação Auth.  
- Evidência 2026-12-12: `POST /auth/v1/signup` com senha válida pode retornar **500** `Error sending confirmation email` se o mailer Auth falha (SMTP/built-in). Isso **não** é resolvido desligando Confirm Email neste pacote.

## Soft verification (código)

- `email_confirmed_at` = **claim**, não prova de posse (`isEmailOwnershipProvenByAuthClaim` → sempre `false`).  
- Exclusão / ops sensíveis: reauth (#69), não “e-mail verificado”.  
- Welcome Resend = **informativo** (pacote separado), não ativação.  
- Reminder opcional para `unconfirmed` quando houver sessão (futuro Confirm OFF).

## Acesso imediato

Exige Confirm Email **OFF** + aceitação explícita do residual de squatting (`docs/auth-signup-risks.md`).  
**Este pacote NÃO greenlight Confirm Email OFF.**

## Residual

Squatting permanece se Confirm OFF no futuro. CAPTCHA + rate limits reduzem bots; não eliminam registro manual de e-mail alheio.
