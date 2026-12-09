# Pendências — UTime Premium / suporte / legal

Documento de acompanhamento. Não ativa cobranças nem altera o banco de produção sem ação do owner.

## Jurídico

- `/termos` e `/privacidade` publicadas como **rascunho revisável** (versão `1.2-draft`) com inventário real e disclaimer O1.
- Pendente: identificação fiscal/endereço e revisão jurídica formal.
- Não promover como definitivo nas lojas até O1.

## Suporte

- `/suporte` pública: FAQ 1–45 pesquisável, categorias, accordion, FALE CONOSCO / Relatar problema, copiar e-mail.
- E-mail oficial: `utimesuporte@gmail.com` (override opcional `EXPO_PUBLIC_SUPPORT_EMAIL`).
- **Não** exige DNS custom no domínio utime.app.br para receber em Gmail — só acesso/atenção da caixa.
- Sem chatbot/tickets/IA. Sem prazos inventados além dos legais.

## Consentimento

- Cadastro exige checkboxes de Termos (aceite) + ciência da Privacidade.
- Versão + timestamp + kind em `user_metadata`; Google flushes pós-OAuth sem sobrescrever legado.
- Estrutura legal/RC em prod: **restaurada** (VERIFY owner); espelho `profiles` tipicamente NULL até novos writes.
- Inventário RO users×aceites: **VALIDADO** R01–R10 (M1, tip `005adf5` / PR #59). R04–R06 = 0 consent; M12 backfill N/A.
- Planos: R07 = 2 Premium / 4 Free / 0 nulo; R08/R09 PASS vitalícios + protect.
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
- **R08/R09 PASS** no inventário — O4/M4 validado; reexecutar `premium-plan-rpc.sql` só se dúvida operacional.
