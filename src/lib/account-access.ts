/** Detecção de provedores Auth — sem side effects. */

export type AccountAccessSnapshot = {
  email: string;
  /** Tem identity `email` (senha) — não confundir com ter endereço de e-mail. */
  password: boolean;
  google: boolean;
  /** Google presente e sem identity e-mail/senha → precisa Definir senha. */
  needsPassword: boolean;
};

type AuthUserLike = {
  email?: string | null;
  identities?: { provider?: string | null }[] | null;
  app_metadata?: Record<string, unknown> | null;
};

function metaProviderList(meta: Record<string, unknown> | null | undefined): string[] {
  if (!meta) {
    return [];
  }
  const list: string[] = [];
  if (typeof meta.provider === 'string' && meta.provider) {
    list.push(meta.provider);
  }
  const providers = meta.providers;
  if (Array.isArray(providers)) {
    for (const value of providers) {
      if (typeof value === 'string' && value) {
        list.push(value);
      }
    }
  }
  return list;
}

/**
 * Resolve provedores a partir de identities + fallback app_metadata.
 *
 * Bug corrigido: NÃO tratar `email` string + identities vazias como “já tem senha”
 * quando o login é Google (metadata/identity). Isso escondia Definir senha da Francine.
 */
export function resolveAccountAccess(user: AuthUserLike | null | undefined): AccountAccessSnapshot {
  if (!user) {
    return { email: '', password: false, google: false, needsPassword: false };
  }

  const email = (user.email ?? '').trim();
  const identityProviders = (user.identities ?? [])
    .map((identity) => identity.provider)
    .filter((provider): provider is string => typeof provider === 'string' && provider.length > 0);

  const providers = new Set([...identityProviders, ...metaProviderList(user.app_metadata)]);
  const google = providers.has('google');
  const hasEmailIdentity = identityProviders.includes('email');

  // Senha só se houver identity email explícita.
  // Legado: identities ausentes E sem Google → conta e-mail/senha antiga.
  const password =
    hasEmailIdentity || (identityProviders.length === 0 && !google && email.length > 0);

  return {
    email,
    password,
    google,
    needsPassword: google && !hasEmailIdentity,
  };
}
