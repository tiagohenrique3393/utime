# Rate limits Auth — Supabase vs app

## O que o Supabase Free / Auth fornece (docs 2026-12)

| Operação | Limite típico | Customizável |
|---|---|---|
| Signup / recover / OTP / magiclink (IP) | ~30 / 5 min | Dashboard → Authentication → Rate Limits |
| Token (login password etc.) | ~150 / 5 min (burst 30) | Sim |
| Recover / confirmation por usuário | ~60s entre pedidos | Sim |
| E-mails Auth (built-in SMTP) | **2 / hora** projeto | Custom SMTP / Send Email hook |

Fonte: https://supabase.com/docs/guides/auth/rate-limits

## O que o app faz

- Mensagens UX quando Auth devolve rate limit / too many.  
- Cooldown curto (~2,5s) entre cliques em cadastro/login/recuperar (`auth-rate-limit.ts`).  
- **Não** implementa rate limit servidor próprio (anon key continua chamável direto — por isso Turnstile no Auth).

## Recomendações owner

1. Confirmar **custom SMTP** (ou Resend no Auth) — built-in 2/h explica falhas de confirmation email.  
2. Revisar Authentication → Rate Limits sem afrouxar demais.  
3. Ativar Turnstile (ver `docs/auth-turnstile-owner.md`).
