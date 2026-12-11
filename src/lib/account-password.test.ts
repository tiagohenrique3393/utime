import { passwordsMatch, passwordTooShort } from '@/lib/auth-password';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(passwordTooShort('12345'), true, 'curto');
assertEqual(passwordTooShort('abcdef'), false, 'ok 6');
assertEqual(passwordsMatch('abcdef', 'abcdef'), true, 'iguais');
assertEqual(passwordsMatch('abcdef', 'abcdeg'), false, 'diferentes');

console.log('account-password-ok');
