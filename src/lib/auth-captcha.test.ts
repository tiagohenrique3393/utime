import {
  canSubmitWithCaptcha,
  captchaFailedMessage,
  captchaRequiredMessage,
  isTurnstileConfigured,
} from '@/lib/auth-captcha';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(typeof captchaRequiredMessage(), 'string', 'required msg');
assertEqual(typeof captchaFailedMessage(), 'string', 'failed msg');
assertEqual(canSubmitWithCaptcha(null, false), true, 'sem enforce ok');
assertEqual(canSubmitWithCaptcha('', true), false, 'enforce sem token');
assertEqual(canSubmitWithCaptcha('tok', true), true, 'enforce com token');
assertEqual(typeof isTurnstileConfigured(), 'boolean', 'configured flag');

console.log('auth-captcha-ok');
