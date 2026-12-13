/** Redirect fixo de recovery — também listado em Auth URL Configuration. */
export const PASSWORD_RESET_REDIRECT = 'https://utime.app.br/redefinir-senha';

/** Mensagem genérica anti-enumeração (mesmo tom se o e-mail existir ou não). */
export const PASSWORD_RESET_GENERIC_OK =
  'Se existir uma conta com este e-mail, enviamos um link para redefinir a senha. Abra-o neste aparelho.';

const AUTH_SECRET_QUERY_KEYS = ['access_token', 'refresh_token', 'token_hash', 'code'] as const;

/** Remove segredos de Auth da query. Mantém parâmetros que não são token. */
export function stripAuthSecretsFromSearch(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hadSecret = AUTH_SECRET_QUERY_KEYS.some((key) => params.has(key));
  for (const key of AUTH_SECRET_QUERY_KEYS) {
    params.delete(key);
  }
  const type = params.get('type');
  if (
    hadSecret ||
    type === 'recovery' ||
    type === 'signup' ||
    type === 'magiclink' ||
    type === 'invite' ||
    type === 'email_change'
  ) {
    params.delete('type');
  }
  const next = params.toString();
  return next ? `?${next}` : '';
}

export function urlHasAuthSecret(url: string): boolean {
  return (
    url.includes('access_token=') ||
    url.includes('refresh_token=') ||
    url.includes('token_hash=') ||
    /[?&#]code=/.test(url)
  );
}

/**
 * Roda no <head> antes do bundle, analytics e referrer da navegação seguinte.
 * Guarda a URL só em sessionStorage (memória da aba) e tira os tokens da barra.
 * Não trata confirmação de cadastro (type=signup) como recuperação.
 */
export function recoveryBootstrapScript(): string {
  return `(function(){try{var path=window.location.pathname||'/';var hash=window.location.hash||'';var search=window.location.search||'';var onReset=path==='/redefinir-senha'||path==='/redefinir-senha/';var recovery=hash.indexOf('type=recovery')!==-1||search.indexOf('type=recovery')!==-1||search.indexOf('token_hash=')!==-1||(onReset&&(hash.indexOf('access_token=')!==-1||search.indexOf('code=')!==-1||search.indexOf('access_token=')!==-1));if(!recovery)return;sessionStorage.setItem('utime.recovery-url',window.location.href);var params=new URLSearchParams(search.charAt(0)==='?'?search.slice(1):search);['access_token','refresh_token','token_hash','code','type'].forEach(function(k){params.delete(k);});var next=params.toString();history.replaceState(null,'','/redefinir-senha'+(next?'?'+next:''));}catch(e){}})();`;
}
