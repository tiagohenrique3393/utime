# Transição segura — Google Auth (sem auto-unlink / sem disable neste PR)

## Contexto

- Cadastro novo: só e-mail+senha.  
- Login: e-mail+senha + link secundário **“Já tenho conta com Google”** (`/entrar-google`) para transição.  
- Provider Google permanece **habilitado** (`external.google=true`) — **não desligar em prod neste PR**.  
- `signInWithGoogle` preservado para exclusão (#69) e transição Francine.

## Resultado owner (já executado)

| Métrica | Valor |
|---|---|
| total | 9 |
| email_only | 8 |
| google_only | **1** (Francine, lifetime Premium) |
| google_and_email | 0 |

→ **ACTION_REQUIRED** até Francine definir senha (`docs/francine-definir-senha.md`).

## SQL

- Pré: `supabase/AUDIT-PROD-google-identities-READ-ONLY.sql` (já rodado).  
- Pós Francine: `supabase/AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql` — **não** declarar PASS até o owner rodar.

### Interpretação

| Classe | Ação |
|---|---|
| `google_only` | Não desligar provider |
| `google_and_email` | OK ter senha; Google opcional |
| `google_only` = 0 | Pode revisar disable (SIM separado; exclusão reauth) |

## Plano

1. ~~Audit~~ (feito).  
2. Francine: Google login → Definir senha → login e-mail/senha (**PENDING_OWNER**).  
3. Re-audit pós-senha.  
4. Só então Dashboard → Authentication → Providers → Google → Disable (**SIM**).  
5. **Proibido:** unlink/delete identities; senha no chat; segunda conta.
