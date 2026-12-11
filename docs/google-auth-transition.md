# Transição segura — Google Auth (sem auto-unlink / sem disable neste PR)

## Contexto

- UI de **cadastro/login** removeu Google (e-mail+senha apenas).  
- Provider Google permanece **habilitado** no Auth (`external.google=true`) — **não desligar em prod neste PR**.  
- `signInWithGoogle` **preservado** para reauth em `/excluir-conta` (PR #69).

## SQL READ-ONLY (owner)

Arquivo completo no repo:

```text
supabase/AUDIT-PROD-google-identities-READ-ONLY.sql
```

Como rodar: Supabase → **SQL Editor** → colar → Run. **Sem** DDL/DML de escrita.

### Como interpretar `G00_summary`

| Classe | Significado | Ação antes de desligar provider |
|---|---|---|
| `google_only` | Só identity Google — **sem** senha/email provider | **Não desligar.** Contas perderiam login. Oferecer “definir senha” (sessão Google → `updateUser({ password })`) ou suporte. |
| `google_and_email` | Google **e** senha | Podem entrar por e-mail/senha; Google opcional. |
| `email_only` | Só e-mail/senha | Sem impacto se Google for desligado depois. |
| `other` | Outros / vazio | Investigar caso a caso. |

- Verdict `PASS` em G00 = zero `google_only`.  
- Verdict `ACTION_REQUIRED` = há `google_only` → **manter provider ON**.

Linhas `G_<uuid>` listam e-mail + providers das contas Google (only ou and_email) para suporte.

## Plano de transição (ordem)

1. Rodar o AUDIT (acima).  
2. Se `google_only` > 0:  
   - Não disable Google.  
   - Contatar / fluxo “adicionar senha” (fora deste PR).  
   - Manter reauth Google na exclusão.  
3. Se `google_only` = 0 **e** exclusão não depender mais de Google: só então owner pode Dashboard → Authentication → Providers → **Google** → Disable.  
4. **Proibido:** unlink/delete identities em massa, scripts destrutivos, auto-disable pelo agente.

## Estado deste PR

- UI sem Google.  
- OAuth code mantido (exclusão).  
- Provider prod **inalterado**.
