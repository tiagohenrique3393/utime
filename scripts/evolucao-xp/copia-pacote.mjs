// Peças da cópia externa que não falam com nada de fora: cifra, conferência e SQL de restauração.
import { Buffer } from 'node:buffer';
import { createCipheriv, createDecipheriv, createHash, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';

export class Recusado extends Error {}
export const exigir = (certo, texto) => {
  if (!certo) throw new Recusado(texto);
};
export const sha256 = (conteudo) => createHash('sha256').update(conteudo).digest('hex');
const md5 = (texto) => createHash('md5').update(texto).digest('hex');

const VOLTAS = 600000;
const derivar = (frase, sal, tamanho) => pbkdf2Sync(frase, sal, VOLTAS, tamanho, 'sha256');

/**
 * AES-256-CBC no formato do "openssl enc -pbkdf2", para abrir sem este programa, e HMAC-SHA-256 do arquivo cifrado
 * inteiro com outra chave da mesma frase. Quem altera um byte não consegue refazer o HMAC sem a frase.
 */
export function cifrar(pacote, frase, nome) {
  const sal = randomBytes(8);
  const chaves = derivar(frase, sal, 48);
  const aes = createCipheriv('aes-256-cbc', chaves.subarray(0, 32), chaves.subarray(32));
  const fechado = Buffer.concat([Buffer.from('Salted__'), sal, aes.update(pacote), aes.final()]);
  const salDoHmac = randomBytes(8);
  const hmac = createHmac('sha256', derivar(frase, salDoHmac, 32)).update(fechado).digest('hex');
  const ficha = `arquivo: ${nome}
sha256: ${sha256(fechado)}
sal-do-hmac: ${salDoHmac.toString('hex')}
hmac-sha256: ${hmac}

Guarde junto do arquivo .enc. Não contém a frase nem dados pessoais. Como abrir: docs/evolucao-xp-publicacao.md.
`;
  return { fechado, ficha };
}

export function decifrar(fechado, ficha, frase) {
  const campo = (nome) => new RegExp(`^${nome}: ([0-9a-f]+)$`, 'm').exec(ficha)?.[1] ?? '';
  exigir(campo('sal-do-hmac').length === 16 && campo('hmac-sha256').length === 64, 'A ficha de conferência está incompleta.');
  exigir(sha256(fechado) === campo('sha256'), 'O arquivo não é o mesmo que foi gravado (SHA-256 diferente).');
  const calculado = createHmac('sha256', derivar(frase, Buffer.from(campo('sal-do-hmac'), 'hex'), 32)).update(fechado).digest();
  exigir(timingSafeEqual(calculado, Buffer.from(campo('hmac-sha256'), 'hex')), 'A frase não é a desta cópia, ou o arquivo foi alterado (HMAC diferente). Nada foi aberto.');
  const chaves = derivar(frase, fechado.subarray(8, 16), 48);
  const aes = createDecipheriv('aes-256-cbc', chaves.subarray(0, 32), chaves.subarray(32));
  return Buffer.concat([aes.update(fechado.subarray(16)), aes.final()]);
}

/** Refaz aqui a conta de linhas e o resumo que o banco calculou no mesmo instante. */
export function conferirDados(dados) {
  exigir(dados?.formato === 2 && Array.isArray(dados.tabelas) && dados.estrutura?.length, 'A resposta não tem o formato esperado.');
  for (const nome of ['auth.users', 'auth.identities', 'storage.buckets', 'storage.objects', 'public.profiles']) {
    exigir(dados.tabelas.some((item) => item.nome === nome), `A resposta não trouxe ${nome}.`);
  }
  for (const { nome, linhas, resumo, conteudo } of dados.tabelas) {
    const calculado = conteudo.length ? md5(conteudo.map(md5).sort().join('')) : '-';
    exigir(conteudo.length === linhas && calculado === resumo, `A tabela ${nome} chegou diferente do que o banco enviou.`);
  }
}

const citar = (nome) => `"${nome.replaceAll('"', '""')}"`;
const texto = (valor) => `'${String(valor).replaceAll("'", "''")}'`;
const paraCopy = (linha) => linha.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t');

function carregar({ nome, colunas, conteudo }) {
  if (!conteudo.length) return '';
  const [esquema, tabela] = nome.split(/\.(.*)/s);
  return `create type pg_temp.forma as (${colunas.map(([coluna, tipo]) => `${citar(coluna)} ${tipo}`).join(', ')});
create temporary table chegada (linha text);
copy pg_temp.chegada from stdin;
${conteudo.map(paraCopy).join('\n')}
\\.
insert into ${citar(esquema)}.${citar(tabela)} (${colunas.map(([coluna]) => citar(coluna)).join(', ')}) overriding system value
select ${colunas.map(([coluna]) => `(r).${citar(coluna)}`).join(', ')} from (select linha::pg_temp.forma as r from pg_temp.chegada offset 0) x;
drop table pg_temp.chegada;
drop type pg_temp.forma;`;
}

/** Um arquivo só, para "psql --single-transaction" num projeto novo e vazio. Dados antes de chaves e gatilhos, como o pg_dump. */
export function sqlDeRestauracao(dados) {
  const da = (esquema) => dados.tabelas.filter((item) => item.nome.startsWith(`${esquema}.`)).sort((a, b) => (b.nome === 'auth.users' || b.nome === 'storage.buckets') - (a.nome === 'auth.users' || a.nome === 'storage.buckets'));
  const fase = (numero) => dados.estrutura.filter(([qual]) => qual === numero).map(([, sql]) => sql);
  return [
    `-- UTime: restauração da cópia de ${dados.feitaEm}. Só para um projeto Supabase NOVO e vazio.`,
    "set client_min_messages = warning; set search_path = ''; set check_function_bodies = off;",
    "set timezone = 'UTC'; set datestyle = 'ISO, YMD'; set intervalstyle = 'postgres'; set bytea_output = 'hex';",
    ...da('auth').map(carregar),
    // O serviço de login não aceita nulo nestes códigos. Eles não vêm na cópia de propósito.
    "update auth.users set confirmation_token = coalesce(confirmation_token, ''), recovery_token = coalesce(recovery_token, ''), email_change_token_new = coalesce(email_change_token_new, ''), email_change = coalesce(email_change, '');",
    ...fase(1),
    ...da('public').map(carregar),
    ...dados.sequencias.map(({ nome, valor, usada }) => `select pg_catalog.setval(${texto(nome)}, ${valor}, ${usada});`),
    ...fase(2),
    'set session_replication_role = replica;',
    ...da('storage').map(carregar),
    'reset session_replication_role;',
    '',
  ].filter((item, posicao, todos) => item || posicao === todos.length - 1).join('\n');
}

/** O que precisa ser igual na origem e no restaurado. Extensões a mais no destino não contam. */
export function diferencas(origem, volta) {
  const itens = (dados) => new Set([
    ...dados.tabelas.map(({ nome, colunas, linhas, resumo }) => `tabela ${nome} ${JSON.stringify(colunas)} ${linhas} ${resumo}`),
    ...dados.sequencias.map(({ nome, valor, usada }) => `sequência ${nome} ${valor} ${usada}`),
    ...dados.estrutura.map(([, sql]) => sql),
  ]);
  const [antes, depois] = [itens(origem), itens(volta)];
  return [
    ...[...antes].filter((item) => !depois.has(item)).map((item) => `faltou: ${item.slice(0, 160)}`),
    ...[...depois].filter((item) => !antes.has(item) && !item.startsWith('create extension')).map((item) => `sobrou: ${item.slice(0, 160)}`),
  ];
}
