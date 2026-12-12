import {
  isEmailOwnershipProvenByAuthClaim,
  softEmailReminderCopy,
  softEmailStatus,
  sensitiveOpsTrustNote,
} from '@/lib/soft-email-verification';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(softEmailStatus(null), 'unknown', 'null');
assertEqual(softEmailStatus({ email: 'a@b.com' }), 'unconfirmed', 'unconfirmed');
assertEqual(
  softEmailStatus({ email: 'a@b.com', email_confirmed_at: '2026-01-01' }),
  'confirmed_claim',
  'claim',
);
assertEqual(isEmailOwnershipProvenByAuthClaim({ email_confirmed_at: 'x' }), false, 'never proof');
assertEqual(Boolean(softEmailReminderCopy('unconfirmed')?.title), true, 'reminder');
assertEqual(softEmailReminderCopy('confirmed_claim'), null, 'no reminder');
assertEqual(sensitiveOpsTrustNote().includes('reautenticação'), true, 'trust note');

console.log('soft-email-verification-ok');
