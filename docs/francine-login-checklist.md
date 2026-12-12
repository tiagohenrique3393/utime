# Francine — prova de login e-mail + senha (antes de desligar Google)

Ela **já conhece a senha atual**. Não criar segunda conta. Não apagar UUID/lifetime.  

## Status

| Gate | Status | Evidência |
|---|---|---|
| Login e-mail + senha | **PASS** | Owner (2026-12-12): “Francine consegue entrar utilizando e-mail e senha.” |
| Merge PR #70 | **DONE** | `eec1373` em `main` |
| Google Dashboard disable | **PENDING_OWNER** | Após AUDIT-POST `google_only=0` |

## Checklist (histórico)

| # | Passo | Owner |
|---|---|---|
| 1 | Abrir preview tip da PR #70 | done |
| 2 | **Entrar** só com **e-mail + senha** (sem Google na UI) | **PASS** |
| 3 | Confirmar acesso Premium / Woman Time / dados intactos | owner OK implícito no PASS |
| 4 | (Opcional) Perfil → **Definir / alterar senha** | |
| 5 | (Opcional) Sair e repetir login e-mail+senha | |
| 6 | Owner confirma por escrito: login e-mail+senha **OK** | **PASS** |

Próximo: `supabase/AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql` → esperar `google_only=0` → Auth → Providers → Google → **Disable**.  
Exclusão (#69) ainda pode usar Google reauth — avaliar antes.  
Google **não** aparece no cadastro/login (código); provider Dashboard permanece ON até owner desligar.

## Proibido

- Delete/recreate Francine  
- Pedir senha no chat  
- Teste destrutivo / exclusão na lifetime  
- Agente marcar Google disabled sem confirmação owner no Dashboard
