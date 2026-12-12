# Francine — prova de login e-mail + senha (antes de desligar Google)

Ela **já conhece a senha atual**. Não criar segunda conta. Não apagar UUID/lifetime.  
Agente **não** marca PASS sem confirmação dela/owner.

## Checklist (PENDING_OWNER até ela confirmar)

| # | Passo | Owner |
|---|---|---|
| 1 | Abrir preview tip da PR #70 | |
| 2 | **Entrar** só com **e-mail + senha** (sem Google na UI) | |
| 3 | Confirmar acesso Premium / Woman Time / dados intactos | |
| 4 | (Opcional) Perfil → **Definir / alterar senha** funciona | |
| 5 | (Opcional) Sair e repetir login e-mail+senha | |
| 6 | Owner confirma por escrito: login e-mail+senha **OK** | |

Só depois do passo 6: considerar **SIM** para desligar Google no Dashboard  
(`docs/google-auth-transition.md`). Exclusão (#69) ainda pode usar Google reauth — avaliar antes.  
Google **não** aparece no cadastro/login; provider permanece ON em prod até SIM.

## Proibido

- Disable Google antes da confirmação  
- Delete/recreate Francine  
- Pedir senha no chat  
- Teste destrutivo / exclusão na lifetime
