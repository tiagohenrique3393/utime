import { configuredSupportEmail, supportMailto, supportUnavailableMessage } from '@/lib/support-channel';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

const previous = process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
assertEqual(configuredSupportEmail(), null, 'sem env nao inventa email');
assertEqual(supportUnavailableMessage().includes('ainda não foi publicado'), true, 'mensagem owner');

process.env.EXPO_PUBLIC_SUPPORT_EMAIL = 'nao-e-email';
assertEqual(configuredSupportEmail(), null, 'email invalido ignorado');

process.env.EXPO_PUBLIC_SUPPORT_EMAIL = 'suporte@example.com';
assertEqual(configuredSupportEmail(), 'suporte@example.com', 'email valido');
const link = supportMailto('suporte@example.com', 'Minha conta');
assertEqual(link.startsWith('mailto:suporte@example.com?'), true, 'mailto');
assertEqual(link.includes(encodeURIComponent('Minha conta')), true, 'categoria no mailto');

if (previous === undefined) {
  delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
} else {
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL = previous;
}

console.log('support-channel-ok');
