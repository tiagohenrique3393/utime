# Pendências — UTime Premium / suporte / legal

Documento de acompanhamento. Não ativa cobranças nem altera o banco de produção sem ação do owner.

## Jurídico

- `/termos` e `/privacidade` publicadas como **rascunho revisável** (versão `1.2-draft`) com inventário real e disclaimer O1.
- Pendente: identificação fiscal/endereço e revisão jurídica formal.
- Não promover como definitivo nas lojas até O1.

## Suporte

- `/suporte` pública: FAQ 1–45 pesquisável, categorias, accordion, FALE CONOSCO / Relatar problema, copiar e-mail.
- E-mail oficial: `utimesuporte@gmail.com` (override opcional `EXPO_PUBLIC_SUPPORT_EMAIL`).
- Sem chatbot/tickets/IA. Sem prazos inventados além dos legais.

## Consentimento

- Cadastro exige checkboxes de Termos (aceite) + ciência da Privacidade.
- Versão + timestamp + kind em `user_metadata`; Google flushes pós-OAuth sem sobrescrever legado.
- Estrutura legal/RC em prod: **restaurada** (VERIFY owner); espelho `profiles` tipicamente NULL até novos writes.
- Inventário RO users×aceites: **PENDENTE** (M1 em `docs/owner-acoes-manuais.md`).
- Sono/humor continuam opcionais; aceite geral ≠ consentimento sensível automático.
- Auditoria: `docs/legal-consent-audit.md`

## RevenueCat

- Prep de IDs, stubs compra/restore/manage, distinção free/assinatura/vitalício.
- Webhook prep SQL (4 artefatos; sem conectar).
- Ver `docs/revenuecat-prep.md`, `docs/sql-legal-rc-execution.md`, `docs/loja-pf-checklist.md`.

## Autorizações vitalícias

- E-mails: `thsouza00793@gmail.com` e `francinegodinhodossantos@gmail.com`.
- `protect_profile_plan` impede rebaixamento mesmo via webhook futuro.
- Cancel/expire assinatura ≠ remove vitalício; free não eleva no cliente.
- **Ação humana:** reexecutar `supabase/premium-plan-rpc.sql` se ainda pendente (O4).
