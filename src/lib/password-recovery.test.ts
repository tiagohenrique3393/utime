import { PASSWORD_RESET_GENERIC_OK, PASSWORD_RESET_REDIRECT } from '@/lib/auth-recovery';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(PASSWORD_RESET_REDIRECT, 'https://utime.app.br/redefinir-senha', 'redirect fixo');
assertEqual(PASSWORD_RESET_GENERIC_OK.includes('Se existir uma conta'), true, 'anti-enum');
assertEqual(PASSWORD_RESET_GENERIC_OK.toLowerCase().includes('não encontramos'), false, 'sem leak negativo');

console.log('password-recovery-ok');
