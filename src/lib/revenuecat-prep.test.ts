import {
  clientMayGrantPremium,
  REVENUECAT_ENTITLEMENT,
  REVENUECAT_OFFERING,
  REVENUECAT_PRODUCT_ANNUAL,
  resolveAccessKind,
  shouldApplySubscriptionGrant,
  webhookDedupeKey,
} from '@/lib/revenuecat-prep';
import { PREMIUM_ANNUAL_REFERENCE, buildSubscriptionSnapshot, purchaseUnavailable } from '@/lib/subscription-catalog';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(REVENUECAT_ENTITLEMENT, 'premium', 'entitlement');
assertEqual(REVENUECAT_PRODUCT_ANNUAL, 'utime_premium_annual', 'produto');
assertEqual(REVENUECAT_OFFERING, 'default', 'offering');
assertEqual(PREMIUM_ANNUAL_REFERENCE.id, 'utime_premium_annual', 'catálogo');
assertEqual(PREMIUM_ANNUAL_REFERENCE.entitlement, 'premium', 'catálogo entitlement');
assertEqual(clientMayGrantPremium(), false, 'cliente nunca concede');

assertEqual(resolveAccessKind({ plan: 'free', lifetime: false, subscriptionActive: false }), 'free', 'free');
assertEqual(
  resolveAccessKind({ plan: 'premium', lifetime: false, subscriptionActive: true }),
  'premium_subscription',
  'assinatura',
);
assertEqual(resolveAccessKind({ plan: 'premium', lifetime: true, subscriptionActive: false }), 'premium_lifetime', 'vitalício');

const lifetime = shouldApplySubscriptionGrant('premium_lifetime', 'production', 'production');
assertEqual(lifetime.revoke, false, 'vitalício não revoga');
assertEqual(lifetime.grant, true, 'vitalício permanece com acesso');

// Cancelamento / expiração comercial não deve rebaixar vitalício
const lifetimeCancel = shouldApplySubscriptionGrant('premium_lifetime', 'production', 'production');
assertEqual(lifetimeCancel.revoke, false, 'cancel/expire ≠ remove vitalício');

const freeUser = shouldApplySubscriptionGrant('free', 'production', 'production');
assertEqual(freeUser.grant, true, 'evento pode elevar free via servidor');
assertEqual(resolveAccessKind({ plan: 'free', lifetime: false, subscriptionActive: true }), 'free', 'free não eleva só com flag client');

const cross = shouldApplySubscriptionGrant('free', 'sandbox', 'production');
assertEqual(cross.grant, false, 'sandbox não aplica em prod');

assertEqual(
  webhookDedupeKey({
    eventId: 'evt_1',
    appUserId: '00000000-0000-0000-0000-000000000001',
    environment: 'sandbox',
    type: 'INITIAL_PURCHASE',
    productId: 'utime_premium_annual',
  }),
  'sandbox:evt_1',
  'dedupe',
);

const snapshot = buildSubscriptionSnapshot('ios');
assertEqual(snapshot.availability, 'coming_soon', 'sem cobrança');
assertEqual(purchaseUnavailable(snapshot).ok, false, 'compra stub');

console.log('revenuecat-prep-ok');
