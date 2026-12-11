# Causa raiz — falha SIM EXCLUIR (PR #69)

## Mensagem do owner
“Não foi possível confirmar a exclusão. Sua conta pode continuar existindo…”

= `deletionMessages.unknown` ← `deletionFailureMessage('failed')` ← `deletionOutcome` quando o RPC devolve erro que **não** é deleted/denied/unavailable.

## Cadeia comprovada (código)

1. `delete_own_account` faz `DELETE FROM habit_day_logs` / `hydration_days` para **todos** os dias do uid (`supabase/delete-account.sql`).
2. Triggers `habit_day_logs_closed_day` / `hydration_days_closed_day` chamam `utime_reject_closed_day` (`supabase/constancy-day-lock.sql`).
3. No DELETE, se `occurred_on <> hoje (America/Sao_Paulo)`, o trigger faz `raise exception 'closed day'`.
4. Contas reais quase sempre têm logs em dias passados → a transação **inteira** da exclusão aborta → `auth.users` **não** é apagado.
5. PostgREST devolve erro `closed day` → cliente classifica como `failed` → mensagem unknown.

Visual / JWT fresco / caminho sem EXCLUIR / Google **não** são a causa deste erro específico.

## Conta do teste do owner
**Provavelmente ainda existe** (rollback da transação). Verificar: login com o mesmo e-mail/senha no preview ou Auth → Users no Supabase.

## Correção (repo — NÃO aplicado em prod)

| Arquivo | Papel |
|---|---|
| `supabase/constancy-day-lock.sql` | Trigger permite DELETE se `utime.allow_account_purge=1` |
| `supabase/delete-account.sql` | `set_config(..., true)` no início dos deletes |
| `APPLY-PROD-delete-account-closed-day.sql` | Pacote APPLY para o owner |
| `VERIFY-BEFORE-...` / `VERIFY-AFTER-...` / `ROLLBACK-...` | Verify / rollback |
| `account-deletion.ts` + api | Mapeia `closed day` → mensagem explícita (até o APPLY) |

## Owner — ordem (só com SIM)

1. Colar `VERIFY-BEFORE-PROD-delete-account-closed-day-READ-ONLY.sql` (1 tabela V01–V05) e enviar **todas** as linhas.
2. Esperado antes do fix: V01/V02 PASS · V03/V04 WARN · V05 PASS.
3. Responder **`SIM APPLY`** → só então `APPLY-PROD-delete-account-closed-day.sql`.
4. `VERIFY-AFTER-PROD-delete-account-closed-day-READ-ONLY.sql` (A01–A07 PASS).
5. Retestar exclusão com conta Free disposable (nunca vitalícia).

### Evidência VERIFY parcial (owner)

| ID | Status |
|---|---|
| V01–V04 | **PENDING** (query antiga mostrou só a última SELECT) |
| V05 | **PASS** (`true`) |
