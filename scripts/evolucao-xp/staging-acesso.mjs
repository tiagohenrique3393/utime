// Leitura e conferência dos dados de acesso ao projeto de TESTE. Nada aqui se conecta a nada.
export const PRODUCAO = 'svsxqpejzqejcvlshost';
export const CHAVE_PUBLICA_DA_PRODUCAO = 'sb_publishable_vv5aJD1ZdOpZdk3t4M2jfA_e_7i7T2b';
const NOMES = ['STAGING_DATABASE_URL', 'STAGING_SUPABASE_URL', 'STAGING_SUPABASE_ANON_KEY', 'STAGING_TEST_PASSWORD'];
const LOCAIS = ['127.0.0.1', 'localhost'];

export class Recusado extends Error {}
const recusar = (texto) => {
  throw new Recusado(texto);
};

function decodificar(texto) {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}

function corpoDoJwt(chave) {
  try {
    return JSON.parse(Buffer.from(chave.split('.')[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

/** Endereço e chave PÚBLICOS do projeto de teste. Usado pelo instalador e pela versão web de teste. */
export function conferirApi(endereco, chave, { local = false } = {}) {
  let api;
  try {
    api = new URL(endereco);
  } catch {
    recusar('STAGING_SUPABASE_URL não é um endereço válido.');
  }
  const jwt = corpoDoJwt(chave);
  if (api.hostname.startsWith(`${PRODUCAO}.`)) recusar('STAGING_SUPABASE_URL aponta para a PRODUÇÃO. Nada foi executado.');
  if (chave.startsWith('sb_secret_') || jwt?.role === 'service_role') recusar('STAGING_SUPABASE_ANON_KEY é uma chave SECRETA. Troque pela publishable.');
  if (chave === CHAVE_PUBLICA_DA_PRODUCAO || jwt?.ref === PRODUCAO) recusar('STAGING_SUPABASE_ANON_KEY é da PRODUÇÃO. Nada foi executado.');
  if (!chave.startsWith('sb_publishable_') && jwt?.role !== 'anon') recusar('STAGING_SUPABASE_ANON_KEY não parece uma chave publishable.');
  if (local) {
    if (!LOCAIS.includes(api.hostname)) recusar('--local só aceita 127.0.0.1 ou localhost nos dois endereços.');
    return { api, chave, jwt, ref: 'local' };
  }
  const ref = /^([a-z]{20})\.supabase\.co$/.exec(api.hostname)?.[1];
  if (!ref || api.protocol !== 'https:') recusar('STAGING_SUPABASE_URL precisa ser https://<referência>.supabase.co.');
  return { api, chave, jwt, ref };
}

/** Devolve o acesso validado ou lança Recusado. Nenhuma mensagem contém o valor recebido. */
export function lerAcesso(env, { local = false } = {}) {
  const valores = Object.fromEntries(NOMES.map((nome) => [nome, String(env[nome] ?? '').trim()]));
  const faltam = NOMES.filter((nome) => !valores[nome]);
  if (faltam.length) recusar(`Faltam no ambiente: ${faltam.join(', ')}.`);
  for (const nome of NOMES) {
    if (valores[nome].includes(PRODUCAO) || decodificar(valores[nome]).includes(PRODUCAO)) {
      recusar(`${nome} aponta para a PRODUÇÃO. Nada foi executado.`);
    }
  }

  // A senha pode conter "@", ":" ou "/". O último "@" separa a senha do servidor.
  const banco = /^postgres(?:ql)?:\/\/([^:@/]+):(.*)@([^@/:]+):(\d+)\/([^?]+)(?:\?.*)?$/s.exec(valores.STAGING_DATABASE_URL);
  if (!banco) recusar('STAGING_DATABASE_URL não tem o formato de Connect > Session pooler.');
  const [, usuario, senha, servidor, porta, nomeDoBanco] = banco;
  if (/YOUR-PASSWORD|SUA-SENHA/i.test(senha)) recusar('STAGING_DATABASE_URL ainda tem o texto [YOUR-PASSWORD] no lugar da senha.');

  const { api, chave, jwt, ref } = conferirApi(valores.STAGING_SUPABASE_URL, valores.STAGING_SUPABASE_ANON_KEY, { local });
  if (valores.STAGING_TEST_PASSWORD.length < 8) recusar('STAGING_TEST_PASSWORD precisa ter pelo menos 8 caracteres.');

  if (local) {
    if (!LOCAIS.includes(servidor)) recusar('--local só aceita 127.0.0.1 ou localhost nos dois endereços.');
  } else {
    const doPooler = /^postgres\.([a-z]{20})$/.exec(usuario)?.[1];
    const direto = usuario === 'postgres' ? /^db\.([a-z]{20})\.supabase\.co$/.exec(servidor)?.[1] : null;
    if (doPooler && !servidor.endsWith('.pooler.supabase.com')) recusar('O servidor de STAGING_DATABASE_URL não é o Session pooler do Supabase.');
    const refDoBanco = doPooler ?? direto;
    if (!refDoBanco) recusar('STAGING_DATABASE_URL não mostra a referência do projeto. Copie de Connect > Session pooler.');
    if (refDoBanco !== ref) recusar('O banco e o endereço da API são de projetos DIFERENTES. Nada foi executado.');
    if (jwt?.ref && jwt.ref !== ref) recusar('A chave pública é de outro projeto. Nada foi executado.');
    if (porta !== '5432') recusar('Use o Session pooler (porta 5432), não o Transaction pooler.');
  }

  const senhaDoBanco = decodificar(senha);
  return {
    ref,
    local,
    api: api.origin,
    chave,
    senhaDasPessoas: valores.STAGING_TEST_PASSWORD,
    pg: {
      PGHOST: servidor,
      PGPORT: porta,
      PGUSER: decodificar(usuario),
      PGPASSWORD: senhaDoBanco,
      PGDATABASE: decodificar(nomeDoBanco),
      PGSSLMODE: local ? 'prefer' : 'require',
      PGCONNECT_TIMEOUT: '20',
      PGAPPNAME: 'utime-staging',
    },
    segredos: [valores.STAGING_DATABASE_URL, senha, senhaDoBanco, valores.STAGING_TEST_PASSWORD, chave].filter(Boolean),
  };
}

/** Tira segredos e tokens de qualquer texto antes de ele ir para a tela ou para o relatório. */
export function ocultar(texto, segredos) {
  let limpo = String(texto);
  for (const segredo of [...segredos].sort((a, b) => b.length - a.length)) limpo = limpo.split(segredo).join('[oculto]');
  return limpo.replace(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, '[oculto]').replace(/sb_(secret|publishable)_[\w-]+/g, '[oculto]');
}
