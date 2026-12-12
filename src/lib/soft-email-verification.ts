/**
 * Soft e-mail verification — modelo de confiança do UTime.
 *
 * Confirm Email Auth (mailer_autoconfirm) é decisão de Dashboard.
 * Enquanto Confirm Email estiver LIGADO: signup pode não devolver sessão.
 * Quando OFF (futuro, só com aceitação explícita de residual): sessão imediata.
 *
 * REGRAS:
 * - `email_confirmed_at` NÃO é prova de posse do e-mail para ops sensíveis
 *   (squatting + Confirm OFF marca confirmado sem posse real).
 * - Ops sensíveis (exclusão #69) usam reauth fresco / senha / Google — não este flag.
 * - Welcome Resend = informativo, não ativação.
 */

export type SoftEmailStatus = 'unknown' | 'unconfirmed' | 'confirmed_claim';

export type SoftEmailUser = {
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
} | null | undefined;

export function softEmailStatus(user: SoftEmailUser): SoftEmailStatus {
  if (!user) {
    return 'unknown';
  }
  const stamp = user.email_confirmed_at ?? user.confirmed_at ?? null;
  if (stamp) {
    return 'confirmed_claim';
  }
  return 'unconfirmed';
}

/** Nunca use como gate de exclusão / takeover / mudança de plano. */
export function isEmailOwnershipProvenByAuthClaim(_user: SoftEmailUser): false {
  return false;
}

export function softEmailReminderCopy(status: SoftEmailStatus) {
  if (status === 'unconfirmed') {
    return {
      title: 'Confirme seu e-mail quando puder',
      body: 'Isso ajuda a recuperar a conta. Não bloqueia o uso do app enquanto você estiver logado.',
    };
  }
  return null;
}

export function sensitiveOpsTrustNote() {
  return 'Operações sensíveis exigem reautenticação recente (senha ou Google na exclusão). O campo email_confirmed_at do Auth não é tratado como prova de posse.';
}
