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

## Correção — **APPLIED + VALIDATED** em prod

| Evento | Resultado |
|---|---|
| APPLY 17h40 | Success |
| VERIFY AFTER A01–A07 17h43 | 7 PASS / 0 WARN / 0 FAIL |

| Arquivo | Papel |
|---|---|
| `supabase/constancy-day-lock.sql` | Trigger permite DELETE se `utime.allow_account_purge=1` |
| `supabase/delete-account.sql` | `set_config(..., true)` no início dos deletes |
| `APPLY-PROD-delete-account-closed-day.sql` | APPLY (já executado — não reaplicar) |
| `VERIFY-AFTER-...` | Validado pelo owner |
| `VERIFY-PROD-…-anti-bypass-READ-ONLY.sql` | Prova estrutural anti-abuso do GUC |
| `account-deletion.ts` + api | Mapeia `closed day` |

Não re-APPLY · não ROLLBACK. Próximo: reteste disposable Free → merge só com SIM.
