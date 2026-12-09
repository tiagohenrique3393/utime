# UTime — Auditoria complementar M3 (segurança)

**Repo:** `tiagohenrique3393/utime`  
**Tip `main` base:** `22a220c` (merge PR #60 — pós tip pré-RC)  
**Branch desta entrega:** `cursor/auditoria-m3-seguranca-7c64`  
**PR:** https://github.com/tiagohenrique3393/utime/pull/61 (prepare-only)  
**Data:** 2026-12-09 (atualizado na auditoria definitiva pré-RC)  
**Modo:** análise + artefatos de *proposta* apenas. **Zero** mutação em produção. **Zero** APPLY/REVOKE/DROP/GRANT executados pelo agente contra o DB.  
**Relatório consolidado:** `artifacts/auditoria-definitiva-pre-revenuecat.md`

---

## 0. Escopo e limites

| Item | Status nesta auditoria |
|---|---|
| M2 D01–D06 | **PASS** (owner confirmou em prod) — **não reaberto** |
| M3 V01–V07 | **PASS** (owner confirmou em prod) — **não reaberto** |
| Security Advisor | Owner: **0 errors, 39 warnings, 9 suggestions** — **exportação individual ausente no repo** |
| Lifetime Premium (Tiago & Francine) | 2/2 + `protect_profile_plan` intacto (R08/R09) — **não reaberto como FAIL** |
| Mutação prod | **Nenhuma** |
| Escopo | Inventário DEFINER, matriz anon/Free/Premium, domínios (desafios/ranking/amizades/pontos/perfis/exclusão), anti-tampering, avatars listagem, leaked password, Advisor 39+9 |

**M3 status (desta rodada complementar):** **PENDING residual** — V01–V07 PASS, mas residual de segurança (listagem avatars, `circle_close_elapsed` autenticado sem limite, Advisor sem export linha a linha, leaked password Free) impede declarar M3 **fechado**.

---

## 1. Inventário SECURITY DEFINER

Reconstruído a partir de `supabase/**/*.sql` (últimas definições canônicas + overlays APPLY).  
`search_path` no código analisado: quase sempre `''` (fixo).  
`owner` explícito no SQL quando `ALTER ... OWNER TO postgres`; demais **pendência de investigação** em prod (`pg_proc` / `pg_roles`) até VERIFY RO.

| Função | Owner (repo) | search_path | auth / gates | Risco | Classificação |
|---|---|---|---|---|---|
| `protect_profile_plan` | postgres | `''` | INVOKER + lifetime + GUC `utime.allow_plan_change` | Baixo (guard) | comportamento intencional validado |
| `protect_avatar_path` | — | `''` | INVOKER path=uid | Baixo | comportamento intencional validado |
| `utime_lifetime_emails` | postgres | `''` | IMMUTABLE (não DEFINER) | Lista e-mails vitalícios; **REVOKE** all roles | comportamento intencional validado |
| `utime_lifetime_user_ids` | postgres | `''` | DEFINER; REVOKE all | Lê `auth.users` | comportamento intencional validado |
| `utime_user_has_lifetime(_email)` | postgres | `''` | DEFINER; REVOKE all | Pin vitalício | comportamento intencional validado |
| `utime_ensure_lifetime_plan` | postgres | `''` | DEFINER; REVOKE all | Eleva só lifetime | comportamento intencional validado |
| `utime_my_plan` | postgres | `''` | `auth.uid()`; GRANT authenticated | Repara lifetime da sessão | comportamento intencional validado |
| `challenge_is_premium` | postgres | `''` | DEFINER; REVOKE authenticated (só callers internos) | Volatile + ensure lifetime (overlay plan-rpc) | comportamento intencional validado |
| `challenge_sign/checkin/state/contract/ack/replace` | postgres | `''` | `auth.uid()` + premium | Isolamento próprio | comportamento intencional validado |
| `settle_challenge_contracts` | postgres | `''` | se `auth.uid()` → só próprio; se null → todos (cron/editor) | Amplificação se papel privilegiado | comportamento intencional validado (com pendência de quem executa em prod) |
| `circle_avatars` | — | `''` | `auth.uid()`; limit 200; membership | Leitura paths | comportamento intencional validado |
| `circle_board/rank_as_of/trajectory` | — | `''` | `auth.uid()` + `utime_require_premium` (overlays) | Ranking Premium | comportamento intencional validado |
| `utime_require_premium` | — | `''` | `auth.uid()` + `challenge_is_premium`; REVOKE execute de roles cliente | Gate interno | comportamento intencional validado |
| `circle_accept/add/remove/decline_friend`, `circle_search` | — | `''` | `auth.uid()`; search rate-limit | Email lookup em search | melhoria recomendada (enumeração e-mail) |
| `circle_are_friends_as_of` | — | `''` | **sem** `auth.uid()`; GRANT authenticated | Oráculo de amizade entre UUIDs arbitrários | melhoria recomendada |
| `circle_enroll/leave/state/history/friend_faces` | — | `''` | `auth.uid()`; premium via patch `premium-acesso` *(hipótese até VERIFY def)* | Isolamento | pendência de investigação (presença do patch em prod) |
| `circle_close_elapsed` | — | `''` | **sem** `auth.uid()`; GRANT authenticated; sem `close_limit` fecha até 800×3 | Fechamento em massa de períodos / escrita DEFINER | **vulnerabilidade confirmada** (código) |
| `circle_habit_counts`, `circle_ensure_handle` | — | `''` | `auth.uid()=uid` | OK | comportamento intencional validado |
| `circle_protect_handle` | — | `''` | trigger + GUC | Anti-tamper handle | comportamento intencional validado |
| `circle_ranking_habit`, `circle_sync_habit_log`, `circle_date_frozen` | — | `''` | helper/trigger; alguns GRANT authenticated | Superfície extra | melhoria recomendada (REVOKE execute cliente se só interno) |
| `profile_public`, `profile_set_*`, `profile_handle_status` | — | `''` | `auth.uid()` | Perfil público controlado | comportamento intencional validado |
| `utime_ranking` | — | `''` | DEFINER lê todos profiles+journey; GRANT authenticated; patch premium *opcional* | Ranking global / PII display_name | pendência de investigação (gate premium em prod) + melhoria |
| `delete_own_account` | postgres | `''` | `auth.uid()` + JWT `iat` ≤10 min | Exclusão própria | comportamento intencional validado |
| `purge_account_exit_survey` | postgres | `''` | sem auth; REVOKE all (cron) | OK se só cron | comportamento intencional validado |
| `handle_new_user` | — | `''` | trigger auth.users → profile free | OK | comportamento intencional validado |

**Evidências:** `supabase/premium-plan-rpc.sql`, `premium-lifetime-uuid-pin.sql`, `desafios.sql`, `avatars.sql`, `delete-account.sql`, `circle.sql`, `circle-friends-fix.sql`, `APPLY-PROD-circle-friends-as-of-CONSOLIDATED.sql`, `premium-acesso.sql`, `ranking.sql`.

---

## 2. Matriz de acesso anon / Free / Premium

| Superfície | anon | Free autenticado | Premium | Evidência |
|---|---|---|---|---|
| Tabelas challenge_* (exceto drafts) | sem GRANT | SELECT own (RLS) | SELECT own; mutação só via RPC | `desafios.sql` policies + REVOKE |
| `challenge_drafts` | negado | policy exige `plan='premium'` | CRUD own | `desafios.sql` / `premium-acesso.sql` |
| RPCs desafio | negado | RPC eleva erro Premium | OK | `challenge_sign` etc. |
| Círculo board/trajetória/rank | negado | bloqueado por `utime_require_premium` (se patch aplicado) | OK | overlays + `premium-acesso.sql` |
| `circle_close_elapsed` | revoke | **EXECUTE possível sem premium** | idem | `circle-friends-fix.sql` GRANT |
| `profiles` | revoke | CRUD own; **plan** travado pelo trigger | idem + lifetime pin | `schema.sql` + `protect_profile_plan` |
| `journey_*` / hábitos / check-ins | revoke | own via RLS | own | policies `*_own` |
| Storage `avatars` SELECT | **policy pública ampla** | idem + write own folder | idem | `avatars_public_read` |
| Storage insert/update/delete | negado | só pasta `auth.uid()` | idem | `avatars_*_own` |
| `revenuecat_webhook_events` | REVOKE all + RLS | sem policy cliente | service_role futuro | `revenuecat-webhook-prep.sql` |
| `account_exit_survey` | REVOKE all + RLS | sem policy | insert só via DEFINER delete | `delete-account.sql` |
| `utime_schema_migrations` | RLS on | sem acesso cliente | — | APPLY desafios/charts |
| Cliente grant Premium | — | `clientMayGrantPremium()===false` | n/a | `src/lib/revenuecat-prep.ts` |

---

## 3. Domínios

### Desafios
- Contratos/check-ins/rescisões: RLS select-own; escrita via DEFINER com `auth.uid()` + premium.
- Duração 28: VERIFY D01–D06 PASS (owner) — fora do residual M3 segurança.
- Free não assina (`challenge_is_premium` / exception).

### Ranking (Círculo + utime_ranking)
- Scores de círculo derivados de `circle_events` (sync a partir de hábitos), fechados em `circle_results` por `circle_close_elapsed`.
- Risco residual: cliente autenticado pode invocar fechamento sem limite (§1).
- `utime_ranking` expõe display_name+score de **todos** os profiles via DEFINER — produto de ranking; confirmar se Free ainda executa.

### Amizades
- Mutação só RPC; RLS select/delete own; insert via DEFINER.
- `circle_search`: rate limit 30/10min; permite busca por e-mail exato → superfície de enumeração (melhoria).
- `circle_are_friends_as_of`: oráculo sem checagem de viewer (§1).

### Pontos / hábitos
- Usuário autentica e escreve **próprios** `habit_day_logs` / `journey_days` / hábitos (RLS own).
- Inflação de score próprio é **modelo de confiança no check-in** (não é bypass cross-user). Classificação: comportamento intencional com risco de integridade de ranking (não isolamento).

### Perfis
- Update own + triggers `protect_profile_plan`, `protect_avatar_path`, `circle_protect_handle`.
- Handle/bio via RPCs dedicadas.

### Exclusão de conta
- `delete_own_account`: só `auth.uid()`, JWT fresco, limpa tabelas pessoais, exige avatars já removidos pelo app (pasta própria), bloqueia FKs não-cascade, apaga `auth.users`.
- Survey anonimizado; purge cron se `pg_cron`.
- App: `avatarFolderAllowed` impede listar pasta alheia (`src/lib/account-deletion.ts`).

---

## 4. Anti-tampering

| Alvo | Proteção | Residual |
|---|---|---|
| `profiles.plan` | Trigger `protect_profile_plan`: cliente não eleva/rebaixa; INSERT→free; GUC só servidor | Bypass só com `auth.uid() is null` (service_role/SQL Editor) ou GUC — **esperado** |
| Lifetime 2 | `utime_user_has_lifetime*` + pin UUID/e-mail; ensure em `utime_my_plan` | Confirmado owner 2/2 |
| Avatar path | Constraint regex + `protect_avatar_path` | OK |
| Handle | `circle_protect_handle` + RPCs | OK |
| Contratos desafio | Sem INSERT policy; só RPC | OK |
| Pontos círculo | Eventos via sync/triggers; resultados via close | Close autenticado sem limite = residual |
| Cliente Premium | `clientMayGrantPremium()===false`; testes unitários | OK |
| Webhook RC | Tabela prep; **webhook off** | Não ativa grant |

---

## 5. Contas vitalícias (2)

- E-mails pin: `thsouza00793@gmail.com`, `francinegodinhodossantos@gmail.com` (`utime_lifetime_emails`).
- Funções UUID pin + e-mail; `protect_profile_plan` impede rebaixamento.
- `utime_ensure_lifetime_plan` / `challenge_is_premium` reparam plano.
- Owner: 2/2 PASS — **não reabrir**.
- Risco residual: exposição dos e-mails no SQL do repo (já público no Git) — melhoria operacional (secrets/config), não bypass.

---

## 6. Bucket avatars — listagem vs UX

### Estado atual (evidência)
Policy `avatars_public_read` (`supabase/avatars.sql` / `APPLY-PROD-avatars-CONSOLIDATED.sql`):

```sql
create policy avatars_public_read
on storage.objects for select
to anon, authenticated
using (bucket_id = 'avatars');
```

- Bucket `public=true`, limite 512KB, mime webp/jpeg/png.
- Insert/update/delete: pasta `(storage.foldername(name))[1] = auth.uid()::text`.
- Display no app: URL pública `.../object/public/avatars/{path}` (`avatarObjectUrl` em `src/lib/avatar.ts`) — **não depende de listagem**.
- Update/delete/exclusão: path conhecido ou `list` **somente** prefixo próprio (`avatarFolderAllowed`).
- `circle_avatars` devolve paths para membership (não lista Storage).

### Problema
SELECT amplo em `storage.objects` permite **listagem indiscriminada** do bucket (API Storage list) → enumeração de UUIDs de pastas/arquivos por anon/authenticated.

### Recomendação (PREPARE only — não aplicada)
1. Manter bucket **público** (CDN/URL por path conhecido continua a servir display).
2. **Remover** `avatars_public_read` ampla para `anon` (e opcionalmente para authenticated).
3. Criar `avatars_select_own`: SELECT authenticated apenas na pasta `auth.uid()` — cobre list/remove no fluxo de exclusão/troca de foto.
4. Não exigir SELECT anon: GET público por path conhecido permanece no endpoint public do bucket.
5. Regressão: V01–V07 + novos checks de policy + teste app upload/preview/círculo/delete.

Artefato: `supabase/PREPARE-PROD-avatars-list-hardening-DRAFT.sql` + VERIFY RO estendido.

Classificação: **vulnerabilidade confirmada** (enumeração via list) com mitigação UX-safe documentada.

---

## 7. Leaked password — Free plan + mitigações disponíveis

| Fato | Fonte |
|---|---|
| Toggle Dashboard “Prevent use of leaked passwords” (HIBP) | **Pro+** — **não incluso no Free** ([docs Auth password security](https://supabase.com/docs/guides/auth/password-security); pricing `auth.leakedPasswordProtection`: free=false) |
| Advisor suggestion típica | Provável entre as 9 suggestions — *hipótese até export* |

**Mitigações disponíveis sem upsell pago (preparar / documentar; não “vender” Pro nesta auditoria):**
1. Aumentar política de senha no Dashboard (comprimento ≥8; complexidade) — Free.
2. Já no app: mínimo 6 em `signUpWithEmail` (`src/lib/accounts.ts`) — **fraco**; melhoria: alinhar ≥8 no cliente.
3. Checagem client-side opcional via API pública HIBP k-anonymity (`https://api.pwnedpasswords.com/range/{prefix}`) no signup/change password — sem chave; não substitui o toggle Auth.
4. MFA básico (disponível Free) para contas sensíveis.
5. Rate limit / alerta de login (operacional).

**Não executar** upgrade de plano nesta missão.

---

## 8. Advisor — 39 warnings + 9 suggestions

### Estado da evidência
- **Não há** export JSON/CSV/screenshot das 39+9 no repo, chat ou `artifacts/`.
- Owner confirmou totais: **0 errors / 39 warnings / 9 suggestions**.
- **Pedido obrigatório:** exportar do Dashboard (Database + Auth Advisors) a lista **linha a linha** (código lint + objeto + mensagem) e colar/anexar.

### O que **não** pode ser fechado sem export
- Identidade individual de cada warning/suggestion.
- Confirmação de quais lints já foram remediated vs ruído.
- Mapeamento 1:1 com funções/tabelas reais de prod (pode haver objetos não versionados no Git).

### Hipóteses inferidas do código (marcar *hipótese até export*)

Padrões Advisor comuns alinhados ao SQL do UTime — **não inventar contagens exatas**:

| Hipótese (lint típico) | Ocorrências plausíveis no repo | Classificação provisória |
|---|---|---|
| `function_search_path_mutable` | Baixa se prod espelha `set search_path=''`; se alguma função antiga sem path → warning | pendência / melhoria |
| `rls_enabled_no_policy` | `account_exit_survey`, `revenuecat_webhook_events`, `utime_schema_migrations`, `circle_lookup_guard`, possivelmente `circle_events/results/closures/setup/memberships/personal_habits` (acesso só DEFINER + REVOKE) | comportamento intencional validado *se* grants confirmarem deny |
| `security_definer_function` / views | Inventário §1 (~40 DEFINER) | misto — ver tabela |
| Auth leaked password disabled | §7 Free | melhoria / limitação de plano |
| Permissive storage SELECT | `avatars_public_read` | vulnerabilidade confirmada |
| Extension in `public` | `pg_cron` / outras se instaladas | pendência até export |
| Políticas permissivas / sem `TO role` | revisar policies antigas | pendência |
| Auth password strength | min length app=6 | melhoria recomendada |
| Unused index / perf suggestions | possíveis nas 9 | fora de segurança crítica |

**Regra:** nenhuma linha acima substitui o export. Itens sem evidência Advisor direta permanecem *hipótese*.

---

## 9. Classificação consolidada + risco residual M3

### Confirmado no código (prioridade)
1. **Vulnerabilidade confirmada** — listagem Storage avatars via `avatars_public_read`.
2. **Vulnerabilidade confirmada** — `circle_close_elapsed()` executável por `authenticated` sem `auth.uid()` e sem forçar `close_limit` (fechamento em massa / custo CPU / escrita results).
3. **Melhoria recomendada** — `circle_are_friends_as_of` sem viewer check.
4. **Melhoria recomendada** — `circle_search` por e-mail (enumeração limitada).
5. **Melhoria recomendada** — senha mínima 6; leaked password nativo indisponível no Free.
6. **Comportamento intencional validado** — protect plan/avatar/handle; desafios RLS+RPC; delete_own_account; lifetime; client never-grant; webhook off.
7. **Pendência** — export Advisor 39+9; presença prod do patch `utime_require_premium` em **todas** as RPCs círculo/`utime_ranking`; owners reais das funções.

### Risco residual para fechar M3
Enquanto (1)(2) não tiverem PREPARE autorizado+VERIFY PASS, e enquanto Advisor não for classificado linha a linha, **M3 não está completo**.

**M3 status:** **PENDING residual** (VERIFY V01–V07 PASS ≠ M3 security closed).

---

## 10. Pacote de correções preparadas (não aplicadas)

| Artefato | Uso |
|---|---|
| `artifacts/auditoria-m3-seguranca-complementar.md` | Este relatório |
| `supabase/VERIFY-PROD-m3-security-complementar-READ-ONLY.sql` | Inventário DEFINER/grants/policies avatars/close_elapsed — RO |
| `supabase/PREPARE-PROD-avatars-list-hardening-DRAFT.sql` | Troca policy listagem (DRAFT) |
| `supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql` | REVOKE EXECUTE cliente + gate Premium/limit (DRAFT refinado) |
| `supabase/ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql` | Rollback policy avatars |
| `supabase/ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql` | Rollback close_elapsed |
| `supabase/VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql` | Pós-APPLY avatars (RO) |
| `supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql` | Pós-APPLY close_elapsed (RO) |

**Plano de rollback:** manter scripts ROLLBACK-PREPARE_*; APPLY só com autorização owner; reexecutar VERIFY RO + smoke upload avatar + abrir círculo + não listar bucket como anon.

**Testes sugeridos (não executados aqui em prod):**
- Unit já existentes: `avatar.test` / `account-deletion.test` / `revenuecat-prep.test`.
- Manual: anon `storage.from('avatars').list()` deve falhar pós-hardening; own list OK; public URL por path OK; board Premium ainda fecha ≤2 períodos.

---

## 11. Pedidos ao owner

1. **Obrigatório:** exportar Security Advisor — **39 warnings + 9 suggestions** (código, nome do objeto, mensagem). Sem isso a §8 não fecha.
2. Colar resultado de `VERIFY-PROD-m3-security-complementar-READ-ONLY.sql` (READ-ONLY).
3. Autorizar (ou rejeitar) APPLY dos DRAFTs avatars + `circle_close_elapsed` **após** revisar.
4. Confirmar se Auth → Minimum password length / complexity já estão ≥8 no Dashboard.
5. Não ativar webhook RC; não upsell automático Pro só por leaked password (decisão comercial à parte).

---

## Apêndice — referências rápidas

- VERIFY avatars V01–V07: `supabase/VERIFY-PROD-avatars-security-READ-ONLY.sql`
- Avatars APPLY histórico: `supabase/APPLY-PROD-avatars-CONSOLIDATED.sql`
- Plan guard: `supabase/premium-lifetime-uuid-pin.sql`, `premium-plan-rpc.sql`
- Delete: `supabase/delete-account.sql`
- Pré-RC: `artifacts/auditoria-pre-rc-finalizacao.md`
- Owner lista: `docs/owner-acoes-manuais.md`
