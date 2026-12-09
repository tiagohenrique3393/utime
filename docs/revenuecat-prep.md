# Preparação RevenueCat (sem cobrança ativa)

## Arquitetura real

- Expo SDK **57** + React Native + Expo Router
- Web: Cloudflare Pages (`utime.app.br`)
- Nativo: EAS / development build quando houver módulos nativos (Purchases SDK)
- Auth/DB: Supabase · e-mail transacional: Resend · fuso: America/Sao_Paulo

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

1. **Free**
2. **Premium assinatura** (RevenueCat futuro)
3. **Premium vitalício** (Tiago + Francine) — protegido por RPC/trigger; webhook não pode rebaixar

## Stubs no app

- Compra / restore / manage → mensagens “em breve”, `ok: false`
- `clientMayGrantPremium() === false`
- Paywall visual preservado + links termos/privacidade/suporte + “Restaurar compras”
- Sem free trial / desconto fictício

## Webhook (prep)

- SQL aditivo: `supabase/revenuecat-webhook-prep.sql`
- Tabela `revenuecat_webhook_events` + RLS + revoke anon/authenticated
- Edge function futura: auth, sandbox≠prod, idempotência, nunca client-grant

## Código

- `src/lib/revenuecat-prep.ts`
- `src/lib/subscription-catalog.ts`
- `src/lib/subscription.ts`
