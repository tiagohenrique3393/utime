# Transição Google Auth — pós limpeza UX (#70)

## Contexto

- Cadastro/login na UI: **somente e-mail + senha** (sem botões Google).  
- `signInWithGoogle` permanece no código só para **reauth de exclusão** (`/excluir-conta`, #69).  
- Provider Google no Dashboard: **ainda ON** até SIM do owner.  
- Francine: prova de login e-mail+senha = `docs/francine-login-checklist.md`.

## Audit owner (já rodado)

`total=9` · `email_only=8` · `google_only=1` (Francine) · `google_and_email=0`  
→ Não desligar Google até Francine confirmar login e-mail+senha (**PENDING_OWNER**).

## Re-audit pós confirmação

`supabase/AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql`  
Esperado para revisar disable: sem lockout; idealmente Francine com identity `email` ou login senha comprovado.

## Disable Google (só com SIM + Francine PASS)

1. Francine checklist PASS.  
2. Avaliar reauth Google em exclusão (#69).  
3. Dashboard → Authentication → Providers → **Google** → Disable → Save.  
4. Sem unlink/delete identities em massa.
