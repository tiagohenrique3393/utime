/** Aceite de termos / ciência de privacidade — sem bloquear contas existentes. */

export const TERMS_VERSION = '1.1-draft';
export const PRIVACY_VERSION = '1.1-draft';

export type LegalConsentRecord = {
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: string;
  termsAccepted: true;
  privacyAcknowledged: true;
};

export type ConsentGate = {
  termsAccepted: boolean;
  privacyAcknowledged: boolean;
};

export function canSubmitSignup(gate: ConsentGate) {
  return gate.termsAccepted && gate.privacyAcknowledged;
}

export function buildConsentMetadata(now = new Date()): LegalConsentRecord {
  return {
    termsVersion: TERMS_VERSION,
    privacyVersion: PRIVACY_VERSION,
    acceptedAt: now.toISOString(),
    termsAccepted: true,
    privacyAcknowledged: true,
  };
}

export function consentMissingMessage(gate: ConsentGate) {
  if (!gate.termsAccepted && !gate.privacyAcknowledged) {
    return 'Para criar a conta, aceite os Termos de uso e confirme a ciência da Política de privacidade.';
  }
  if (!gate.termsAccepted) {
    return 'Aceite os Termos de uso para continuar.';
  }
  if (!gate.privacyAcknowledged) {
    return 'Confirme a ciência da Política de privacidade para continuar.';
  }
  return '';
}

/**
 * Sono/humor permanecem opcionais no produto.
 * Consentimento específico para dados sensíveis fica para fluxo dedicado
 * quando a base legal for consentimento — não embutido no aceite geral.
 */
export const SENSITIVE_DATA_CONSENT_NOTE =
  'O aceite dos Termos não substitui consentimento específico para dados sensíveis de bem-estar, quando essa for a base legal aplicável.';
