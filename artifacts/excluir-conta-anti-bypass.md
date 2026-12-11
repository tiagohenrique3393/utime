# Anti-bypass — `utime.allow_account_purge`

## Conclusão

Usuários comuns **não** conseguem usar o GUC para editar/apagar dia fechado fora de `delete_own_account`.

## Evidência (código / SQL)

1. **Só DELETE** consulta o flag (`constancy-day-lock.sql`). INSERT/UPDATE de dia ≠ hoje continuam com `raise exception 'closed day'` — o GUC não as libera.
2. **Quem seta o flag:** apenas `delete_own_account` via  
   `perform pg_catalog.set_config('utime.allow_account_purge', '1', true);`  
   Terceiro argumento `true` = **is_local** → vale **só na transação corrente** e some no commit/rollback.
3. **SECURITY DEFINER:** o `set_config` roda dentro do corpo do RPC DEFINER; o cliente PostgREST chama só `rpc('delete_own_account')`, não um multi-statement “set_config + DELETE tabela”.
4. **Sem RPC auxiliar:** não há função `public` nomeada para setar `allow_account_purge`; B03/B04 no VERIFY anti-bypass cobrem isso.
5. **PostgREST:** requests REST (INSERT/UPDATE/DELETE em tabelas) = transação isolada **sem** GUC pré-setado → trigger bloqueia dia fechado no caminho normal.
6. **SQL Editor** com privilégio elevado (owner/dashboard) não é o caminho do app; usuários autenticados do produto não têm esse canal.

## Owner VERIFY (READ-ONLY)

Arquivo: `supabase/VERIFY-PROD-delete-account-purge-anti-bypass-READ-ONLY.sql`  
Esperado: **B01–B06 PASS**.

## Não fazer

- Não re-APPLY, não ROLLBACK, não teste destrutivo em contas reais/lifetime.
