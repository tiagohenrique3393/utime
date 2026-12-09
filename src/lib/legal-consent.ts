/** Aceite de termos / ciência de privacidade — sem bloquear contas existentes. */

import { LEGAL_DOC_VERSION } from '@/lib/legal-docs';

export const TERMS_VERSION = LEGAL_DOC_VERSION;
export const PRIVACY_VERSION = LEGAL_DOC_VERSION;

/** Tipos de registro legal — não misturar. */
export type LegalRecordKind =
  | 'terms_acceptance' // aceite explícito dos Termos
  | 'privacy_acknowledgement' // ciência da Política (≠ consentimento sensível)
  | 'sensitive_wellbeing_consent'; // reservado; NÃO embutido no cadastro geral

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

export type ConsentMetadataPayload = {
  terms_version: string;
  privacy_version: string;
  terms_accepted_at: string;
  privacy_acknowledged_at: string;
  terms_record_kind: 'terms_acceptance';
  privacy_record_kind: 'privacy_acknowledgement';
};

const PENDING_CONSENT_KEY = 'utime.pending_legal_consent.v1';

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

/** Payload gravado em auth user_metadata (fonte atual no cadastro e-mail). */
export function consentToUserMetadata(consent: LegalConsentRecord): ConsentMetadataPayload {
  return {
    terms_version: consent.termsVersion,
    privacy_version: consent.privacyVersion,
    terms_accepted_at: consent.acceptedAt,
    privacy_acknowledged_at: consent.acceptedAt,
    terms_record_kind: 'terms_acceptance',
    privacy_record_kind: 'privacy_acknowledgement',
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
  'O aceite dos Termos e a ciência da Privacidade não substituem consentimento específico para dados sensíveis de bem-estar, quando essa for a base legal aplicável.';

/** Guarda o aceite do cadastro Google até a sessão existir (web redirect / OAuth). */
export function stashPendingConsent(consent: LegalConsentRecord) {
  try {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    sessionStorage.setItem(PENDING_CONSENT_KEY, JSON.stringify(consent));
  } catch {
    // ambiente sem storage
  }
}

export function readPendingConsent(): LegalConsentRecord | null {
  try {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    const raw = sessionStorage.getItem(PENDING_CONSENT_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as LegalConsentRecord;
    if (
      parsed?.termsVersion &&
      parsed?.privacyVersion &&
      parsed?.acceptedAt &&
      parsed.termsAccepted === true &&
      parsed.privacyAcknowledged === true
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function clearPendingConsent() {
  try {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    sessionStorage.removeItem(PENDING_CONSENT_KEY);
  } catch {
    // ignore
  }
}

/**
 * Contas legadas: sem aceite inventado.
 * Só grava se ainda não houver terms_version no metadata.
 */
export function shouldPersistConsentMetadata(existing: Record<string, unknown> | undefined | null) {
  if (!existing) {
    return true;
  }
  const current = existing.terms_version;
  return current == null || current === '';
}
