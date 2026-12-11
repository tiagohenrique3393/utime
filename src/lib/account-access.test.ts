import { resolveAccountAccess } from '@/lib/account-access';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

const francineGoogleOnly = resolveAccountAccess({
  email: 'francine@example.com',
  identities: [{ provider: 'google' }],
  app_metadata: { provider: 'google', providers: ['google'] },
});
assertEqual(francineGoogleOnly.google, true, 'google only google');
assertEqual(francineGoogleOnly.password, false, 'google only sem password identity');
assertEqual(francineGoogleOnly.needsPassword, true, 'google only precisa senha');

const identitiesMissingButMetaGoogle = resolveAccountAccess({
  email: 'francine@example.com',
  identities: [],
  app_metadata: { provider: 'google', providers: ['google'] },
});
assertEqual(identitiesMissingButMetaGoogle.google, true, 'meta google');
assertEqual(identitiesMissingButMetaGoogle.needsPassword, true, 'meta google precisa senha');
assertEqual(identitiesMissingButMetaGoogle.password, false, 'meta google nao inventa password');

const emptyIdentitiesEmailOnly = resolveAccountAccess({
  email: 'tiago@example.com',
  identities: [],
  app_metadata: { provider: 'email', providers: ['email'] },
});
assertEqual(emptyIdentitiesEmailOnly.needsPassword, false, 'email meta nao precisa');

const legacyEmpty = resolveAccountAccess({
  email: 'legado@example.com',
  identities: null,
  app_metadata: {},
});
assertEqual(legacyEmpty.password, true, 'legado email sem identities = password');
assertEqual(legacyEmpty.needsPassword, false, 'legado nao mostra definir');

const both = resolveAccountAccess({
  email: 'both@example.com',
  identities: [{ provider: 'google' }, { provider: 'email' }],
  app_metadata: { providers: ['google', 'email'] },
});
assertEqual(both.needsPassword, false, 'ja tem email identity');
assertEqual(both.password, true, 'password true');

assertEqual(resolveAccountAccess(null).needsPassword, false, 'null');

console.log('account-access-ok');
