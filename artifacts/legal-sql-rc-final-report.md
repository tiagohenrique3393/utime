# §12 Relatório — Finalização legal, SQL e prep RevenueCat

**Branch:** `cursor/legal-sql-rc-final-7c64`  
**Base:** `main` @ `03b6070` (PR #53 mergeada)  
**Data:** 2026-12-09  
**Docs jurídicos:** versão `1.2-draft` — **pendente aprovação jurídica** (não “definitivos”)

## Resumo

Pendências internas fecháveis foram resolvidas sem alterar features/cálculos/UI aprovados, sem inventar CPF/endereço, sem cobrança real e sem SQL em produção.

---

## CONCLUÍDO E VALIDADO

- `/termos` revisado (`1.2-draft`): identificação, conta, Free/Premium anual, pagamentos **não ativos**, cancelamento/reembolso/restore, exclusão, Círculo, desafios sem multa, bem-estar≠médico, versão+data, disclaimer jurídico.
- `/privacidade` auditado vs inventário real (Supabase, CF, Google OAuth, Auth e-mail; RC/Apple/Google como **futuros**); sono/humor sensíveis; bases legais; retenção sem crypto/eliminação sem prova; ranking público; menores; pesquisa de saída; disclaimer.
- `/suporte` + FAQ 1–45 revalidados vs código; mailto `utimesuporte@gmail.com`; acesso Perfil + público; links no cadastro.
- Aceite legal: kinds `terms_acceptance` vs `privacy_acknowledgement`; versão/timestamp; Google flush pós-OAuth sem sobrescrever legado; sem aceites retroativos fictícios (`docs/legal-consent-audit.md`).
- RevenueCat prep: UUID=App User ID, never client-grant, stubs compra/restore/manage, sandbox≠prod, vitalício não rebaixado por cancel/expire.
- Vitalícios Tiago + Francine preservados no SQL/RPC existente (não reescritos destrutivamente).
- Pacotes SQL com **4 artefatos cada** (DIAGNOSE RO → APPLY → VERIFY → ROLLBACK) + ordem em `docs/sql-legal-rc-execution.md`.
- Regressão: `tsc --noEmit` OK · `expo lint` OK · `npm test` 52 unit + SQL suite OK.
- Rotas públicas atuais em prod respondem HTTP 200 (`/termos`, `/privacidade`, `/suporte`, `/excluir-conta`, `/cadastro`) — conteúdo novo após merge/deploy CF.

## PENDENTE DE EXECUÇÃO

- APPLY em produção de `legal-consent.sql` (após DIAGNOSE; autorização owner — O5).
- APPLY em produção de `revenuecat-webhook-prep.sql` (após DIAGNOSE; **sem** conectar webhook — O10).
- DIAGNOSE/VERIFY RO no SQL Editor de prod (sem secrets Supabase neste ambiente de agente).
- Reexecução/confirmção O4 `premium-plan-rpc.sql` + logout/login vitalícios no SQL Editor.
- Deploy Cloudflare Pages do conteúdo `1.2-draft` após merge desta PR.

## PENDENTE DE APROVAÇÃO

- Revisão jurídica formal dos textos (permanecem rascunho / pendente aprovação).
- Promoção de `/termos` e `/privacidade` a “definitivos” (bloqueada até O1).
- Elegibilidade PF / Apple 5.1.1(ix) e Data Safety (O8).

## DEPENDÊNCIA EXTERNA

- O1: CPF/CNPJ/endereço do responsável (não inventados).
- Contas Apple Developer, Google Play, RevenueCat, produto anual, keys, webhook autenticado, sandbox/TestFlight (§16).
- Atendimento operacional da caixa `utimesuporte@gmail.com`.
- Secrets `UTIME_E2E_*` para E2E autenticado.

## NÃO TESTADO

- APPLY/VERIFY SQL em banco de produção (propositalmente não executado).
- E2E auth completo (secrets ausentes; script bloqueia corretamente).
- Compra/restore/manage reais (stubs only; cobrança não ativa).
- Webhook RevenueCat end-to-end (não conectado).
- Conteúdo `1.2-draft` nas páginas prod **antes** do deploy desta branch (prod ainda reflete main pré-merge).

---

## Arquivos principais desta rodada

- `src/lib/legal-docs.ts`, `legal-consent.ts`, `accounts.ts`, `cadastro.tsx`, `_layout.tsx`
- `supabase/DIAGNOSE|VERIFY|ROLLBACK-*-legal-consent*.sql` + `legal-consent.sql`
- `supabase/DIAGNOSE|VERIFY|ROLLBACK-*-revenuecat-webhook-prep*.sql` + `revenuecat-webhook-prep.sql`
- `docs/sql-legal-rc-execution.md`, `legal-consent-audit.md`, `faq-auditoria.md`, `revenuecat-prep.md`, `owner-acoes-manuais.md`
- `artifacts/legal-sql-rc-final-report.md`

## PR / Merge

- Branch pushada: `cursor/legal-sql-rc-final-7c64`
- Criação automática de PR via `gh` **bloqueada** (token read-only / 403). Abrir manualmente:
  https://github.com/tiagohenrique3393/utime/pull/new/cursor/legal-sql-rc-final-7c64
- Merge é seguro do ponto de vista de produto: docs continuam **pendente aprovação** / draft; sem cobrança; sem SQL prod aplicado pelo agente. Após merge, validar CF Pages com `1.2-draft`.
