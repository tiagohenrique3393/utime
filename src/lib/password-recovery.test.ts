import {
  PASSWORD_RESET_GENERIC_OK,
  PASSWORD_RESET_REDIRECT,
  recoveryBootstrapScript,
  stripAuthSecretsFromSearch,
} from '@/lib/auth-recovery';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(PASSWORD_RESET_REDIRECT, 'https://utime.app.br/redefinir-senha', 'redirect fixo');
assertEqual(PASSWORD_RESET_GENERIC_OK.includes('Se existir uma conta'), true, 'anti-enum');
assertEqual(PASSWORD_RESET_GENERIC_OK.toLowerCase().includes('não encontramos'), false, 'sem leak negativo');
assertEqual(stripAuthSecretsFromSearch('?token_hash=abc&type=recovery&utm=1'), '?utm=1', 'query sem token');
assertEqual(stripAuthSecretsFromSearch('?access_token=abc&refresh_token=def'), '', 'tokens de hash-query somem');
assertEqual(stripAuthSecretsFromSearch('?tipo=semana'), '?tipo=semana', 'parametro do app permanece');

const script = recoveryBootstrapScript();
assertEqual(script.includes("+'/redefinir-senha'+search"), false, 'não recoloca a query crua');
assertEqual(script.includes('+search'), false, 'search não é concatenada');
assertEqual(script.includes('sessionStorage.setItem'), true, 'guarda a url antes de limpar');
assertEqual(script.includes('history.replaceState'), true, 'limpa a barra');

function runBootstrap(href: string): { replaced: string | null; stashed: string | null } {
  const url = new URL(href);
  const stored = new Map<string, string>();
  const state: { replaced: string | null } = { replaced: null };
  const runner = new Function('window', 'sessionStorage', 'URLSearchParams', 'history', script);
  runner(
    { location: { pathname: url.pathname, hash: url.hash, search: url.search, href } },
    {
      setItem(key: string, value: string) {
        stored.set(key, value);
      },
      getItem(key: string) {
        return stored.get(key) ?? null;
      },
    },
    URLSearchParams,
    {
      replaceState(_state: unknown, _title: string, next: string) {
        state.replaced = next;
      },
    },
  );
  return { replaced: state.replaced, stashed: stored.get('utime.recovery-url') ?? null };
}

const tokenHash = runBootstrap('https://utime.app.br/redefinir-senha?token_hash=deadbeef&type=recovery');
assertEqual(tokenHash.replaced, '/redefinir-senha', 'token_hash sai da barra');
assertEqual(tokenHash.stashed?.includes('deadbeef') ?? false, true, 'token fica só na aba');
assertEqual(tokenHash.replaced?.includes('deadbeef') ?? false, false, 'barra sem o token');

const hashToken = runBootstrap(
  'https://utime.app.br/redefinir-senha#access_token=deadbeef&refresh_token=cafebabe&type=recovery',
);
assertEqual(hashToken.replaced, '/redefinir-senha', 'hash de recovery sai da barra');
assertEqual(hashToken.replaced?.includes('deadbeef') ?? false, false, 'access_token fora da barra');

const signup = runBootstrap('https://utime.app.br/#access_token=deadbeef&type=signup');
assertEqual(signup.replaced, null, 'confirmação de cadastro não vira recuperação');

const plain = runBootstrap('https://utime.app.br/entrar?utm=1');
assertEqual(plain.replaced, null, 'página comum não é reescrita');

console.log('password-recovery-ok');
