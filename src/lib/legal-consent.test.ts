import {
  buildConsentMetadata,
  canSubmitSignup,
  consentMissingMessage,
  PRIVACY_VERSION,
  TERMS_VERSION,
} from '@/lib/legal-consent';
import { LEGAL_DOC_VERSION, LEGAL_REVIEW_DISCLAIMER, PRIVACY_BLOCKS, TERMS_BLOCKS } from '@/lib/legal-docs';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(canSubmitSignup({ termsAccepted: false, privacyAcknowledged: false }), false, 'bloqueia sem aceite');
assertEqual(canSubmitSignup({ termsAccepted: true, privacyAcknowledged: false }), false, 'exige privacidade');
assertEqual(canSubmitSignup({ termsAccepted: true, privacyAcknowledged: true }), true, 'libera com ambos');

const meta = buildConsentMetadata(new Date('2026-12-09T12:00:00.000Z'));
assertEqual(meta.termsVersion, TERMS_VERSION, 'versão termos');
assertEqual(meta.privacyVersion, PRIVACY_VERSION, 'versão privacidade');
assertEqual(meta.acceptedAt, '2026-12-09T12:00:00.000Z', 'timestamp');

assertEqual(consentMissingMessage({ termsAccepted: false, privacyAcknowledged: true }).includes('Termos'), true, 'msg termos');
assertEqual(TERMS_BLOCKS.length, 15, '15 seções termos');
assertEqual(PRIVACY_BLOCKS.length, 15, '15 seções privacidade');
assertEqual(LEGAL_DOC_VERSION.includes('draft'), true, 'versão draft');
assertEqual(LEGAL_REVIEW_DISCLAIMER.includes('revisão'), true, 'disclaimer');

const inventory = PRIVACY_BLOCKS.find((block) => block.title.startsWith('2.'));
if (!inventory?.body.includes('Supabase') && !PRIVACY_BLOCKS.some((b) => b.body.includes('Supabase'))) {
  throw new Error('privacidade deve citar inventário/fornecedores reais');
}
if (TERMS_BLOCKS.some((block) => /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(block.body))) {
  throw new Error('termos não devem inventar CPF');
}

console.log('legal-consent-ok');
