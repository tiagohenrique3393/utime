# UTime — Auditoria pré-lançamento DEFINITIVA (encerramento)

**Repo:** `tiagohenrique3393/utime`  
**Base original:** `main` tip `eadfd60` (merge #56; inclui #55 + RESTORE legal/RC)  
**Branch desta entrega:** `cursor/auditoria-pre-lancamento-definitiva-eae6`  
**Merge:** PR [#57](https://github.com/tiagohenrique3393/utime/pull/57) → `main` @ `371f060` (head `0711905`, 2026-12-09T02:17:59Z)  
**Data:** 2026-12-09  
**Modo:** zero DROP/TRUNCATE/DELETE/CASCADE/migração auto em prod; zero webhook; zero aceites fictícios; zero testes em Tiago/Francine; visual preservado.

### Pós-merge (agente)

| Item | Evidência |
|---|---|
| CI branch #57 | Workers Builds preview **SUCCESS** (`f725ca38-…`) |
| Merge | `gh pr merge 57 --merge` → state **MERGED**, tip `371f060` |
| CF prod `main` | Workers Builds **SUCCESS** (`0159eaf1-…` em `371f060`) |
| SQL AUDIT RO | revalidado: zero INSERT/UPDATE/DELETE/DROP/ALTER/CREATE/GRANT/REVOKE |
| Docs stale | `docs/sql-legal-rc-restore.md` + `artifacts/suporte-legal-revenuecat-report.md` alinhados ao claim RESTORE |

---

## 0. Entrega imediata — SQL inventário READ-ONLY (owner)

**Arquivo:** `supabase/AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql`  
**Confirmação:** **READ ONLY** — apenas `SELECT` / CTEs. Sem `INSERT`/`UPDATE`/`DELETE`/`DROP`/`TRUNCATE`/`ALTER`/`CREATE`/`GRANT`/`REVOKE`. Sem side effects. Uma query → tabela `row_id | detail | verdict` (R01–R10).

### Conteúdo integral (blocos R01–R10)

```sql
-- UTime | AUDITORIA READ-ONLY — users × profiles × aceites × vitalícios
-- Uma única query → uma única tabela de resultados.
-- NÃO altera dados. NÃO muda RLS/funções/triggers. NÃO ativa webhook.
-- Cole no SQL Editor de produção quando o owner precisar confirmar os INFO
-- (9 auth.users vs 6 profiles, metadata de aceite, planos).
--
-- Interpretação rápida:
--   R01–R03 = inventário / órfãos
--   R04–R06 = aceites (Auth = fonte; profiles = espelho)
--   R07–R09 = planos / vitalícios
--   R10     = estrutura legal + RC (pós-RESTORE)

with
auth_base as (
  select
    u.id as user_id,
    lower(btrim(u.email)) as email,
    u.created_at as auth_created_at,
    u.last_sign_in_at,
    u.email_confirmed_at is not null as email_confirmed,
    nullif(btrim(u.raw_user_meta_data->>'terms_version'), '') as meta_terms_version,
    nullif(btrim(u.raw_user_meta_data->>'privacy_version'), '') as meta_privacy_version,
    nullif(btrim(u.raw_user_meta_data->>'terms_accepted_at'), '') as meta_terms_accepted_at,
    nullif(btrim(u.raw_user_meta_data->>'privacy_acknowledged_at'), '') as meta_privacy_acknowledged_at,
    nullif(btrim(u.raw_user_meta_data->>'terms_record_kind'), '') as meta_terms_kind,
    nullif(btrim(u.raw_user_meta_data->>'privacy_record_kind'), '') as meta_privacy_kind
  from auth.users u
),
lifetime_emails as (
  select unnest(array[
    'thsouza00793@gmail.com',
    'francinegodinhodossantos@gmail.com'
  ]::text[]) as email
),
joined as (
  select
    a.user_id,
    a.email,
    a.auth_created_at,
    a.last_sign_in_at,
    a.email_confirmed,
    (p.user_id is not null) as has_profile,
    p.plan as profile_plan,
    nullif(btrim(p.first_name), '') as first_name,
    p.onboarding_completed,
    p.terms_version as profile_terms_version,
    p.privacy_version as profile_privacy_version,
    p.terms_accepted_at as profile_terms_accepted_at,
    p.privacy_acknowledged_at as profile_privacy_acknowledged_at,
    a.meta_terms_version,
    a.meta_privacy_version,
    a.meta_terms_accepted_at,
    a.meta_privacy_acknowledged_at,
    a.meta_terms_kind,
    a.meta_privacy_kind,
    (a.email in (select email from lifetime_emails)) as is_lifetime_email
  from auth_base a
  left join public.profiles p on p.user_id = a.user_id
),
legal_cols as (
  select count(*)::int as n
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'profiles'
    and c.column_name in (
      'terms_version', 'privacy_version',
      'terms_accepted_at', 'privacy_acknowledged_at'
    )
),
rc_exists as (
  select to_regclass('public.revenuecat_webhook_events') is not null as ok
),
rc_rows as (
  select
    case
      when to_regclass('public.revenuecat_webhook_events') is null then null
      else (select count(*)::int from public.revenuecat_webhook_events)
    end as n
),
protect_fn as (
  select to_regprocedure('public.protect_profile_plan()') is not null as ok
)
select * from (
  -- —— Inventário ——
  select
    'R01_counts'::text as row_id,
    format(
      'auth_users=%s profiles=%s orphan_auth_no_profile=%s profiles_without_auth=%s',
      (select count(*) from auth_base),
      (select count(*) from public.profiles),
      (select count(*) from joined where not has_profile),
      (
        select count(*)
        from public.profiles p
        where not exists (select 1 from auth.users u where u.id = p.user_id)
      )
    )::text as detail,
    'INFO'::text as verdict
  union all
  select
    'R02_orphan_auth_users',
    coalesce(
      (
        select string_agg(
          format(
            '%s|created=%s|confirmed=%s|last_signin=%s|meta_terms=%s',
            coalesce(j.email, j.user_id::text),
            j.auth_created_at::date,
            j.email_confirmed,
            coalesce(j.last_sign_in_at::date::text, 'never'),
            coalesce(j.meta_terms_version, 'null')
          ),
          ' || '
          order by j.auth_created_at
        )
        from joined j
        where not j.has_profile
      ),
      '(nenhum)'
    ),
    case
      when (select count(*) from joined where not has_profile) = 0 then 'PASS'
      else 'INFO'
    end
  union all
  select
    'R03_profiles_overview',
    coalesce(
      (
        select string_agg(
          format(
            '%s|plan=%s|onboarding=%s|profile_terms=%s|meta_terms=%s|lifetime=%s',
            coalesce(j.email, j.user_id::text),
            coalesce(j.profile_plan, 'null'),
            coalesce(j.onboarding_completed::text, 'null'),
            coalesce(j.profile_terms_version, 'null'),
            coalesce(j.meta_terms_version, 'null'),
            j.is_lifetime_email
          ),
          ' || '
          order by j.email
        )
        from joined j
        where j.has_profile
      ),
      '(nenhum)'
    ),
    'INFO'
  -- —— Aceites ——
  union all
  select
    'R04_auth_metadata_consent',
    format(
      'users_with_meta_terms=%s / total_auth=%s | users_with_meta_privacy=%s',
      (select count(*) from joined where meta_terms_version is not null),
      (select count(*) from joined),
      (select count(*) from joined where meta_privacy_version is not null)
    ),
    'INFO'
  union all
  select
    'R05_profiles_mirror_consent',
    format(
      'profiles_with_any_legal_mirror=%s / profiles=%s (pós-DROP espera 0 até novos espelhos; NÃO inventar backfill)',
      (
        select count(*)
        from public.profiles p
        where p.terms_version is not null
           or p.privacy_version is not null
           or p.terms_accepted_at is not null
           or p.privacy_acknowledged_at is not null
      ),
      (select count(*) from public.profiles)
    ),
    'INFO'
  union all
  select
    'R06_meta_without_mirror',
    format(
      'auth_has_terms_but_profile_mirror_null=%s (recuperável via metadata→espelho só com autorização; zero fictício)',
      (
        select count(*)
        from joined j
        where j.has_profile
          and j.meta_terms_version is not null
          and j.profile_terms_version is null
      )
    ),
    'INFO'
  -- —— Planos / vitalícios ——
  union all
  select
    'R07_plan_distribution',
    format(
      'premium=%s free=%s null_or_other=%s',
      (select count(*) from public.profiles where plan = 'premium'),
      (select count(*) from public.profiles where plan = 'free'),
      (select count(*) from public.profiles where plan is distinct from 'premium' and plan is distinct from 'free')
    ),
    'INFO'
  union all
  select
    'R08_lifetime_tiago_francine',
    format(
      'lifetime_emails_in_auth=%s | with_profile=%s | premium=%s (esperado 2/2/2 se ambas ativas)',
      (select count(*) from joined where is_lifetime_email),
      (select count(*) from joined where is_lifetime_email and has_profile),
      (select count(*) from joined where is_lifetime_email and profile_plan = 'premium')
    ),
    case
      when (select count(*) from joined where is_lifetime_email) = 0 then 'WARN'
      when (select count(*) from joined where is_lifetime_email and profile_plan = 'premium')
         = (select count(*) from joined where is_lifetime_email)
        then 'PASS'
      else 'FAIL'
    end
  union all
  select
    'R09_protect_profile_plan',
    format('protect_profile_plan present=%s', (select ok::text from protect_fn)),
    case when (select ok from protect_fn) then 'PASS' else 'FAIL' end
  -- —— Estrutura pós-RESTORE ——
  union all
  select
    'R10_structure_legal_rc',
    format(
      'legal_cols=%s/4 | rc_table=%s | rc_rows=%s | (webhook NÃO avaliado aqui)',
      (select n from legal_cols),
      (select ok::text from rc_exists),
      coalesce((select n::text from rc_rows), 'n/a')
    ),
    case
      when (select n from legal_cols) = 4
       and (select ok from rc_exists)
        then 'PASS'
      else 'FAIL'
    end
) q
order by row_id;
```

**Aguardando paste do owner.** Enquanto isso, demais auditorias abaixo foram executadas sem inventário prod.

---

## 1. Integridade Auth × profiles × domínio produto

| Domínio | Preservado | Perdido | Recuperável | Indeterminado |
|---|---|---|---|---|
| `auth.users` | Sim (RESTORE não toca Auth) | — | — | Órfãos sem perfil (claim 9×6) → **M1** |
| `profiles` (6 com conta) | Sim (plan/onboarding/desafios UI) | — | — | Distribuição Free exacta → R07 |
| Espelho legal `profiles` | **Estrutura** 4 cols | Valores tipicamente NULL pós-DROP | Via Auth metadata **só com auth** | Contagens R04–R06 |
| Metadata Auth consent | Tipicamente intacta | — | Leitura RO | R04 |
| Hábitos / day logs / relevance | Schema+RLS no repo; unit OK | Sem indício RESTORE | — | Contagens prod |
| Hidratação | Schema RLS own-row; unit OK | — | — | Contagens prod |
| Sono / humor | Opcionais; 0–10; SQL tests OK | — | — | Contagens prod |
| Constância / progresso math | Unitários PASS (meta 70%, excelência 100%, acumulado) | — | — | — |
| Ranking / trajetória / pódios | Client+SQL tests PASS; score0→null rank | — | — | APPLY opcionais históricos |
| Amizades / friends-as-of | Pacote SQL + testes; soft-delete | — | — | Estado APPLY prod |
| Desafios | Código 7/14/21/28 + legado 30; UI histórico intacto (evidência #56) | — | — | **VERIFY/APPLY 28 em prod = M2** |
| Consent fluxo novo | Gates cadastro + metadata + espelho best-effort | — | — | — |
| Consent legado | Sem gate forçado no login (adequado) | Espelho NULL | Metadata→espelho autorizado | M1/M12 |

**Backfill legal:** apenas simulação + APPLY comentado em `supabase/SIMULATE-PROD-legal-mirror-backfill-AUTHORIZED-ONLY.sql`. **Não executado.**

---

## 2. O1 / O7 / O8 / O9 e pendências anteriores

| ID | Tema | Resolução nesta rodada |
|---|---|---|
| **O1** | Dados fiscais / endereço nos docs | **BLOCKED externo** — não inventar; rascunho `1.2-draft` permanece |
| **O7** | RevenueCat comercial + webhook | **BLOCKED externo** — prep no repo; webhook **desligado** (correto) |
| **O8** | PF / Apple 5.1.1(ix) / health | **PENDING jurídico** — checklist em `docs/loja-pf-checklist.md` |
| **O9** | Termos/privacidade definitivos | **BLOCKED** até O1 |
| Desafios 28 SQL prod | VERIFY/APPLY | **PENDING owner (M2)** — código merged #51 |
| 9×6 Auth/profiles | Inventário | **PENDING owner (M1)** — SQL RO pronto |
| E2E autenticado | Secrets Free | **BLOCKED** — exit 2 sem `UTIME_E2E_*` |
| Legal APPLY docs stale | Docs diziam “não aplicado” | **Corrigido** → status RESTORE refletido |

Nenhum **FAIL** de código/schema no repo encontrado nesta sessão.

---

## 3. Auditoria Supabase (repo) + CI

| Área | Achado | Status |
|---|---|---|
| Schema base + RLS own-row | `schema.sql` profiles/journey; habits/hydration/sleep/desafios/circle com RLS | **PASS** (estático) |
| RPCs premium / lifetime | `protect_profile_plan`, `utime_my_plan`, lifetime emails | **PASS** (claim VERIFY + SQL tests) |
| Storage avatars | APPLY consolidado + VERIFY RO; policies por pasta `auth.uid()` | **INFO** — M3 VERIFY owner |
| RC webhook prep | Tabela + RLS + revoke; client nunca grant | **PASS** estrutural; webhook off |
| CI/CD migrate DB? | `wrangler.toml` → só `npx expo export --platform web`; sem `.github` workflows SQL; scripts ISO usam postgres **local** | **PASS** — CI **não** auto-aplica SQL prod |
| Triggers destrutivos | APPLY packages sem TRUNCATE/DELETE em massa de dados produto | **PASS** (scan) |

---

## 4. Jornada usuário / Free·Premium / legal·suporte / RC / segurança·perf

| Tema | Evidência | Status |
|---|---|---|
| Cadastro + consent gates | `cadastro.tsx`, `legal-consent.ts` + tests | **PASS** |
| Login sem forçar reaceitação | grep `entrar` | **PASS** |
| Free não eleva no cliente | `clientMayGrantPremium()===false`; stubs compra | **PASS** |
| Premium gates UI | ranking/desafios/progresso via `utime_my_plan` | **PASS** |
| Vitalício | claim S03 2/2 + protect | **PASS** (claim) |
| Suporte `/suporte` | FAQ + mailto oficial | **PASS** |
| Legal pages draft | disclaimer O1 | **PASS** (adequado) / O1 BLOCKED |
| Previews só DEV | `dev-preview.ts` + layout redirect | **PASS** |
| Math progresso/círculo | 52 unit + SQL static | **PASS** |
| Segurança client | rejeita `service_role`; sem log de tokens | **PASS** |
| Perf SQL círculo | pacotes anti-hang / LIMIT documentados | **INFO** (sem bench prod) |
| E2E | secrets ausentes | **BLOCKED** |

---

## 5. Testes executados nesta sessão

| Comando | Resultado |
|---|---|
| `npm run typecheck` | **PASS** (exit 0) |
| `npm run lint` | **PASS** (exit 0) |
| `npm test` (52 unit + 30 SQL static) | **PASS** (exit 0) |
| Novo: `audit-prod-inventory-sql.test.mjs` | incluído na suíte SQL |
| `npm run e2e:auth` | **BLOCKED** exit 2 (sem secrets Free) |

**Sem alteração visual.** Correções: docs de status + lista owner + simulação backfill + teste estático AUDIT. Sem PR de bugfix de UI.

---

## 6. Lista ÚNICA ações manuais owner (ordem)

Ver `docs/owner-acoes-manuais.md` — **M1→M12**. Resumo:

1. **M1** Colar AUDIT R01–R10 e devolver resultados  
2. **M2** VERIFY (e se preciso APPLY autorizado) desafios 28  
3. **M3** VERIFY avatars / Advisor  
4. **M4** Revalidar `premium-plan-rpc` se dúvida  
5. **M5** Conta Free E2E + secrets  
6. **M6** Caixa suporte  
7. **M7–M9** O1 → O9 → O8 (jurídico/lojas)  
8. **M10–M11** O7 + checklist lojas (webhook off até pronto)  
9. **M12** Decisão backfill legal (só após M1; zero fictício)

---

## §19 — Tabela de vereditos

| ID | Item | Veredito |
|---|---|---|
| A01 | SQL A/B RESTORE + VERIFY unificado (claim owner) | **PASS** |
| A02 | CF deploy / tip main pós-#55/#56/#57 | **PASS** (CF prod SUCCESS em `371f060`) |
| A03 | Vitalícios 2/2 (claim) | **PASS** |
| A04 | Estrutura RC prep; webhook off | **PASS** |
| A05 | AUDIT R01–R10 no repo + RO confirmado | **PASS** |
| A06 | Paste resultados inventário prod | **PENDING** |
| A07 | Auth×profiles 9×6 | **INFO** / **PENDING** M1 |
| A08 | Espelho legal NULL pós-DROP | **INFO** |
| A09 | Fluxo cadastro / legado consent | **PASS** |
| A10 | Hábitos / hidratação / sono-humor (código+tests) | **PASS** |
| A11 | Constância / math progresso | **PASS** |
| A12 | Ranking / trajetória / amizades (código+tests) | **PASS** |
| A13 | Desafios 28 código | **PASS** |
| A14 | Desafios 28 SQL prod VERIFY | **PENDING** M2 |
| A15 | Free/Premium client-grant bloqueado | **PASS** |
| A16 | Legal draft + suporte | **PASS** |
| A17 | O1 dados fiscais | **BLOCKED** |
| A18 | O7 RevenueCat comercial | **BLOCKED** |
| A19 | O8 elegibilidade PF/Apple | **PENDING** |
| A20 | O9 docs definitivos | **BLOCKED** |
| A21 | CI não migra SQL prod | **PASS** |
| A22 | tsc / lint / unit+sql | **PASS** |
| A23 | E2E autenticado | **BLOCKED** |
| A24 | Backfill legal | **PENDING** autorização (simulação pronta) |
| A25 | Visual aprovado preservado | **PASS** |
| A26 | Segurança (anon only / sem tokens em log) | **PASS** |

### Totais §19

| Veredito | Qtd |
|---|---|
| **PASS** | 16 |
| **INFO** | 2 |
| **PENDING** | 5 |
| **BLOCKED** | 4 |
| **FAIL** | **0** |

---

## §20 — Critérios de encerramento

| Critério | Met? |
|---|---|
| Sem FAIL estrutural de código/schema nesta auditoria | **Sim** |
| SQL inventário RO entregue integral ao owner | **Sim** (acima + arquivo) |
| Demais auditorias independentes de inventário prod executadas | **Sim** |
| O1/O7/O8/O9: solucionável corrigido; externo documentado | **Sim** (externos BLOCKED/PENDING) |
| Lista única owner ordenada | **Sim** (`docs/owner-acoes-manuais.md`) |
| CI confirmado sem auto-migrate SQL | **Sim** |
| Zero alteração prod / zero webhook / zero fictício | **Sim** |
| Testes locais verdes; E2E bloqueado só por secrets | **Sim** |
| Encerramento auditoria pré-lançamento **desta rodada** | **Sim** — reabre só com paste M1/M2 ou autorização ALTER |

**Pronto para owner:** colar M1 (obrigatório para fechar INFO de inventário) e M2 (desafios 28). Comercial/jurídico permanece nos BLOCKED externos até O1/O7/O8/O9.
