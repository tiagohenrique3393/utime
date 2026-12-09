/**
 * Preparação interna RevenueCat — sem SDK, sem cobrança real, sem grant no cliente.
 * Arquitetura real do app: Expo SDK 57 + React Native + Expo Router (web Cloudflare Pages;
 * nativo via EAS / development build quando houver módulos nativos).
 */

export const REVENUECAT_PROJECT = 'UTime';
export const REVENUECAT_ENTITLEMENT = 'premium';
export const REVENUECAT_PRODUCT_ANNUAL = 'utime_premium_annual';
export const REVENUECAT_OFFERING = 'default';

/** Identificador estável = auth.users.id (UUID Supabase). Nunca e-mail. */
export type RevenueCatAppUserId = string;

export type AccessKind = 'free' | 'premium_subscription' | 'premium_lifetime';

export type PlanRow = {
  plan: 'free' | 'premium';
  lifetime: boolean;
  subscriptionActive: boolean;
};

export function resolveAccessKind(row: PlanRow): AccessKind {
  if (row.lifetime) {
    return 'premium_lifetime';
  }
  if (row.plan === 'premium' && row.subscriptionActive) {
    return 'premium_subscription';
  }
  if (row.plan === 'premium') {
    // Premium sem assinatura comercial ativa = vitalício/admin no modelo atual.
    return 'premium_lifetime';
  }
  return 'free';
}

export function clientMayGrantPremium() {
  return false;
}

export type WebhookEventPrep = {
  eventId: string;
  appUserId: string;
  environment: 'sandbox' | 'production';
  type: string;
  productId: string | null;
};

/** Contrato mínimo para idempotência futura do webhook (servidor). */
export function webhookDedupeKey(event: WebhookEventPrep) {
  return `${event.environment}:${event.eventId}`;
}

export function shouldApplySubscriptionGrant(access: AccessKind, eventEnvironment: 'sandbox' | 'production', runtime: 'sandbox' | 'production') {
  if (access === 'premium_lifetime') {
    // Vitalício nunca é rebaixado por evento comercial.
    return { grant: true, revoke: false };
  }
  if (eventEnvironment !== runtime) {
    return { grant: false, revoke: false };
  }
  return { grant: true, revoke: true };
}

export const REVENUECAT_INTEGRATION_STEPS = [
  'Contas Apple Developer e Google Play Console',
  'Produto anual utime_premium_annual nas lojas (sem mensal)',
  'Projeto RevenueCat + entitlement premium + offering default',
  'API keys públicas no app; secrets só no servidor/webhook',
  'SDK Purchases compatível com Expo (development build / EAS)',
  'appUserID = auth.users.id (UUID)',
  'Webhook autenticado + tabela idempotente no Supabase',
  'Sandbox separado de produção',
  'Nunca conceder Premium pelo cliente / AsyncStorage / profiles.update direto',
] as const;

export const STORE_MANAGE_URLS = {
  appleSubscriptions: 'https://apps.apple.com/account/subscriptions',
  appleRefund: 'https://reportaproblem.apple.com/',
  googleSubscriptions: 'https://play.google.com/store/account/subscriptions',
  googleRefund: 'https://support.google.com/googleplay/answer/2479637',
} as const;
