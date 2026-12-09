import {
  configuredSupportEmail,
  OFFICIAL_SUPPORT_EMAIL,
  SUPPORT_SUBJECTS,
  supportMailto,
  supportUnavailableMessage,
} from '@/lib/support-channel';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

const previous = process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
assertEqual(configuredSupportEmail(), OFFICIAL_SUPPORT_EMAIL, 'default oficial');
assertEqual(supportUnavailableMessage().includes('utimesuporte@gmail.com'), true, 'mensagem com email');

process.env.EXPO_PUBLIC_SUPPORT_EMAIL = 'nao-e-email';
assertEqual(configuredSupportEmail(), OFFICIAL_SUPPORT_EMAIL, 'invalido cai no oficial');

process.env.EXPO_PUBLIC_SUPPORT_EMAIL = 'ops@utime.app.br';
assertEqual(configuredSupportEmail(), 'ops@utime.app.br', 'override valido');

const link = supportMailto(OFFICIAL_SUPPORT_EMAIL, SUPPORT_SUBJECTS[0]);
assertEqual(link.startsWith(`mailto:${OFFICIAL_SUPPORT_EMAIL}?`), true, 'mailto');
assertEqual(link.includes(encodeURIComponent(SUPPORT_SUBJECTS[0])), true, 'assunto no mailto');

if (previous === undefined) {
  delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
} else {
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL = previous;
}

console.log('support-channel-ok');
