# Transição segura — Google Auth (sem auto-unlink)

## Contexto

- UI de **cadastro/login** removeu Google (e-mail+senha apenas).  
- Provider Google permanece **habilitado** no Auth (`external.google=true`) até o owner decidir.  
- `signInWithGoogle` **preservado** para reauth em `/excluir-conta` (PR #69).

## Investigação (owner)

Rodar READ-ONLY:

```text
supabase/AUDIT-PROD-google-identities-READ-ONLY.sql
```

Interpretar `G00_summary`:

| Classe | Ação |
|---|---|
| `google_only` > 0 | **Não** desligar provider. Oferecer “definir senha” / suporte antes. |
| `google_and_email` | Podem entrar por senha; Google opcional. |
| `google_only` = 0 | Provider pode ser desligado no Dashboard com baixo risco de lockout. |

## Plano seguro (sem auto-delete/unlink)

1. Auditar contagens (SQL acima).  
2. Se houver `google_only`: comunicar usuários / fluxo “adicionar senha” (Supabase updateUser password após sessão Google) — **fora deste PR**.  
3. Manter Google ligado enquanto exclusão de conta precisar de reauth Google.  
4. Só depois: Dashboard → Authentication → Providers → Google → Disable.  
5. **Proibido:** scripts que unlink/delete identities sem backup + SIM.

## Estado deste PR

- UI: sem botões/ícones/“ou” Google em cadastro/login.  
- Código OAuth: mantido para exclusão.  
- Provider prod: **inalterado** (owner decide).
