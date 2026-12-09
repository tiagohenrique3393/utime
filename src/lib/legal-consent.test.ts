import {
  buildConsentMetadata,
  canSubmitSignup,
  consentMissingMessage,
  consentToUserMetadata,
  PRIVACY_VERSION,
  shouldPersistConsentMetadata,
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
assertEqual(TERMS_VERSION, LEGAL_DOC_VERSION, 'sync versão docs');

const payload = consentToUserMetadata(meta);
assertEqual(payload.terms_record_kind, 'terms_acceptance', 'kind aceite');
assertEqual(payload.privacy_record_kind, 'privacy_acknowledgement', 'kind ciência');
assertEqual(shouldPersistConsentMetadata({}), true, 'sem metadata grava');
assertEqual(shouldPersistConsentMetadata({ terms_version: '1.0' }), false, 'não sobrescreve');
assertEqual(shouldPersistConsentMetadata({ terms_version: '' }), true, 'vazio grava');

assertEqual(consentMissingMessage({ termsAccepted: false, privacyAcknowledged: true }).includes('Termos'), true, 'msg termos');
assertEqual(TERMS_BLOCKS.length, 15, '15 seções termos');
assertEqual(PRIVACY_BLOCKS.length, 15, '15 seções privacidade');
assertEqual(LEGAL_DOC_VERSION.includes('draft'), true, 'versão draft');
assertEqual(LEGAL_REVIEW_DISCLAIMER.toLowerCase().includes('pendente'), true, 'disclaimer pendente');

const termsBlob = TERMS_BLOCKS.map((b) => b.body).join(' ');
if (!/NÃO estão ativos|não estão ativos|ainda não está ativa/i.test(termsBlob)) {
  throw new Error('termos devem declarar pagamentos não ativos');
}
if (!/restaura/i.test(termsBlob)) {
  throw new Error('termos devem mencionar restauração de compras');
}
if (!/Círculo|Circle/i.test(termsBlob)) {
  throw new Error('termos devem mencionar Círculo');
}
if (!/multa/i.test(termsBlob)) {
  throw new Error('termos devem negar multa financeira em desafios');
}
if (TERMS_BLOCKS.some((block) => /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(block.body))) {
  throw new Error('termos não devem inventar CPF');
}

const privacyBlob = PRIVACY_BLOCKS.map((b) => b.body).join(' ');
if (!privacyBlob.includes('Supabase') || !privacyBlob.includes('Cloudflare')) {
  throw new Error('privacidade deve citar fornecedores ativos');
}
if (!/RevenueCat/.test(privacyBlob) || !/Futuros|futuros|ainda não/i.test(privacyBlob)) {
  throw new Error('privacidade deve distinguir serviços futuros');
}
if (!/sensív/i.test(privacyBlob)) {
  throw new Error('privacidade deve tratar dados sensíveis de bem-estar');
}
if (!/criptografia|eliminação criptográfica/i.test(privacyBlob) || /criptografia de ponta a ponta garantida/i.test(privacyBlob)) {
  throw new Error('privacidade deve recusar afirmação de crypto/eliminação sem prova');
}

console.log('legal-consent-ok');
