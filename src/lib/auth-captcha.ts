/**
 * Cloudflare Turnstile — site key pública apenas.
 * Secret key vive só no Supabase Dashboard (Bot and Abuse Protection).
 * Sem site key → captcha opcional (Auth ignora token até o owner ativar enforcement).
 */

export const TURNSTILE_SITE_KEY = (process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '').trim();

export function isTurnstileConfigured() {
  return TURNSTILE_SITE_KEY.length > 0;
}

export function captchaRequiredMessage() {
  return 'Aguarde a verificação de segurança e tente de novo.';
}

export function captchaFailedMessage() {
  return 'Verificação de segurança falhou. Atualize a página e tente novamente.';
}

export function captchaExpiredMessage() {
  return 'A verificação expirou. Aguarde a nova checagem.';
}

export type CaptchaPhase = 'checking' | 'interactive' | 'passed' | 'error' | 'expired';

/** Texto sob o widget. Some após o token; não fica na tela durante a checagem invisível. */
export function captchaHintForPhase(phase: CaptchaPhase): string | null {
  if (phase === 'passed' || phase === 'checking') {
    return null;
  }
  if (phase === 'error') {
    return captchaFailedMessage();
  }
  if (phase === 'expired') {
    return captchaExpiredMessage();
  }
  return captchaRequiredMessage();
}

export function dismissCaptchaWaitNotice<T extends { message: string; positive: boolean }>(
  notice: T | null,
  token: string | null,
): T | null {
  if (!token || !notice || notice.positive) {
    return notice;
  }
  if (notice.message === captchaRequiredMessage()) {
    return null;
  }
  return notice;
}

/** True se o token pode ser enviado (vazio = ok enquanto Auth não exige captcha). */
export function canSubmitWithCaptcha(token: string | null | undefined, enforcedByUi: boolean) {
  if (!enforcedByUi) {
    return true;
  }
  return Boolean(token && token.trim().length > 0);
}

/**
 * Soft-gate alinhado ao enforcement futuro do Dashboard:
 * com site key no build, o cliente exige token antes do Auth.
 * Sem site key, não bloqueia (merge seguro até o owner publicar a key).
 */
export function captchaSoftGateBlocksSubmit(token: string | null | undefined) {
  return !canSubmitWithCaptcha(token, isTurnstileConfigured());
}

/** Native + web: iOS/Android sem Turnstile real = NOT APPROVED para CAPTCHA ON. */
export function captchaNativeNotApprovedNote() {
  return 'CAPTCHA Turnstile aprovado apenas no web (utime.app.br). iOS/Android: NOT APPROVED sem teste em device com WebView/Turnstile.';
}
