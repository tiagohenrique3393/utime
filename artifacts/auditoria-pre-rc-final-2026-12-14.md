# UTime — Auditoria pré-RevenueCat · FINALIZAÇÃO DEFINITIVA

**Data:** 2026-12-14  
**Tip `origin/main` verificado:** `5715aff` (PR #72)  
**Branch:** `cursor/auditoria-pre-rc-finalizacao-7c64`  
**Commit:** `d31443d`  
**Compare:** https://github.com/tiagohenrique3393/utime/compare/main...cursor/auditoria-pre-rc-finalizacao-7c64?expand=1  
**Prod:** `https://utime.app.br` HTTP **200** · CF Workers Builds tip **SUCCESS**  
**Modo:** sem RevenueCat · sem store submit · sem APPLY SQL · sem rotate secrets · sem alteração visual/regras de hábitos

---

## Veredito

# **NO-GO** para iniciar integração RevenueCat (mesmo em test/sandbox)

Bloqueadores **técnicos de auth/mailer** ainda abertos (owner Dashboard), não cosméticos:

1. **SMTP Auth / SPF / DMARC** — DKIM Resend presente; SPF e DMARC apex **ausentes**; mailer Auth historicamente 500 em confirmation.  
2. **CAPTCHA Auth** — código + site key em prod **OK**; Secret + Enable no Dashboard **PENDING** (probes sem token ainda passam recover).  
3. **Welcome ledger** — tabela `welcome_emails` **ausente** (PGRST205).  
4. **Google provider** ainda ON — 1 google-only (Francine) até AUDIT-POST + SIM.  
5. **Confirm Email ON** vs UX “usar já” — tensão documentada; OFF **não** autorizado nesta rodada.  
6. **E2E autenticado** — `UTIME_E2E_*` ausentes → **BLOCKED**.

Código/docs/templates desta PR deixam o caminho pronto; **não** substituem os passos Dashboard.

---

## Matriz §19 (itens 1–18 alinhados + extensão auth)

| ID | Item | Veredito | Evidência |
|---|---|---|---|
| A01 | SQL RESTORE / inventário RO no repo | **PASS** | artefatos + AUDIT lifetime RO |
| A02 | CF deploy tip main | **PASS** | check-run SUCCESS `5715aff` |
| A03 | Vitalícios Tiago/Francine | **PASS*** | claims R08/R09 + SQL RO; *re-paste opcional |
| A04 | RC prep / webhook off | **PASS** | stubs; sem integração iniciada |
| A05 | Auth e-mail/senha + alterar senha | **PASS** | UI + `/alterar-senha` |
| A06 | Google UI off / provider Dashboard | **PENDING_OWNER** | settings `google=true`; AUDIT-POST |
| A07 | Turnstile web prod | **PASS** | bundle: challenges.cloudflare.com + captchaToken + site key |
| A08 | CAPTCHA Auth enforcement | **PENDING_OWNER** | recover 200 sem token |
| A09 | Soft-verify / Confirm Email | **INFO** / **PASS** código | Confirm ON; soft model PR #71; OFF = PENDING |
| A10 | SMTP / DNS | **PENDING_OWNER** | dig: DKIM ok; SPF/DMARC ausentes |
| A11 | Templates Auth bilíngues | **PASS** repo / **PENDING** paste | `docs/auth-email-templates-paste.md` |
| A12 | Erro 400/500 | **PASS** diagnóstico | 400=invalid_credentials; 500=mailer histórico |
| A13 | URLs/redirects docs | **PASS** | `https://utime.app.br` + redefinir-senha |
| A14 | Welcome SQL + Edge | **PENDING_OWNER** | PGRST205; pacote pronto |
| A15 | Free/Premium server gate | **PASS** | RPC `utime_my_plan`; client não grant |
| A16 | M3 security residual | **PASS**/INFO | A–D applied; leaked Free INFO |
| A17 | Vulns npm | **PASS** residual | 3 moderate svg; 0 high/crit |
| A18 | E2E / secrets agente | **BLOCKED** | sem UTIME_E2E / management API |

### M1–M12

| ID | Status |
|---|---|
| M1 | **PASS** (inventário prévio; RO disponível) |
| M2 | **PASS** (owner D01–D06 prévio) |
| M3 | **PASS** harden A–D + Advisor 0/34/9; leaked INFO |
| M4 | **PASS*** lifetime (re-VERIFY RO opcional) |
| M5 | **PASS** local / **BLOCKED** E2E |
| M6 | **PASS** código / **PENDING** inbox |
| M7–M9 | **BLOCKED_EXTERNAL** O1/O8/O9 |
| M10 | **BLOCKED** — NO-GO start RC nesta rodada |
| M11 | **BLOCKED_EXTERNAL** lojas |
| M12 | **N/A** |

---

## Vulns

| | Antes (#72 claim) | Depois (esta sessão `npm audit`) |
|---|---|---|
| critical | 2 → 0 | **0** |
| high | 8 → 0 | **0** |
| moderate | 11 → 3 | **3** (`css-what` ← `react-native-svg@15.15.4`) |
| fix --force | — | **rejeitado** (SVG 10 incompatível SDK 57) |

---

## Probes Auth (2026-12-14)

- `mailer_autoconfirm=false` · signup habilitado · Google `true`  
- Login errado → `400 invalid_credentials`  
- Recover sem captcha → `200` ⇒ CAPTCHA Dashboard **off**  
- Bundle secret scan: sem `sb_secret_` / PEM / Resend key; `service_role` só no guard que **rejeita** chave secreta  

---

## O que esta PR entrega

- Templates Auth bilíngues + paste Dashboard  
- Soft-gate captcha na lib Auth (site key ⇒ exige token)  
- Stub nativo honesto (NOT APPROVED)  
- Docs SMTP/DNS, 400, Turnstile, soft-verify, **runbook único**  
- Relatório conclusivo evidenciado  

## Runbook

`docs/owner-runbook-pre-rc.md` (lista única ordenada).

## Critérios §20 → GO RC test?

| Critério | Met? |
|---|---|
| Sem FAIL estrutural de código nesta rodada | Sim (após CI) |
| Auth mailer/CAPTCHA/welcome fechados com evidência | **Não** |
| Secrets/Dashboard enforcement seguros | **Não** (CAPTCHA/SMTP/welcome) |
| E2E ou aceitação explícita do residual | **Não** |

→ **NO-GO** iniciar RevenueCat até fechar itens 3–7 do runbook (SMTP, DNS, CAPTCHA, welcome) + decisão Confirm Email.
