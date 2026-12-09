/**
 * Canal oficial de suporte UTime.
 * E-mail oficial confirmado pelo responsável: utimesuporte@gmail.com
 * EXPO_PUBLIC_SUPPORT_EMAIL pode sobrescrever em builds específicos.
 */

export const OFFICIAL_SUPPORT_EMAIL = 'utimesuporte@gmail.com';

export const SUPPORT_SUBJECTS = [
  'Dúvida sobre o UTime',
  'Problema com minha conta',
  'Problema com hábitos ou progresso',
  'Problema com ranking ou desafios',
  'Assinatura ou pagamento',
  'Solicitação de reembolso',
  'Privacidade e dados pessoais',
  'Sugestão ou reclamação',
] as const;

export type SupportSubject = (typeof SUPPORT_SUBJECTS)[number];

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function configuredSupportEmail() {
  const raw = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() ?? '';
  if (raw && isValidEmail(raw)) {
    return raw;
  }
  return OFFICIAL_SUPPORT_EMAIL;
}

export function supportMailto(email: string, subject: string) {
  const encodedSubject = encodeURIComponent(`UTime Suporte — ${subject}`);
  const body = encodeURIComponent(
    `Assunto: ${subject}\n\nDescreva sua solicitação:\n\n—\nNão inclua senhas, códigos de verificação ou dados completos de cartão neste e-mail.`,
  );
  return `mailto:${email}?subject=${encodedSubject}&body=${body}`;
}

export function supportUnavailableMessage() {
  return 'Não foi possível abrir o aplicativo de e-mail. Copie utimesuporte@gmail.com e envie sua mensagem por lá.';
}

export async function copySupportEmail(email: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(email);
      return true;
    }
  } catch {
    // fallback abaixo
  }
  return false;
}
