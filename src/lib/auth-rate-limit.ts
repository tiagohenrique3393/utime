/**
 * Cooldown de UX no cliente — NÃO substitui rate limits do Supabase Auth.
 * Defaults Auth (Free / docs 2026-12): ~30 signup/login/recover por IP / 5 min;
 * recover/signup confirmation ~60s por usuário; e-mail built-in ~2/h sem SMTP custom.
 */

const DEFAULT_COOLDOWN_MS = 2500;

const lastAttemptAt = new Map<string, number>();

export function authCooldownRemainingMs(bucket: string, now = Date.now(), cooldownMs = DEFAULT_COOLDOWN_MS) {
  const last = lastAttemptAt.get(bucket);
  if (last == null) {
    return 0;
  }
  const elapsed = now - last;
  if (elapsed >= cooldownMs) {
    return 0;
  }
  return cooldownMs - elapsed;
}

export function markAuthAttempt(bucket: string, now = Date.now()) {
  lastAttemptAt.set(bucket, now);
}

export function authCooldownMessage(remainingMs: number) {
  const seconds = Math.max(1, Math.ceil(remainingMs / 1000));
  return `Aguarde ${seconds}s antes de tentar de novo.`;
}

export function isAuthRateLimitError(message: string) {
  const text = message.toLowerCase();
  return (
    text.includes('rate limit') ||
    text.includes('too many') ||
    text.includes('over_request_rate_limit') ||
    text.includes('over_email_send_rate_limit') ||
    text.includes('email rate limit exceeded')
  );
}

export function authRateLimitUserMessage() {
  return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
}
