# UTime — Relatório conclusivo pós-CAPTCHA · RevenueCat Test Store

**Data:** 2026-12-14  
**Tip `origin/main` confirmado:** `de066fd` (Merge PR #73)  
**Prod:** `https://utime.app.br`  
**Modo:** sem cobrança real · sem store submit · sem rotate secrets · sem alterar templates Auth · sem mudanças visuais/regras  
**Acesso agente:** anon/publishable key + DNS/HTTP públicos · **sem** SQL Editor / service_role / Supabase CLI autenticado / inbox / `UTIME_E2E_*`

---

## Veredito final

# **GO PARA REVENUECAT TEST STORE**

Sandbox / Test Store apenas — **sem cobrança real** e **sem submissão de lojas**.  
Welcome e-mail ausente e Confirm Email ON **não** bloqueiam iniciar a configuração RC Test Store (conforme critério do owner nesta missão).

---

## Tabela itens 1–11

| # | Item | Veredito | Evidência |
|---|---|---|---|
| 1 | CAPTCHA Auth enforcement (signup/login/recover) | **PASS** | Sem token: `400 captcha_failed` (`no captcha_token found`) em `/signup`, `/token?grant_type=password`, `/recover`. Token fake: `invalid-input-response`. Bundle prod: site key `0x4AAAAAAGtBORJKpZLztWQz`, `captchaToken`, soft-gate `captchaSoftGateBlocksSubmit`, widget `challenges.cloudflare.com`. |
| 2 | Auth e-mails (confirm / reset / change) send+links | **PENDING_OWNER** (inbox) | DNS Resend OK (DKIM + DMARC `p=none` + CNAME `send`/`rsend`). SMTP custom: claim owner (não refeito). Probes de mailer **bloqueados por CAPTCHA** (sem token Turnstile válido no agente). Owner confirma **1×** cada template na inbox. |
| 3 | `welcome_emails` PGRST205 + Edge Function | **PENDING_OWNER** | REST: `PGRST205` tabela ausente. Function: `404 NOT_FOUND`. Código cliente **não bloqueia** auth (`requestWelcomeEmail` → `failed`/`skipped`). Pacote: `supabase/OWNER-CONSOLIDATED-welcome-google-lifetime.sql`. |
| 4 | AUDIT-POST Google + disable | **PENDING_OWNER** | `/auth/v1/settings`: `google=true`. Audit SQL RO entregue (Bloco D). **Não** desligar sem Francine checklist PASS + `google_only_without_password=0` + SIM. Metadata provider ≠ prova de senha. |
| 5 | Lifetime Tiago & Francine | **PASS*** (prévio) | Claims R08/R09 + SQL pin em repo. Re-VERIFY: Bloco E do pacote consolidado (*agente sem DB). |
| 6 | Confirm Email ON | **PASS** (manter) | `mailer_autoconfirm=false`. Soft-verify **não** autoriza OFF. **Não** bloqueia Test Store RC. |
| 7 | URLs antigas (Site/Redirect/código) | **PASS** código / **PENDING_OWNER** Dashboard | Código: `PASSWORD_RESET_REDIRECT=https://utime.app.br/redefinir-senha`; host stale só em guard. Templates repo sem localhost. Dashboard: limpar redirects localhost/preview se ainda listados (sem API Management). |
| 8 | Testes funcionais/segurança ao alcance | **PASS** parcial | `npm test` 59/59 · `tsc` OK · `expo lint` OK · `npm audit` 0 high/crit · 3 moderate `css-what` (svg; `fix --force` rejeitado). CF Workers Builds `de066fd` **SUCCESS**. E2E auth **BLOCKED** (sem `UTIME_E2E_*`). M3 A–D / Advisor: **PASS** citado (não refeito). |
| 9 | Free/Premium permissions (anual R$139,90; sem mensal) | **PASS** | `subscription-catalog` R$139,90 anual; FAQ/legal sem mensal; RPC `utime_my_plan` / lifetime pin; client `clientMayGrantPremium` stub. Sem mudança de regra. |
| 10 | Smoke produção `utime.app.br` | **PASS** | `/` `/entrar` `/cadastro` `/recuperar` `/premium` `/privacidade` `/termos` → **HTTP 200**. |
| 11 | GO/NO-GO RevenueCat **Test Store** | **GO** | Ver seção final. Sem charges / sem store submission. |

---

## Detalhe evidências

### 1 — CAPTCHA (produção, 2026-12-14)

| Chamada | HTTP | Corpo (resumo) |
|---|---|---|
| `POST /auth/v1/recover` sem token | 400 | `captcha_failed` / no captcha_token |
| `POST /auth/v1/signup` sem token | 400 | idem |
| `POST /auth/v1/token?grant_type=password` sem token | 400 | idem |
| recover/signup com token dummy | 400 | `invalid-input-response` |

Settings: `email=true` · `disable_signup=false` · `mailer_autoconfirm=false` · `google=true`.

UI: soft-gate com site key no build → exige `captchaToken` antes do Auth (`src/lib/auth-captcha.ts` + `accounts.ts`).

### 2 — Mail / DNS (público)

| Registro | Resultado |
|---|---|
| `TXT resend._domainkey.utime.app.br` | **PRESENTE** (DKIM RSA) |
| `TXT _dmarc.utime.app.br` | **PRESENTE** `v=DMARC1; p=none;` |
| `CNAME send.utime.app.br` | → `send.forge.rmta.net.` |
| `CNAME rsend.utime.app.br` | → `rsend-sae1.forge.rmta.net.` |
| SPF em `send.utime.app.br` (via CNAME) | TXT SPF Resend presente |
| `TXT` apex `utime.app.br` | **vazio** nos resolvers públicos (SPF no subdomínio send — padrão Resend) |

**Confirmação única do owner (inbox):**

1. Signup teste → e-mail **Confirm signup** chega; link → `https://utime.app.br/...` (sem localhost).  
2. Recuperar senha → **Reset** chega; link → `/redefinir-senha`.  
3. Alterar e-mail (conta de teste) → **Change email** chega; link válido.  
Não inventar delivery sem inbox.

### 3 — Welcome (SQL + Edge)

**VERIFY BEFORE (agente via REST):** `PGRST205` → tabela ausente.  
**APPLY:** agente **sem** SQL Editor / service_role → **não aplicado**.  
**Function:** `POST .../functions/v1/send-welcome-email` → `404 NOT_FOUND`.  
**Impacto auth/RC:** nenhum — falha welcome → UI `failed`, acesso liberado.

#### SQL consolidado

Arquivo: `supabase/OWNER-CONSOLIDATED-welcome-google-lifetime.sql`

1. Rodar **Bloco A** (VERIFY).  
2. Se `W00=MISSING`: descomentar e rodar **Bloco B** (APPLY idempotente).  
3. Re-rodar **Bloco A** como VERIFY AFTER (`W00/W01/W02=PASS`).  
4. Rodar **Bloco D** (Google) e **Bloco E** (lifetime).

#### Deploy Edge (só após APPLY + secrets)

```bash
# Owner/CI com CLI autenticada — projeto svsxqpejzqejcvlshost
supabase functions deploy send-welcome-email --project-ref svsxqpejzqejcvlshost
```

Dashboard → Edge Functions → Secrets (sem colar no chat):

- `RESEND_API_KEY`
- `WELCOME_EMAIL_FROM` (ex. `UTime <onboarding@…domínio verificado>`)

Smoke: signup com sessão (ou Confirm OFF no futuro) → invoke → `/conta-criada?email=sent|failed` — ambos liberam app.

### 4 — Google (AUDIT-POST)

- UI Google removida (cadastro/login). Provider Dashboard ainda **ON**.  
- Audit prévio: 1 `google_only` (Francine).  
- **Disable:** Authentication → Providers → Google → **Disable** → Save.  
  Só após: Francine checklist (`docs/francine-login-checklist.md`) PASS + Bloco D sem `google_only_without_password` + SIM.  
- Preservar UUIDs/identities; sem unlink em massa. Avaliar reauth Google em `/excluir-conta` antes.

### 5 — Lifetime

Re-colar Bloco E. Esperado: Tiago + Francine `plan=premium`. Código pin: `premium-lifetime-uuid-pin.sql` / `utime_lifetime_emails`.

### 6 — Confirm Email

Manter **ON**. Soft-verify ≠ posse. Não bloqueia Test Store RC.

### 7 — URLs Dashboard (limpeza owner — sem API)

Verificar Authentication → URL Configuration:

| Campo | Esperado |
|---|---|
| Site URL | `https://utime.app.br` |
| Redirect URLs | `https://utime.app.br/**` · `https://utime.app.br/redefinir-senha` |

**Remover se existirem:** `localhost`, `127.0.0.1`, hosts preview CF/expo, host stale `crqxzqilnhghhctwnvta.supabase.co` como redirect de app. Remover **só** após confirmar desnecessário.

### 8–10 — Resumo

Suite unitária verde; tip CF SUCCESS; smoke 200; Free/Premium anual R$139,90 no código; E2E autenticado bloqueado por ausência de secrets.

---

## Ações manuais indispensáveis (mínimo)

| Prioridade | Ação | Bloqueia Test Store RC? |
|---|---|---|
| 1 | Inbox: 1× confirm + 1× reset (+ change se possível) | **Não** (melhoria / confiança mailer) |
| 2 | SQL pacote consolidado Bloco A→B→A + D + E | **Não** (welcome); Google disable é pós-SIM |
| 3 | Secrets Resend + `supabase functions deploy send-welcome-email` | **Não** |
| 4 | Francine checklist → SIM → Disable Google | **Não** para Test Store; **sim** higiene pré-loja comercial |
| 5 | Limpar redirects antigos no Dashboard | **Não** |
| 6 | (Opcional) `UTIME_E2E_*` → `npm run e2e:auth` | **Não** |

---

## (A) Bloqueadores loja comercial vs (B) OK para Test Store

### (A) Bloqueiam / atrasam publicação comercial (não Test Store)

1. Google Provider ainda ON sem prova Francine e-mail+senha.  
2. Welcome ledger + Edge não aplicados (UX pós-cadastro; não auth gate).  
3. Confirmação inbox dos 3 templates Auth (confiança de entrega).  
4. Redirects Dashboard a auditar visualmente.  
5. E2E autenticado ausente.  
6. Checklist lojas / contas developer / produtos RC nas stores (`docs/loja-pf-checklist.md`, `docs/revenuecat-prep.md`).  
7. Confirm Email ON (UX “usar já”) — decisão futura com SIM; **não** OFF nesta rodada.

### (B) Melhorias que **não** impedem iniciar RevenueCat Test Store

- APPLY `welcome_emails` + deploy function  
- Disable Google  
- Confirm Email OFF (opcional)  
- E2E Free descartável  
- npm moderate svg residual  
- DMARC `p=none` → endurecer depois  

---

## Final

| Pergunta | Resposta |
|---|---|
| **RevenueCat Test Store (sandbox)?** | **GO** |
| Cobrança real? | **Não** |
| Store submit? | **Não** |
| Welcome / Confirm bloqueiam este GO? | **Não** |
| Próximo passo RC? | Configurar projeto/app/offering/product annual Test Store; **sem** webhook prod; **sem** grant client-side |

**Branch deste relatório (docs/SQL only, sem fix de app):** `cursor/auditoria-pos-captcha-teststore-7c64`
