import {
  REVENUECAT_ENTITLEMENT,
  REVENUECAT_OFFERING,
  REVENUECAT_PRODUCT_ANNUAL,
  REVENUECAT_INTEGRATION_STEPS,
  clientMayGrantPremium,
} from '@/lib/revenuecat-prep';

/** Referência comercial BR aprovada para o layout. Lojas sobrescrevem depois. */
export const PREMIUM_ANNUAL_REFERENCE = {
  id: REVENUECAT_PRODUCT_ANNUAL,
  title: 'Plano anual',
  priceLabel: 'R$ 139,90',
  cadenceLabel: 'UMA COBRANÇA POR ANO',
  currencyHint: 'BRL',
  entitlement: REVENUECAT_ENTITLEMENT,
  offering: REVENUECAT_OFFERING,
} as const;

export type SubscriptionAvailability = 'coming_soon' | 'store_ready';

export type SubscriptionSnapshot = {
  availability: SubscriptionAvailability;
  product: typeof PREMIUM_ANNUAL_REFERENCE;
  storeLabel: string;
  message: string;
};

export function storeLabelForPlatform(os: string) {
  if (os === 'ios') {
    return 'App Store';
  }
  if (os === 'android') {
    return 'Google Play';
  }
  return 'App Store ou Google Play';
}

/** Stub preparado para RevenueCat — sem SDK nem cobrança nesta etapa. */
export function buildSubscriptionSnapshot(os: string): SubscriptionSnapshot {
  return {
    availability: 'coming_soon',
    product: PREMIUM_ANNUAL_REFERENCE,
    storeLabel: storeLabelForPlatform(os),
    message: 'As assinaturas do UTime Premium estarão disponíveis em breve.',
  };
}

export type PurchaseResult = {
  ok: false;
  message: string;
};

export function purchaseUnavailable(snapshot: SubscriptionSnapshot): PurchaseResult {
  if (clientMayGrantPremium()) {
    return { ok: false, message: 'Compra indisponível.' };
  }
  return { ok: false, message: snapshot.message };
}

export function restoreUnavailable(): PurchaseResult {
  return {
    ok: false,
    message: 'A restauração de compras estará disponível quando as assinaturas forem ativadas nas lojas.',
  };
}

export function manageSubscriptionUnavailable(storeLabel: string): PurchaseResult {
  return {
    ok: false,
    message: `O gerenciamento pela ${storeLabel} estará disponível quando houver assinatura ativa.`,
  };
}

export const REVENUECAT_PENDING = REVENUECAT_INTEGRATION_STEPS;
