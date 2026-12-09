import { Platform } from 'react-native';

import {
  PREMIUM_ANNUAL_REFERENCE,
  REVENUECAT_PENDING,
  buildSubscriptionSnapshot,
  manageSubscriptionUnavailable,
  purchaseUnavailable,
  restoreUnavailable,
  storeLabelForPlatform,
  type PurchaseResult,
  type SubscriptionSnapshot,
} from '@/lib/subscription-catalog';
import { clientMayGrantPremium } from '@/lib/revenuecat-prep';

export {
  PREMIUM_ANNUAL_REFERENCE,
  REVENUECAT_PENDING,
  type PurchaseResult,
  type SubscriptionSnapshot,
};

export function storePaymentLabel() {
  return storeLabelForPlatform(Platform.OS);
}

export function getSubscriptionSnapshot(): SubscriptionSnapshot {
  return buildSubscriptionSnapshot(Platform.OS);
}

/** Stub seguro: nunca concede Premium no cliente. */
export async function startPremiumPurchase(): Promise<PurchaseResult> {
  if (clientMayGrantPremium()) {
    return { ok: false, message: 'Compra indisponível.' };
  }
  return purchaseUnavailable(getSubscriptionSnapshot());
}

export async function restorePremiumPurchases(): Promise<PurchaseResult> {
  if (clientMayGrantPremium()) {
    return { ok: false, message: 'Restauração indisponível.' };
  }
  return restoreUnavailable();
}

export async function managePremiumSubscription(): Promise<PurchaseResult> {
  const snapshot = getSubscriptionSnapshot();
  return manageSubscriptionUnavailable(snapshot.storeLabel);
}
