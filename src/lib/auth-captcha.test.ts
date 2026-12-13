import {
  canSubmitWithCaptcha,
  captchaFailedMessage,
  captchaHintForPhase,
  captchaRequiredMessage,
  dismissCaptchaWaitNotice,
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
assertEqual(captchaHintForPhase('checking'), null, 'checagem invisível sem aviso');
assertEqual(captchaHintForPhase('passed'), null, 'sucesso não mantém o aviso');
assertEqual(captchaHintForPhase('interactive'), captchaRequiredMessage(), 'interação pede espera');
assertEqual(captchaHintForPhase('error'), captchaFailedMessage(), 'falha não usa o texto de espera');
assertEqual(
  dismissCaptchaWaitNotice({ message: captchaRequiredMessage(), positive: false }, 'token-ok'),
  null,
  'aviso some quando o token chega',
);
assertEqual(
  dismissCaptchaWaitNotice({ message: 'E-mail ou senha incorretos.', positive: false }, 'token-ok')?.message,
  'E-mail ou senha incorretos.',
  'outro erro permanece',
);

console.log('auth-captcha-ok');
