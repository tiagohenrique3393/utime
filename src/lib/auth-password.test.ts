import {
  MIN_PASSWORD_LENGTH,
  passwordMismatchMessage,
  passwordsMatch,
  passwordShortMessage,
  passwordTooShort,
} from '@/lib/auth-password';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(MIN_PASSWORD_LENGTH, 6, 'min alinhado ao Auth padrão');
assertEqual(passwordTooShort('12345'), true, '5 chars curto');
assertEqual(passwordTooShort('123456'), false, '6 chars ok');
assertEqual(passwordsMatch('abcdef', 'abcdef'), true, 'iguais');
assertEqual(passwordsMatch('abcdef', 'abcdeg'), false, 'diferentes');
assertEqual(passwordShortMessage().includes(String(MIN_PASSWORD_LENGTH)), true, 'msg min');
assertEqual(passwordMismatchMessage().includes('coincidem'), true, 'msg mismatch');

console.log('auth-password-ok');
