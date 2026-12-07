# UTime — Validação final pós-SQL APPLY Desafios 28

Data: `2026-12-07` (UTC)  
Projeto Supabase: `svsxqpejzqejcvlshost`  
Escopo: validação somente leitura / sem redesign / sem hotfix (nenhum bug crítico comprovado).

## 1. PR #51

| Campo | Valor |
|---|---|
| URL | https://github.com/tiagohenrique3393/utime/pull/51 |
| Estado | **MERGED** (`merged: true`, `state: closed`) |
| Merged at | `2026-12-07T02:43:53Z` |
| Merged by | `cursor[bot]` |
| Head | `8fe76ed3b83633caf1576ed93e6ec4f129fc79ea` |
| Merge commit em `main` | **`600450d36587050ac644e41700e0b83a4b252256`** |
| Parents | `7ce7588` + `8fe76ed` |
| Ancestral de `origin/main` | **sim** (`git merge-base --is-ancestor 600450d origin/main`) |
| Tip de `origin/main` no momento da validação | `600450d` |

Não foi necessário re-mergear.

## 2. Cloudflare Workers (produção)

| Campo | Valor |
|---|---|
| Check | **Workers Builds: utime — SUCCESS** |
| Check run | https://github.com/tiagohenrique3393/utime/runs/146362127790 |
| Build ID | `c4c1aeb5-6691-438f-88b3-a86ae66f02c5` |
| Version ID | `3b5331d6-0e7c-4659-b5c0-39b9ccf46b3f` |
| Head SHA do check | `600450d36587050ac644e41700e0b83a4b252256` |
| Status / conclusion | `completed` / **`success`** |
| Dash | https://dash.cloudflare.com/fd61960b4ab6ef6b874666a8000fdcdc/workers/services/view/utime/production/builds/c4c1aeb5-6691-438f-88b3-a86ae66f02c5 |

## 3. Bundle em https://utime.app.br

| Campo | Valor |
|---|---|
| Entry JS | `/_expo/static/js/web/entry-4ea323257eb641a010b8cfe325c2595d.js` |
| Size | `2559092` B |
| sha256 | `5199851597fa5c8dc86651e4a410fc8856f9c823304dcdafdb4ce2d65e4ef799` |
| cf-cache-status (HTML / JS) | `HIT` |

### Markers no JS de produção (re-scan nesta rodada)

| Marker | Contagem / evidência |
|---|---|
| `[7,14,21,28]` (`CHALLENGE_DURATIONS`) | **1** — `const t=[7,14,21,28],n=[30],o='desafios-1'` |
| `[7,14,21,30]` | **1** — só em `durationChoices` legado: `if(30===n)return[7,14,21,30];return t` |
| `isStoredChallengeDuration` | `function(t){return f(t)||30===t}` |
| `LEGACY_CHALLENGE_DURATIONS` / `n=[30]` | presente |
| Chips usam `CHALLENGE_DURATIONS.includes(e)` | **2** usos (seleção desabilitada fora de 7/14/21/28) |

Conclusão bundle: produção serve o contrato novo **7/14/21/28**; **30 só via legado** (`durationChoices` / `isStoredChallengeDuration`).

## 4. SQL / VERIFY (prod)

