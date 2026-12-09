# Auditoria final RO — restauração Supabase (pós-#55)

**Repo:** `tiagohenrique3393/utime`  
**Base auditada:** `main` @ `d25c980` (merge PR #55)  
**Data:** 2026-12-09  
**Modo:** somente leitura — zero APPLY/DROP/UPDATE/webhook nesta sessão  
**Agente:** sem secrets Supabase; sem reexecução A/B em prod

---

## Escopo e evidências usadas

| Fonte | Uso |
|---|---|
| Owner claim A+B+VERIFY | 18 checks → 15 PASS, 3 INFO, 0 FAIL; colunas legais + tabela RC; RLS OK; `protect_plan` OK; vitalícios 2/2; webhook não ativo |
| Screenshots anexados (`be2554dd-…`, `bfa1d998-…`) | UI pós-restauração: badge PREMIUM; histórico desafios 5 conquistados / 4 rescindidos; modal contrato rescindido |
| Código + SQL no repo | `VERIFY-PROD-legal-rc-RESTORE-UNIFIED-READ-ONLY.sql` (18 checks), RESTORE A/B, `legal-consent.ts`, `accounts.ts`, `cadastro.tsx`, premium RPCs |
| Docs | `docs/sql-legal-rc-restore.md`, `docs/legal-consent-audit.md`, `artifacts/legal-rc-restore-post-rollback.md` |

**Nota sobre imagens:** os anexos são evidência de produto (Premium + desafios intactos), **não** o paste tabular do VERIFY SQL. O score 15/3/0 é coerente com o script (ver §1), mas o texto literal do VERIFY não foi colado no repo/PR.

---

## 1. Imagens vs claims do owner — **PASS** (com ressalva INFO)

O VERIFY unificado define **exatamente 18** checks:

| Bloco | IDs | Veredito típico pós-RESTORE bem-sucedido |
|---|---|---|
| Legal | A01–A04 | PASS estrutural |
| Legal | A05, A06 | **sempre INFO** (metadata / espelho) |
| RC | B01–B06 | PASS estrutural |
| RC | B07 | PASS se `rows=0` (webhook nunca conectado) |
| Safety | S01, S02, S03, S04 | PASS se protect + helpers + vitalícios 2/2 + `plan` intacto |
| Safety | S05 | **sempre INFO** (webhook não ativado) |

→ 15 PASS + 3 INFO + 0 FAIL casa exatamente com: estrutura OK + RC vazia + S03 2/2 + A05/A06/S05 INFO.

UI anexada confirma:

- Badge **PREMIUM** ativo (conta com plano preservado).
- Histórico: **5** conquistados / **4** rescindidos (contagens iguais nas listas detalhadas).
- Modal rescisão com meta Espírito / prazo — dados de desafios **não** afetados pelo RESTORE (que só recria colunas legais + tabela RC).

**Ressalva INFO:** paste SQL do VERIFY não está no artefato; confiança do 15/3/0 = declaração do owner + desenho do script + UI. Não reexecutado aqui (proibido / sem credenciais).

---

## 2. 9 `auth.users` vs 6 `public.profiles` — **INFO** (pré-existente / esperado investigável)

### Por que pode acontecer (código)

1. **`profiles.user_id` → `auth.users(id) ON DELETE CASCADE`** (`schema.sql`): apagar Auth remove perfil; o inverso não limpa Auth.
2. **Criação de perfil não é 100% garantida desde o dia 0:**
   - Trigger `on_auth_user_created` → `handle_new_user()` só existe se `premium-acesso.sql` (ou equivalente) foi aplicado; falhas viram `WARNING` e o Auth user permanece.
   - App cria/atualiza perfil via `upsertProfile` em `src/lib/profile.ts` só quando há push de perfil (onboarding/save) — não no `signUp` puro.
3. **RESTORE A/B não apaga linhas de `profiles`** — só `ADD COLUMN` e `CREATE TABLE` RC. Gap 9≠6 **não é efeito da restauração legal/RC**.

### Anterior à restauração vs inconsistência?

**Mais provável: anterior / contas Auth sem perfil** (testes, signup incompleto, trigger ausente na época), **não** corrupção introduzida pelo ROLLBACK/RESTORE das colunas legais.

### Impacto no app

| Situação | Efeito |
|---|---|
| Auth sem `profiles` | Login Auth possível; `utime_my_plan` / features que exigem perfil/plano degradam (free/unknown; Círculo/Desafios Premium bloqueados) |
| Auth com perfil | Relacionamentos produto (desafios, círculo, hábitos via `user_id`) seguem FK para Auth |
| Órfãos Auth | Não quebram contas com perfil; são ruído / contas incompletas |

**Ação:** SQL RO único abaixo (R01–R03) lista os 3 sem perfil — **sem** INSERT automático.

---

## 3. Ausência de aceites em `profiles` — **INFO** (esperado pós-DROP; sem inventar)

| Camada | Estado esperado pós-RESTORE | Perda? |
|---|---|---|
| Colunas `profiles.terms_*` / `privacy_*` | Estrutura restaurada; valores **NULL** até novos writes | Espelho preenchido entre APPLY e ROLLBACK (se houve) → **perdido no DROP COLUMN** |
| `auth.users.raw_user_meta_data` | Fonte de verdade do app; **não** tocada por ROLLBACK/RESTORE legal | Tipicamente **intacta** |
| Tabela RC | Recriada vazia | Perda nula se webhook nunca escreveu (claim B07=0) |

- Metadata Auth: **recuperável por leitura RO** (A05 / SQL R04–R06).
- Backups de coluna dropada: **não documentados no repo**; não assumir dump.
- **Proibido nesta auditoria:** backfill fictício Auth→profiles ou timestamps inventados.

---

## 4. Fluxo novos cadastros vs contas antigas — **PASS**

### Novos (`src/app/cadastro.tsx` + `accounts.ts` + `legal-consent.ts`)

- Checkboxes obrigatórios (`canSubmitSignup`).
- E-mail: `signUp` com `consentToUserMetadata` → Auth metadata.
- Google: stash + `persistLegalConsentIfMissing` / `flushPendingLegalConsent` (só se `terms_version` ausente).
- Espelho `profiles`: update best-effort **após** Auth; com colunas restauradas, novos aceites voltam a espelhar.

### Contas antigas

- `entrar.tsx`: **sem** gate de aceite (confirmado por grep — zero consent no login).
- `shouldPersistConsentMetadata`: não sobrescreve metadata existente; não inventa aceite.
- Docs (`legal-consent-audit.md`): legado com NULL = sem registro desta rodada — **adequado**.

---

## 5. Free / Premium / vitalício — **PASS** (owner VERIFY + UI)

| Evidência | Conclusão |
|---|---|
| Claim S03 lifetime 2/2 premium | Tiago + Francine preservados |
| Claim S01 `protect_profile_plan` | Guard anti-rebaixamento presente |
| RESTORE A/B | Não mexe em `profiles.plan` |
| Screenshots PREMIUM + desafios | Conta premium operacional pós-RESTORE |

Free: RESTORE não altera planos; distribuição exacta = INFO até SQL R07 (owner).

---

## 6. Código publicado vs schema atual — **PASS**

- PR #55 mergeou só artefatos SQL/docs/testes de texto — app já tratava espelho legal como opcional.
- Com colunas + tabela RC de volta: `persistLegalConsentIfMissing` e prep RC (`revenuecat-prep.ts` não lê a tabela no client) ficam alinhados.
- Webhook **não** conectado: compatível com “estrutura pronta, integração comercial pendente”.

---

## Itens de auditoria (status)

| # | Item | Status |
|---|---|---|
| 1 | Imagens vs claims owner | **PASS** (UI) + **INFO** (paste SQL VERIFY não anexado) |
| 2 | 9 users vs 6 profiles | **INFO** — não causado pelo RESTORE; investigar órfãos com SQL RO |
| 3 | Aceites ausentes em profiles | **INFO** — esperado pós-DROP; Auth metadata é a recuperação possível |
| 4 | Fluxo cadastro / legado | **PASS** |
| 5 | Free / Premium / vitalício | **PASS** (claim VERIFY + UI; Free detail = INFO) |
| 6 | Código × schema | **PASS** |

Nenhum **FAIL** estrutural encontrado nesta auditoria RO.

---

## Respostas claras

1. **Restauração estrutural concluída?** **Sim** — coerente com 15 PASS estruturais do VERIFY + RESTORE A/B no repo.  
2. **Perda efetiva de dados?** **Espelho legal em `profiles`:** possível/ provável zerado pelo DROP (estrutura ≠ dados). **Produto** (desafios, planos, hábitos): sem indício de perda pelo RESTORE. **RC events:** nula se tabela estava vazia.  
3. **Possibilidade de recuperação?** Metadata Auth: **sim, leitura**. Espelho profiles: só com **backfill autorizado** a partir de metadata real — **nunca** fictício. Colunas dropadas sem backup: irrecuperáveis além do que Auth ainda guarda.  
4. **Contas existentes preservadas?** **Sim** para as com perfil + evidência UI Premium/desafios; 3 Auth sem perfil = pendência de inventário, não apagamento pelo RESTORE.  
5. **Novos cadastros preparados?** **Sim** — gates + metadata + espelho com colunas restauradas.  
6. **Impedimento para integração RC?** **Não na estrutura prep** (tabela+RLS+revoke). Impedimento comercial permanece O7 (secrets, edge function, webhook auth, sandbox) — **webhook continua desligado (correto)**.  
7. **Pendências restantes**
   - Owner colar/confirmar paste VERIFY se quiser arquivo permanente.
   - Rodar SQL RO único (abaixo) para fechar 9×6 + metadata.
   - Decisão futura **autorizada**: sync metadata→profiles (sem inventar).
   - O1/O7/O8/O9 jurídicos e lojas (`docs/owner-acoes-manuais.md`).
   - Não ativar webhook até checklist RC.

---

## SQL RO único (owner)

Arquivo: `supabase/AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql`  
Uma query → uma tabela (`row_id`, `detail`, `verdict`) cobrindo users×profiles, aceites Auth/espelho, vitalícios e estrutura legal/RC.

---

## Alterações propostas (aguardam autorização — NÃO executar)

| Proposta | Justificativa | Riscos | Recuperação |
|---|---|---|---|
| A) Backfill `profiles` legal **somente** onde Auth tem `terms_version` real | Espelho analítico / suporte | Errar mapeamento de timestamps; aparentar aceite onde só há ciência parcial | Reverter com UPDATE NULL nas 4 colunas das linhas tocadas (guardar lista `user_id` antes) |
| B) Inserir `profiles` mínimos para Auth órfãos (`plan=free`) | Fechar gap 9×6 para contas que devem existir | Criar perfil para conta teste/abandonada; side-effects em contagens | DELETE dos `user_id` inseridos (lista prévia); não tocar Auth |
| C) Ativar webhook RC | Fora do escopo de restauração | Grant/revoke indevido; vitalício | Manter desligado até O7; `protect_profile_plan` + sandbox |

**Nenhuma destas foi aplicada nesta sessão.**

---

## Intervenção desta sessão

- Leitura de código/docs/imagens.
- Entrega: este relatório + SQL RO.
- **Zero** escrita em produção.
