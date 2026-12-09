# §15 Relatório — Suporte, legal e prep RevenueCat

**Branch:** `cursor/suporte-legal-revenuecat-prep-7c64`  
**Base:** `main` @ `128b50d`  
**Data:** 2026-12-09

## Alterações realizadas

- Central de suporte pública `/suporte` com FAQ 1–45, busca sem acentos, categorias, accordion, FALE CONOSCO / Relatar problema, copiar e-mail, links legais.
- `/termos` e `/privacidade` com minutas + inventário real + **disclaimer de rascunho revisável** (sem CPF/CNPJ/endereço inventados).
- Cadastro: aceite explícito Termos + ciência Privacidade; versão+timestamp em `user_metadata`; sem bloqueio de contas legadas.
- Prep RevenueCat: IDs `premium` / `utime_premium_annual` / `default`; stubs compra/restore/manage; distinção free/assinatura/vitalício; SQL webhook idempotente (não conectado).
- Docs: FAQ auditoria, RC prep, checklist loja PF, owner actions §16.

## Arquivos principais

- `src/app/suporte.tsx`, `termos.tsx`, `privacidade.tsx`, `cadastro.tsx`
- `src/lib/support-faq.ts`, `support-search.ts`, `support-channel.ts`
- `src/lib/legal-docs.ts`, `legal-consent.ts`, `revenuecat-prep.ts`, `subscription*.ts`
- `src/components/premium-experience.tsx` (restore stub + copy sem trial falso)
- `supabase/legal-consent.sql`, `supabase/revenuecat-webhook-prep.sql`
- `docs/*`, `artifacts/suporte-legal-revenuecat-report.md`

## Rotas

| Rota | Auth | Status |
|---|---|---|
| `/suporte` | pública | atualizada |
| `/termos` | pública | atualizada (rascunho) |
| `/privacidade` | pública | atualizada (rascunho) |
| `/excluir-conta` | pública | preservada |
| `/premium`, `/assinatura` | existente | stubs seguros |

## FAQ

- **45/45** implementadas
- Auditoria: `docs/faq-auditoria.md` (ajustes Q12, Q20, Q23, Q30, Q33)

## Termos / Privacidade

- Status: **rascunho revisável** (`1.1-draft`)
- Pendente O1: dados legais do responsável
- Não promover como definitivo em lojas sem O1

## Consentimento

- Checkboxes no cadastro (e-mail e Google)
- Metadata de versão/timestamp no sign-up e-mail
- SQL aditivo opcional para `profiles` — não bloqueia existentes
- Aceite geral ≠ consentimento sensível automático

## Testes

- `tsc --noEmit`: OK
- `expo lint`: OK
- unit tests: 52 pass
- SQL tests: incluir `legal-consent-sql.test.mjs`
- Auth E2E: **limitado** sem secrets `UTIME_E2E_*` neste ambiente

## Vitalícios

- Proteções existentes preservadas (não alteradas nesta PR além de docs)
- Distinção free / assinatura / vitalício no prep RC

## RevenueCat

- Prep apenas — **sem cobrança**, sem SDK, sem webhook ligado

## PR / CI / Deploy

- PR: consolidada nesta branch (criar via GitHub se ManagePullRequest indisponível)
- CI: verificar após push
- Deploy Cloudflare: páginas públicas ok; textos jurídicos com disclaimer (não “finais”)

---

## Buckets

### CONCLUÍDO E VALIDADO

- FAQ 1–45 + busca/a11y básica da central
- Rotas públicas suporte/termos/privacidade
- Stubs seguros de compra/restore (não concedem Premium)
- Testes unitários/lint/tsc
- Auditoria das respostas críticas vs código

### IMPLEMENTADO — ESTRUTURA PROD RESTAURADA (claim VERIFY)

- SQL legal + RC: RESTORE A/B aplicados pelo owner (VERIFY unificado 15 PASS / 3 INFO / 0 FAIL). Webhook **não** conectado.
- Consentimento Google (UI exige checkbox; flush pós-OAuth sem sobrescrever legado)
- Inventário RO users×aceites ainda **PENDENTE** owner (M1)

### HISTÓRICO / PREVIEW

- Preview Cloudflare pós-merge (CI Workers Builds)

### DEPENDENTE DO RESPONSÁVEL

- O1 dados legais (CPF/CNPJ/endereço) e revisão jurídica
- O4 vitalícios SQL Editor
- O8 elegibilidade PF / Apple 5.1.1(ix)
- Atendimento da caixa `utimesuporte@gmail.com`
- Promoção de docs jurídicos a “definitivos”

### DEPENDENTE REVENUECAT/LOJAS

- Contas Apple/Google/RevenueCat
- Produto anual, entitlement, offering, keys, webhook real
- Sandbox/TestFlight e auditoria comercial (§16)

## Checklist §16 (contas manuais)

Ver `docs/owner-acoes-manuais.md` seção §16.
