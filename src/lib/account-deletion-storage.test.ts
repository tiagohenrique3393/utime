import { isMissingAvatarStorageError } from '@/lib/account-deletion';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(
  isMissingAvatarStorageError({ statusCode: '404', message: 'Bucket not found', error: 'Bucket not found' }),
  true,
  'bucket not found',
);
assertEqual(isMissingAvatarStorageError({ message: 'NoSuchBucket' }), true, 'nosuchbucket');
assertEqual(isMissingAvatarStorageError({ message: 'jwt expired', statusCode: '401' }), false, 'sessao');
assertEqual(isMissingAvatarStorageError(null), false, 'null');

console.log('account-deletion-storage-ok');
