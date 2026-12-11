import { passwordsMatch, passwordTooShort } from '@/lib/auth-password';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

// Regras do fluxo definir-senha-conta (mesmas checagens de setLoggedInPassword).
assertEqual(passwordTooShort('12345'), true, 'bloqueia curto');
assertEqual(passwordTooShort('123456'), false, 'aceita 6');
assertEqual(passwordsMatch('segredo1', 'segredo1'), true, 'match');
assertEqual(passwordsMatch('segredo1', 'segredo2'), false, 'mismatch');

console.log('set-password-flow-ok');
