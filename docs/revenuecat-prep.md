# Preparação RevenueCat (sem cobrança ativa)

## Arquitetura real

- Expo SDK **57** + React Native + Expo Router
- Web: Cloudflare Pages (`utime.app.br`)
- Nativo: EAS / development build quando houver módulos nativos (Purchases SDK)
- Auth/DB: Supabase · e-mails Auth via Supabase (SMTP configurável) · fuso: America/Sao_Paulo

## Identificadores pretendidos

| Item | Valor |
|---|---|
| Entitlement | `premium` |
| Produto anual | `utime_premium_annual` |
| Offering | `default` |
| Preço BR referência | R$ 139,90 / ano |
| Plano mensal | **não** |
| `appUserID` | `auth.users.id` (UUID) — nunca e-mail |

## Tipos de acesso

1. **Free** — não eleva permissão no cliente
2. **Premium assinatura** (RevenueCat futuro, server-side)
3. **Premium vitalício** (Tiago + Francine) — `protect_profile_plan` / `utime_user_has_lifetime*`; cancel/expire comercial **≠** remove vitalício

## Stubs no app

- Compra / restore / manage → mensagens “em breve”, `ok: false`
- `clientMayGrantPremium() === false` — **never client-grant**
- Paywall visual preservado + links termos/privacidade/suporte + “Restaurar compras”
- Sem free trial / desconto fictício / purchases fake em prod

## Webhook (prep)

- SQL: ver `docs/sql-legal-rc-execution.md` (4 artefatos)
- Tabela `revenuecat_webhook_events` + RLS + revoke anon/authenticated
- Edge function futura: auth, sandbox≠prod, idempotência, device/account switch via mesmo UUID, nunca rebaixar vitalício

## Sandbox vs produção

- Eventos sandbox não aplicam em runtime production (e vice-versa) — `shouldApplySubscriptionGrant`
- Sem credenciais fictícias commitadas

## Código

- `src/lib/revenuecat-prep.ts`
- `src/lib/subscription-catalog.ts`
- `src/lib/subscription.ts`
