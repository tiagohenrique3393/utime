# UTime — Auditoria pré-lançamento · FINALIZAÇÃO (pós PR #59)

**Repo:** `tiagohenrique3393/utime`  
**Tip `main` confirmado:** `005adf52468afdddf3bafc36864e982b10cd893a` (merge PR #59)  
**CF prod:** Workers Builds **SUCCESS** (`Workers Builds: utime`, completed `2026-12-09T02:47:43Z`)  
**Branch desta entrega:** `cursor/auditoria-pre-rc-finalizacao-7c64`  
**Data:** 2026-12-09  
**Modo:** zero DROP/TRUNCATE/DELETE/CASCADE em prod; zero APPLY; zero webhook; zero aceites/O1 inventados; zero alteração visual/regras; sem declarar teste não executado como PASS.

**Já fechados e NÃO reabertos nesta rodada:** M1, M4, M12 (R01–R10 / vitalícios / backfill N/A).

---

## 0. Pré-condições

| Check | Evidência | Status |
|---|---|---|
| Tip `main` | `git fetch origin main` + `git rev-parse origin/main` → `005adf5…` | **PASS** |
| PR #59 | MERGED `2026-12-09T02:44:50Z` (head auditoria R01–R10) | **PASS** |
| CF SUCCESS | `check-runs` no tip: `Workers Builds: utime` → `conclusion=success` | **PASS** |
| Secrets E2E | `UTIME_E2E_*` **ausentes** neste ambiente | **INFO** (E2E bloqueado) |

---

## 1. M2 — Desafios 7/14/21/28 · 28 bolinhas · legado 30

### Camadas validadas (repo)

| Camada | Evidência | Status |
|---|---|---|
| FE seleção | `CHALLENGE_DURATIONS=[7,14,21,28]`; `durationChoices`; UI chips | **PASS** |
| FE bolinhas | `dayMarks(…,28)` → length 28; legado 30 → 30 | **PASS** (unit) |
| FE vencimento/conclusão/rescisão | `settleContract`: miss→rescind; `today>endsOn`→conclude; D28 não conclui antes da meia-noite | **PASS** (unit) |
| FE legado 30 | `isStoredChallengeDuration(30)`; assinatura nova rejeita 30; replace força nova duração | **PASS** |
| BE API | draft/sign só novas; parse ativo/histórico via stored | **PASS** (estático+unit) |
| DB fonte | `desafios.sql`: contracts `(7,14,21,28,30)`; drafts `(7,14,21,28)`; `challenge_build_obligations` só 7/14/21/28; settle rescind/conclude | **PASS** |
| Migração | `APPLY-PROD-desafios-duracao-28.sql` (não destrutivo; preserva contratos 30; limpa draft 30) | **PASS** (artefato; **não** APPLY nesta sessão) |
| VERIFY original | `VERIFY-PROD-desafios-duracao-28-READ-ONLY.sql` (6 selects) | **PASS** (no repo) |
| VERIFY unificado | `VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql` D01–D06 | **PASS** (artefato RO) |
| Prod constraint | paste owner ainda **não** evidenciado nesta sessão | **PENDING** owner |

**M2 veredito:** código/schema/VERIFY **PASS** · estado prod **PENDING** (owner cole SQL abaixo). **Não APPLY.**

### SQL RO integral — M2 (D01–D06)

Arquivo: `supabase/VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql`

```sql
-- UTime | VERIFY READ-ONLY UNIFICADO — desafios duração 28 (+ legado 30)
-- NÃO altera dados. Sem DDL/DML de escrita.
-- Uma query → row_id | detail | verdict (paste único para M2).
-- Esperado pós-APPLY: D01–D05 PASS; migration row presente.
-- Se D01/D02 FAIL → APPLY `APPLY-PROD-desafios-duracao-28.sql` só com autorização.

with
contracts_ck as (
  select pg_get_constraintdef(oid) as def
  from pg_constraint
  where conrelid = 'public.challenge_contracts'::regclass
    and conname = 'challenge_contracts_duration'
  limit 1
),
drafts_ck as (
  select pg_get_constraintdef(oid) as def
  from pg_constraint
  where conrelid = 'public.challenge_drafts'::regclass
    and conname = 'challenge_drafts_duration'
  limit 1
),
fn_bits as (
  select
    case
      when to_regprocedure('public.challenge_build_obligations(date,integer,jsonb)') is null
        then null
      else pg_get_functiondef('public.challenge_build_obligations(date,integer,jsonb)'::regprocedure)
    end as def
),
contract_counts as (
  select
    count(*) filter (where duration_days = 30)::int as n30,
    count(*) filter (where duration_days = 28)::int as n28,
    count(*) filter (where duration_days not in (7, 14, 21, 28, 30))::int as n_invalid
  from public.challenge_contracts
),
draft_counts as (
  select
    count(*) filter (where duration_days = 30)::int as n30,
    count(*) filter (where duration_days = 28)::int as n28
  from public.challenge_drafts
),
migration as (
  select id, applied_at
  from public.utime_schema_migrations
  where id = 'desafios-duracao-28-2026-12-07'
  limit 1
)
select * from (
  select
    'D01_contracts_constraint'::text as row_id,
    coalesce((select def from contracts_ck), '(ausente)')::text as detail,
    case
      when (select def from contracts_ck) is null then 'FAIL'
      when (select def from contracts_ck) like '%28%'
       and (select def from contracts_ck) like '%30%'
        then 'PASS'
      else 'FAIL'
    end::text as verdict
  union all
  select
    'D02_drafts_constraint',
    coalesce((select def from drafts_ck), '(ausente)'),
    case
      when (select def from drafts_ck) is null then 'FAIL'
      when (select def from drafts_ck) like '%28%'
       and (select def from drafts_ck) not like '%30%'
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'D03_build_obligations_fn',
    format(
      'present=%s rejects_outside_new=%s message_28=%s message_still_30=%s',
      ((select def from fn_bits) is not null),
      coalesce((select def from fn_bits) like '%duration_days not in (7, 14, 21, 28)%', false),
      coalesce((select def from fn_bits) like '%7, 14, 21 ou 28 dias%', false),
      coalesce((select def from fn_bits) like '%ou 30 dias%', false)
    ),
    case
      when (select def from fn_bits) is null then 'FAIL'
      when (select def from fn_bits) like '%duration_days not in (7, 14, 21, 28)%'
       and (select def from fn_bits) like '%7, 14, 21 ou 28 dias%'
       and (select def from fn_bits) not like '%ou 30 dias%'
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'D04_contract_counts',
    format(
      'contracts_30=%s contracts_28=%s contracts_invalid=%s (legado 30 OK se >0)',
      (select n30 from contract_counts),
      (select n28 from contract_counts),
      (select n_invalid from contract_counts)
    ),
    case when (select n_invalid from contract_counts) = 0 then 'PASS' else 'FAIL' end
  union all
  select
    'D05_draft_counts',
    format(
      'drafts_still_30=%s drafts_28=%s (esperado drafts_still_30=0 pós-APPLY)',
      (select n30 from draft_counts),
      (select n28 from draft_counts)
    ),
    case when (select n30 from draft_counts) = 0 then 'PASS' else 'FAIL' end
  union all
  select
    'D06_migration_marker',
    format(
      'id=%s applied_at=%s',
      coalesce((select id from migration), '(ausente)'),
      coalesce((select applied_at::text from migration), 'n/a')
    ),
    case when (select id from migration) is not null then 'PASS' else 'FAIL' end
) q
order by row_id;
```

Se D01/D02/D03/D06 FAIL → owner autoriza APPLY `APPLY-PROD-desafios-duracao-28.sql` (fora desta auditoria).

---

## 2. M3 — Avatars (bucket / CRUD / RLS / Advisors)

| Tema | Evidência | Status |
|---|---|---|
| Coluna + constraint path | `profiles.avatar_path` + `profiles_avatar_path_format` (APPLY consolidado) | **PASS** estático |
| Bucket | `avatars` public, `file_size_limit=524288`, mime webp/jpeg/png | **PASS** estático |
| Upload/update/delete own | policies `avatars_insert_own` / `update_own` / `delete_own` pasta `auth.uid()` | **PASS** estático |
| Read público objeto | `avatars_public_read` | **PASS** estático |
| Trigger path | `protect_avatar_path` | **PASS** estático |
| RPC | `circle_avatars` SECURITY DEFINER + auth + limit 200 + membership | **PASS** estático |
| Client | `avatar.ts` / `avatar-store.ts` own-folder; compressão ≤512KB; `avatar.test.ts` | **PASS** |
| Exclusão | list/remove só pasta própria (`avatarFolderAllowed`) | **PASS** (unit) |
| VERIFY V01–V08 | `VERIFY-PROD-avatars-security-READ-ONLY.sql` | **PASS** artefato; **PENDING** paste prod |
| Advisor Dashboard | **não** substituível por SQL (V08 INFO) | **PENDING** owner |

### O que depende explicitamente do painel Advisor (não cobrível só por SQL)

1. **Database Advisors → RLS** — warnings de tabelas sem RLS / policies permissivas demais  
2. **Security Definer Views / Functions** — revisão de `SECURITY DEFINER` além do inventário V05  
3. **Leaked Password Protection** (Auth) — toggle no Dashboard  
4. **Performance Advisors** (índices não usados / queries lentas) — opcional pré-RC  
5. Qualquer alerta novo pós-APPLY avatars que o SQL V01–V08 não enumera por nome

### SQL RO integral — M3 (V01–V08)

Arquivo: `supabase/VERIFY-PROD-avatars-security-READ-ONLY.sql`

```sql
-- UTime | VERIFY READ-ONLY — avatars Storage + RLS + RPC circle_avatars
-- NÃO altera dados / policies / funções. Sem GRANT/REVOKE/DROP/ALTER.
-- Uma query → row_id | detail | verdict.
-- Complementa Advisor do painel Supabase (RLS / Security Definer) — Advisor
-- permanece revisão manual no Dashboard (M3).

with
avatar_col as (
  select count(*)::int as n
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'profiles'
    and c.column_name = 'avatar_path'
),
avatar_ck as (
  select count(*)::int as n
  from pg_constraint
  where conrelid = 'public.profiles'::regclass
    and conname = 'profiles_avatar_path_format'
),
bucket as (
  select
    count(*)::int as n,
    bool_or(public) as is_public,
    max(file_size_limit) as size_limit
  from storage.buckets
  where id = 'avatars'
),
policies as (
  select
    count(*) filter (where policyname = 'avatars_public_read')::int as public_read,
    count(*) filter (where policyname = 'avatars_insert_own')::int as insert_own,
    count(*) filter (where policyname = 'avatars_update_own')::int as update_own,
    count(*) filter (where policyname = 'avatars_delete_own')::int as delete_own,
    count(*)::int as avatar_policy_total
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and (
      policyname ilike '%avatar%'
      or coalesce(qual::text, '') ilike '%avatars%'
      or coalesce(with_check::text, '') ilike '%avatars%'
    )
),
rpc as (
  select
    count(*)::int as n,
    bool_or(p.prosecdef) as security_definer
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'circle_avatars'
),
protect_avatar as (
  select to_regprocedure('public.protect_avatar_path()') is not null as ok
),
protect_plan as (
  select to_regprocedure('public.protect_profile_plan()') is not null as ok
)
select * from (
  select
    'V01_avatar_path_column'::text as row_id,
    format('profiles.avatar_path present=%s', (select n from avatar_col))::text as detail,
    case when (select n from avatar_col) = 1 then 'PASS' else 'FAIL' end::text as verdict
  union all
  select
    'V02_avatar_path_constraint',
    format('profiles_avatar_path_format present=%s', (select n from avatar_ck)),
    case when (select n from avatar_ck) >= 1 then 'PASS' else 'FAIL' end
  union all
  select
    'V03_avatars_bucket',
    format(
      'bucket=%s public=%s size_limit=%s (esperado public=true size<=524288)',
      (select n from bucket),
      coalesce((select is_public::text from bucket), 'n/a'),
      coalesce((select size_limit::text from bucket), 'n/a')
    ),
    case
      when (select n from bucket) = 1
       and (select is_public from bucket) is true
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'V04_storage_policies',
    format(
      'public_read=%s insert_own=%s update_own=%s delete_own=%s total_avatarish=%s',
      (select public_read from policies),
      (select insert_own from policies),
      (select update_own from policies),
      (select delete_own from policies),
      (select avatar_policy_total from policies)
    ),
    case
      when (select public_read from policies) >= 1
       and (select insert_own from policies) >= 1
       and (select delete_own from policies) >= 1
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'V05_circle_avatars_rpc',
    format(
      'circle_avatars present=%s security_definer=%s',
      (select n from rpc),
      coalesce((select security_definer::text from rpc), 'n/a')
    ),
    case
      when (select n from rpc) >= 1 and (select security_definer from rpc) is true
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'V06_protect_avatar_path',
    format('protect_avatar_path present=%s', (select ok::text from protect_avatar)),
    case when (select ok from protect_avatar) then 'PASS' else 'INFO' end
  union all
  select
    'V07_protect_profile_plan',
    format('protect_profile_plan present=%s (revalidação cruzada R09)', (select ok::text from protect_plan)),
    case when (select ok from protect_plan) then 'PASS' else 'FAIL' end
  union all
  select
    'V08_advisor_manual',
    'Supabase Dashboard → Advisors (RLS / Security Definer / leaked password): revisão manual do owner — esta query não substitui o Advisor',
    'INFO'
) q
order by row_id;
```

**M3 veredito:** estático **PASS** · VERIFY prod + Advisor **PENDING** owner.

---

## 3. M5 — Validação funcional (evidência desta sessão)

| Comando | Resultado | Status |
|---|---|---|
| `npm run typecheck` | exit 0 | **PASS** |
| `npm run lint` | exit 0 | **PASS** |
| `npm test` | 52 unit + 42 SQL static assertions, fail 0 | **PASS** |
| `npm run e2e:auth` | exit 2 — sem `UTIME_E2E_FREE_EMAIL` / `UTIME_E2E_FREE_PASSWORD` | **BLOCKED** (não PASS) |

### Jornada coberta via código + testes existentes (sem login prod)

| Jornada | Evidência |
|---|---|
| Cadastro + consent | `legal-consent.test.ts`, `cadastro.tsx` |
| Login / sessão | `require-session`, `session-user` |
| Hábitos / check-in / home | habit-* / checkin-flow / home-today |
| Hidratação / sono / humor | hydration / sleep / mood / progress-wellbeing |
| Progresso math / charts | progress-math / wellbeing-chart-visual |
| Círculo ranking / trajetória / amigos | circle-* tests + SQL static |
| Desafios 7/14/21/28 + legado | `desafios.test.ts` |
| Premium gates / never client-grant | revenuecat-prep / subscription / progress-access / premium-nav |
| Avatars path/own | `avatar.test.ts` + deletion folder guards |
| Suporte FAQ / mailto | support-faq / support-channel |
| Exclusão conta | account-deletion* |
| CI sem migrate SQL | `wrangler.toml` → só `expo export` |

**M5 veredito:** suite local **PASS** · E2E autenticado **BLOCKED** secrets (nunca contas reais/vitalícias).

---

## 4. M6 — Suporte

| Item | Evidência | Status |
|---|---|---|
| E-mail oficial | `OFFICIAL_SUPPORT_EMAIL = utimesuporte@gmail.com` | **PASS** código |
| FAQ 1–45 + 9 categorias | `support-faq.ts` + tests | **PASS** |
| Rota `/suporte` | pública; FALE CONOSCO / copiar e-mail | **PASS** |
| Perfil → Suporte | `perfil.tsx` link `/suporte` | **PASS** |
| Legal links | termos/privacidade/cadastro apontam suporte | **PASS** |
| DNS Gmail | **N/A** — caixa é Gmail; não exige DNS utime.app.br | **PASS** (clarificado) |
| Confirmação de **recebimento** na caixa | login/atenção do owner — fora do repo | **PENDING** owner (operacional) |

**M6 veredito:** produto **PASS** · recebimento operacional **PENDING** owner (separado de DNS).

---

## 5. M7–M11 — Legal / RC / lojas (sem inventar O1; sem cobrança fake)

| ID | Tema | Status interno | Status externo |
|---|---|---|---|
| **M7** | Docs `/termos` `/privacidade` `1.2-draft` + disclaimer O1 | **PASS** draft adequado | **BLOCKED** O1 (nome civil definitivo, CPF/CNPJ, endereço) — **não inventado** |
| **M8** | Versões definitivas O9 | prep OK | **BLOCKED** até O1 |
| **M9** | O8 PF / Apple 5.1.1(ix) / Data Safety | checklist `loja-pf-checklist.md` | **PENDING** jurídico |
| **M10** | O7 RevenueCat comercial | prep IDs + stubs + webhook **off** + R$ 139,90 ref. | **BLOCKED** comercial — **não** declarado concluído |
| **M11** | Checklist contas/contratos lojas | docs §16 | **BLOCKED**/externo |

---

## 6. Proteção de dados (reafirmação)

| Regra | Cumprimento |
|---|---|
| Sem DROP/DELETE em prod nesta sessão | Sim |
| 3 órfãos Auth | só RO (`AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql`); sem mutate |
| Vitalícios Tiago/Francine | intactos (R08 validado em #59; não retestados destrutivamente) |
| SQL corretivo | só proposta + autorização explícita (APPLY desafios / backfill legal) |
| Webhook RC | permanece desligado |

---

## 7. M1–M12 (quadro final desta rodada)

| ID | Status | Nota |
|---|---|---|
| **M1** | **PASS** / VALIDADO | R01–R10 (#59); não reaberto |
| **M2** | **PENDING** | código PASS; VERIFY prod owner |
| **M3** | **PENDING** | estático PASS; VERIFY+Advisor owner |
| **M4** | **PASS** / VALIDADO | R08/R09; não reaberto |
| **M5** | **PASS** local / **BLOCKED** E2E | evidência tsc/lint/unit; E2E sem secrets |
| **M6** | **PASS** código / **PENDING** caixa | DNS N/A; recebimento = owner |
| **M7** | **PASS** draft / **BLOCKED** O1 | sem inventar dados fiscais |
| **M8** | **BLOCKED** | até O1 |
| **M9** | **PENDING** | O8 jurídico |
| **M10** | **BLOCKED** | O7 comercial; webhook off |
| **M11** | **BLOCKED**/externo | checklist lojas |
| **M12** | **N/A** | R06=0; não reaberto |

### Totais §19 (27 itens; alinhados tip `005adf5`)

| Veredito | Qtd | IDs |
|---|---|---|
| **PASS** | **18** | A01–A03, A08–A15, A17, A19–A21, A24–A25, A27 |
| **INFO** | **4** | A04–A07 (órfãos/consent inventário) |
| **PENDING** | **2** | A16 (M2 prod), A18 (M3 VERIFY+Advisor) |
| **BLOCKED** | **3** | A22 (O1), A23 (O7/O8/O9/lojas), A26 (E2E) |
| **FAIL** | **0** | — |

**Não é 100% comercial.** Auditoria **interna** ao alcance do agente está fechada; RC comercial depende de B+C.

---

## 8. Separação A / B / C

### A — Auditoria interna concluída (agente/repo)

- Tip `005adf5` + CF SUCCESS  
- M1/M4/M12 fechados (#59)  
- M2/M3 artefatos RO + código/schema PASS  
- M5 suite local PASS  
- M6 canal/FAQ/perfil PASS (código)  
- M7 draft legal + M10 prep RC + M11 checklist docs  
- CI não migra SQL; never client-grant; webhook off  
- Zero FAIL estrutural nesta sessão  

### B — Intervenção owner (manual)

1. Colar VERIFY M2 (SQL acima) → se FAIL, autorizar APPLY  
2. Colar VERIFY M3 + abrir Advisor Dashboard (lista §2)  
3. *(Opcional)* classificar 3 órfãos RO — sem DELETE/INSERT  
4. Provisionar conta Free descartável + secrets `UTIME_E2E_*`  
5. Confirmar acesso/atenção da caixa `utimesuporte@gmail.com` (recebimento)  
6. Fornecer O1 (dados fiscais/endereço) para docs definitivos  

### C — RC / Apple / Google (comercial-jurídico)

- Contas Developer / Play / RevenueCat  
- Produto anual + entitlement + offering + preço loja  
- Webhook autenticado + edge + sandbox≠prod (**só quando pronto**)  
- O8 elegibilidade PF / health honesty / Data Safety  
- Textos jurídicos definitivos (pós-O1)  
- Submissão App Store / Play  

---

## 9. Lista ÚNICA — ações manuais (ordem)

1. **M2** — VERIFY unificado D01–D06 (SQL §1); se FAIL → APPLY autorizado  
2. **M3** — VERIFY V01–V08 + Advisor (itens §2)  
3. *(Opcional)* Órfãos — `AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql`  
4. **M5** — secrets E2E Free descartável → `npm run e2e:auth`  
5. **M6** — confirmar recebimento na caixa Gmail  
6. **M7→M8** — O1 → docs definitivos  
7. **M9** — O8 jurídico PF/Apple/Google  
8. **M10–M11** — O7 RC + checklist lojas; webhook **desligado** até pronto  

**Não fazer agora:** backfill legal fictício; ativar webhook; inventar CPF/CNPJ; DELETE Auth órfãos; APPLY sem autorização; testar em vitalícios.

---

## 10. Artefatos

| Arquivo | Função |
|---|---|
| Este relatório | Finalização pós-#59 |
| `docs/owner-acoes-manuais.md` | Lista M1–M12 alinhada tip `005adf5` |
| `supabase/VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql` | M2 |
| `supabase/VERIFY-PROD-avatars-security-READ-ONLY.sql` | M3 |
| `supabase/APPLY-PROD-desafios-duracao-28.sql` | só com auth se VERIFY FAIL |
| `supabase/APPLY-PROD-avatars-CONSOLIDATED.sql` | só se VERIFY avatars FAIL |

**Intervenção prod nesta sessão:** nenhuma.  
**Alteração visual/regras:** nenhuma.  
**Correções de código:** nenhuma (FAIL=0).