Arquivos no repo (também em `main` via #51):

- APPLY: `supabase/APPLY-PROD-desafios-duracao-28.sql`
- VERIFY: `supabase/VERIFY-PROD-desafios-duracao-28-READ-ONLY.sql`

### O que o APPLY declara (código)

- `challenge_contracts_duration`: `duration_days in (7, 14, 21, 28, 30)` → **preserva 30**
- `challenge_drafts_duration`: só `null | 7 | 14 | 21 | 28` (drafts 30→NULL)
- `challenge_build_obligations`: `if duration_days not in (7, 14, 21, 28)` → rejeita 30 / aceita 28
- Migration id: `desafios-duracao-28-2026-12-07`
- Função: `revoke all … from public, anon, authenticated` (só service paths)

### VERIFY executado nesta VM?

**Não.** Sem `service_role` / Postgres URL / Management API token.

### Probe HTTP público (anon publishable do bundle — sem secrets inventados)

Host: `https://svsxqpejzqejcvlshost.supabase.co`

| Probe | Resultado |
|---|---|
| `GET /rest/v1/utime_schema_migrations?id=eq.desafios-duracao-28-2026-12-07` | `401` permission denied for table (tabela existe; leitura revogada) |
| `GET /rest/v1/challenge_contracts` | `401` permission denied |
| `POST /rest/v1/rpc/challenge_build_obligations` (28 e 30) | `401` permission denied for function |

Conclusão SQL agent: **impossível confirmar body da função / constraint / migration row sem Dashboard VERIFY**.  
Declaração do owner nesta task: **APPLY-PROD já aplicado** em prod.  
Ação residual: owner (ou secret futuro) colar VERIFY read-only e colar o resultado se quiser auditoria formal das colunas `rejects_outside_new` / `message_28` / `message_still_30` / counts.

## 5. Frontend (código em `main` = merge #51)

| Check | Resultado |
|---|---|
| `CHALLENGE_DURATIONS` | `[7, 14, 21, 28]` |
| `durationChoices(null)` | `7,14,21,28` |
| `durationChoices(30)` | `7,14,21,30` (legado ativo) |
| `isChallengeDuration(30)` | `false` |
| `isStoredChallengeDuration(30)` | `true` |
| `dayMarks(..., 28, ...).length` | **28** |
| `dayMarks(..., 30, ...).length` | **30** (legado) |
| `contractSpan('2026-11-04', 28).endsOn` | `2026-12-01` |
| `buildObligations(..., 28).ok` | `true` (84 obrigações diárias trio) |
| `buildObligations(..., 30).ok` | `false` (não assina mais) |
| `settleContract` após D28 | `keep` no último dia; `conclude` no dia seguinte |
| UI chips | `selectable = CHALLENGE_DURATIONS.includes(item)` — 30 não clicável em criação nova |
| Track dots | `dayMarks(active.startsOn, active.durationDays, …)` |

Constraint SQL espelhada em `supabase/desafios.sql`: contracts `(7,14,21,28,30)`.

## 6. Testes unitários

Comando: `npx tsx --test src/lib/desafios.test.ts`

```
# tests 1
# pass 1
# fail 0
# duration_ms ~108
```

Cobre: spans 7/14/21/28/30, obrigações, rejeição de 30 na assinatura nova, `dayMarks` 28/30, `durationChoices`, settle 28 dias.

## 7. Harness / screenshots

- Rota `src/app/desafios-visual-preview.tsx` existe, **só em desenvolvimento**; em produção redireciona.
- Sem login Premium e sem harness local nesta rodada → **sem screenshots de harness**.
- Evidência de produção = markers JS + CF SUCCESS + unitários.

## 8. Limitações de auth

- Sem sessão Premium autenticada: não dá para criar contrato 28 end-to-end na UI prod.
- Sem `service_role`: VERIFY SQL e chamada efetiva a `challenge_build_obligations` (accept 28 / reject 30) **não rodaram**.
- RPC/tabelas corretamente revogadas de `anon` → probe público só prova existência + ACL, não o corpo da migração.

## 9. Mudanças de código desta rodada

- **App / UI: nenhuma** (sem hotfix crítico).
- Apenas artefato de validação + atualização documental do item O8.

## Veredito

| Item | Status |
|---|---|
| PR #51 merged em main | **OK** (`600450d`) |
| CF Workers prod SUCCESS | **OK** |
| Bundle utime.app.br com 7/14/21/28 | **OK** (30 só legado) |
| Unitários desafios | **OK** |
| 28 bolinhas (`dayMarks`) | **OK** (código + testes + bundle) |
| Preservação contratos 30 | **OK** no código/SQL committed; UI legado |
| SQL APPLY | **Owner declara aplicado**; agent **não** re-VERIFY |
| E2E assinatura 28 em prod | **Não testado** (auth) |
