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

/** True se o token pode ser enviado (vazio = ok enquanto Auth não exige captcha). */
export function canSubmitWithCaptcha(token: string | null | undefined, enforcedByUi: boolean) {
  if (!enforcedByUi) {
    return true;
  }
  return Boolean(token && token.trim().length > 0);
}
