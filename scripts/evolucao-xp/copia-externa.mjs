#!/usr/bin/env node
// Cópia externa, cifrada e conferida. Só lê a origem, e só pela função temporária utime_copia_externa.
//
//   node scripts/evolucao-xp/copia-externa.mjs copiar --ref=<ref> --saida=<pasta fora do repositório>
//   node scripts/evolucao-xp/copia-externa.mjs conferir --arquivo=<cópia>.tar.gz.enc
//   node scripts/evolucao-xp/copia-externa.mjs ensaiar --arquivo=<cópia>.tar.gz.enc
//   node scripts/evolucao-xp/copia-externa.mjs provar-fim --ref=<ref>
//
// "ensaiar" monta em Docker um Supabase descartável e sem internet (banco, login, REST e Storage), restaura,
// compara tudo com a origem, abre uma sessão em cada conta e reabre as fotos pelo Storage.
// "provar-fim" usa o código depois do encerramento e só aprova se a função não existir mais.
//
// Variáveis (nunca na linha de comando):
//   UTIME_COPIA_SENHA_LEITURA  código mostrado por BACKUP-PROD-acesso-temporario-de-leitura.sql
//   UTIME_COPIA_CIFRA          frase inventada pelo owner, 16 letras ou mais; sem ela a cópia não abre
//   UTIME_ENSAIO_EMAIL e UTIME_ENSAIO_SENHA  opcionais: provam também o login com a senha original de uma conta
//
// A produção só é aceita com --producao-autorizada, depois do SIM do owner.
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Recusado, cifrar, conferirDados, decifrar, diferencas, exigir, sha256, sqlDeRestauracao } from './copia-pacote.mjs';
import { CHAVE_PUBLICA_DA_PRODUCAO, PRODUCAO } from './staging-acesso.mjs';

const IMAGEM = 'public.ecr.aws/supabase/postgres:17.12.0.012';
const IMAGEM_LOGIN = 'public.ecr.aws/supabase/gotrue:v2.200.0';
const IMAGEM_STORAGE = 'public.ecr.aws/supabase/storage-api:v1.112.34';
const IMAGEM_REST = 'public.ecr.aws/supabase/postgrest:v16.8';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const acao = process.argv[2];
const opcao = (nome) => process.argv.find((item) => item.startsWith(`--${nome}=`))?.slice(nome.length + 3) ?? '';

const segredos = [];
const limpar = (texto) => segredos.reduce((saida, valor) => saida.split(valor).join('[oculto]'), String(texto));

function rodar(comando, argumentos, { ambiente = {}, entrada, bruto = false } = {}) {
  const feito = spawnSync(comando, argumentos, {
    input: entrada,
    encoding: bruto ? 'buffer' : 'utf8',
    maxBuffer: 2 ** 30,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...ambiente },
  });
  if (feito.status !== 0) throw new Error(limpar(`${comando} falhou: ${String(feito.stderr).trim().slice(0, 1500)}`));
  return bruto ? feito.stdout : feito.stdout.trim();
}

function cifra() {
  const frase = process.env.UTIME_COPIA_CIFRA?.trim() ?? '';
  exigir(frase.length >= 16, 'UTIME_COPIA_CIFRA precisa ter 16 letras ou mais.');
  segredos.push(frase);
  return frase;
}

const resumoDe = (arquivo) => sha256(readFileSync(arquivo));

function arquivosDe(pasta) {
  return readdirSync(pasta, { recursive: true }).map((nome) => join(pasta, String(nome))).filter((nome) => statSync(nome).isFile()).sort();
}

/** Uma chamada HTTPS à função temporária. Nunca mostra o corpo da resposta: num erro, só a situação e o código. */
async function chamarFuncao() {
  const ref = opcao('ref');
  exigir(/^[a-z]{20}$/.test(ref), 'Informe --ref com a referência do projeto.');
  exigir(ref !== PRODUCAO || process.argv.includes('--producao-autorizada'), 'A referência é a da produção. Só com o SIM do owner e --producao-autorizada.');
  const chave = ref === PRODUCAO ? CHAVE_PUBLICA_DA_PRODUCAO : (process.env.STAGING_SUPABASE_ANON_KEY?.trim() ?? '');
  exigir(chave, 'Falta a chave pública do projeto de teste.');
  const codigo = process.env.UTIME_COPIA_SENHA_LEITURA?.trim() ?? '';
  exigir(/^[0-9a-f]{64}$/.test(codigo), 'UTIME_COPIA_SENHA_LEITURA não é o código mostrado pelo arquivo de acesso (64 letras e números).');
  segredos.push(codigo);
  const resposta = await fetch(`https://${ref}.supabase.co/rest/v1/rpc/utime_copia_externa`, {
    method: 'POST',
    redirect: 'error',
    headers: { apikey: chave, 'content-type': 'application/json' },
    body: JSON.stringify({ codigo }),
    signal: AbortSignal.timeout(120000),
  }).catch(() => null);
  exigir(resposta, 'O projeto não respondeu.');
  const dados = await resposta.json().catch(() => null);
  return { ref, situacao: resposta.status, erro: resposta.ok ? '' : String(dados?.code ?? ''), dados };
}

/** O endereço público passa por um cache: o parâmetro força a versão atual de cada foto. */
async function copiarFotos(ref, lista, pasta) {
  const problemas = [];
  const copiadas = [];
  const semArquivo = [];
  let bytes = 0;
  for (const item of lista) {
    const { bucket, nome, tamanho, md5 } = item;
    const destino = resolve(pasta, bucket, nome);
    exigir(destino.startsWith(`${pasta}/`), 'Nome de foto inesperado.');
    const resposta = await fetch(`https://${ref}.supabase.co/storage/v1/object/public/${encodeURIComponent(bucket)}/${caminho(nome)}?copia=${randomBytes(8).toString('hex')}`, { redirect: 'error', signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (!resposta?.ok) {
      const motivo = await resposta?.json().catch(() => null);
      if (resposta?.status === 404 || String(motivo?.statusCode) === '404') semArquivo.push(item);
      else problemas.push(`${problemas.length + 1}: não abriu (${resposta?.status ?? 'sem resposta'})`);
      continue;
    }
    const conteudo = Buffer.from(await resposta.arrayBuffer());
    if (tamanho !== null && conteudo.length !== Number(tamanho)) problemas.push(`${problemas.length + 1}: ${conteudo.length} bytes, mas o Storage registra ${tamanho}`);
    else if (md5 && createHash('md5').update(conteudo).digest('hex') !== md5) problemas.push(`${problemas.length + 1}: conteúdo diferente do registrado no Storage`);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, conteudo);
    copiadas.push(item);
    bytes += conteudo.length;
  }
  exigir(!problemas.length, `A cópia NÃO foi gravada: ${problemas.length} de ${lista.length} fotos com problema.\n  ${problemas.slice(0, 20).join('\n  ')}\nRepita uma vez. Se continuar, a foto já está assim na origem.`);
  return { bytes, copiadas, semArquivo };
}

const caminho = (nome) => nome.split('/').map(encodeURIComponent).join('/');

/** O eTag só é o MD5 do arquivo quando o envio foi feito de uma vez. */
function objetosDe(dados) {
  const espacos = new Map(dados.espacos.map((item) => [item.id, item.publico]));
  return dados.arquivos.map((item) => ({ ...item, publico: espacos.get(item.bucket) === true, md5: /^"?([0-9a-f]{32})"?$/.exec(item.etiqueta ?? '')?.[1] ?? null }));
}

const contar = (dados, nome) => dados.tabelas.find((item) => item.nome === nome)?.linhas ?? 0;

async function copiar() {
  const frase = cifra();
  const saida = resolve(opcao('saida') || '.');
  exigir(relative(raiz, saida).startsWith('..'), 'A cópia tem dados pessoais e nunca pode ficar dentro do repositório. Informe --saida.');
  mkdirSync(saida, { recursive: true });
  const { ref, situacao, erro, dados } = await chamarFuncao();
  exigir(erro !== 'PGRST202', 'O acesso temporário não existe neste projeto. Rode o arquivo que o cria.');
  exigir(erro !== '42501', 'O código foi recusado: não é o deste acesso, ou passou de 24 horas.');
  exigir(situacao === 200, `O projeto não entregou a cópia (${situacao} ${erro}).`);
  conferirDados(dados);

  // Memória, e não disco: o conteúdo aberto some com o processo.
  const pasta = mkdtempSync('/dev/shm/utime-copia-');
  chmodSync(pasta, 0o700);
  try {
    const objetos = objetosDe(dados);
    const privados = Object.entries(Object.groupBy(objetos.filter((item) => !item.publico), (item) => item.bucket)).map(([bucket, itens]) => ({ bucket, arquivos: itens.length }));
    const { bytes, copiadas, semArquivo } = await copiarFotos(ref, objetos.filter((item) => item.publico), join(pasta, 'fotos'));
    const gravar = (nome, conteudo) => writeFileSync(join(pasta, nome), typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo, null, 1));
    const linhas = dados.tabelas.reduce((soma, item) => soma + item.linhas, 0);
    gravar('dados.json', dados);
    gravar('restaurar.sql', sqlDeRestauracao(dados));
    gravar('fotos.json', copiadas);
    gravar('SOBRE.json', { ref, feitaEm: dados.feitaEm, servidor: dados.servidor, tabelas: dados.tabelas.length, linhas, contas: contar(dados, 'auth.users'), fotos: copiadas.length, registrosSemArquivo: semArquivo.length, arquivosPrivadosForaDaCopia: privados, agendamentos: dados.agendamentos, foraDaCopia: { linhas: dados.fora, esquemas: dados.esquemasDeFora, papeis: dados.papeisProprios, gatilhos: dados.gatilhosDeFora, ajustes: dados.ajustesProprios } });
    gravar('CONFERENCIA.txt', `${arquivosDe(pasta).map((nome) => `${resumoDe(nome)}  ${relative(pasta, nome)}`).join('\n')}\n`);

    const final = join(saida, `utime-${ref}-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz.enc`);
    const { fechado, ficha } = cifrar(rodar('tar', ['-C', pasta, '-czf', '-', '.'], { bruto: true }), frase, final.split('/').at(-1));
    writeFileSync(final, fechado, { mode: 0o600 });
    writeFileSync(`${final}.conferencia.txt`, ficha);
    decifrar(readFileSync(final), readFileSync(`${final}.conferencia.txt`, 'utf8'), frase);
    console.log(`COPIA PRONTA. ${dados.tabelas.length} tabelas, ${linhas} linhas, ${contar(dados, 'auth.users')} contas, ${copiadas.length} fotos (${bytes} bytes, ${copiadas.filter((item) => item.md5).length} com o MD5 igual ao do Storage).`);
    if (semArquivo.length) console.log(`ATENÇÃO: ${semArquivo.length} registros de foto sem arquivo na origem. O registro foi copiado; o arquivo já não existia.`);
    for (const item of privados) console.log(`ATENÇÃO: ${item.arquivos} arquivos privados do espaço "${item.bucket}" NÃO entraram na cópia.`);
    const fora = [...dados.fora.map((item) => `${item.tabela} (${item.linhas})`), ...dados.esquemasDeFora, ...dados.papeisProprios, ...dados.gatilhosDeFora];
    console.log(`Fora da cópia: ${fora.join(', ') || 'nada'}.`);
    console.log(`Arquivo cifrado: ${final} (${fechado.length} bytes)`);
    console.log(`SHA-256: ${sha256(fechado)}`);
    console.log('Ela só vale depois de "ensaiar" responder ENSAIO APROVADO.');
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

async function provarFim() {
  const { situacao, erro } = await chamarFuncao();
  exigir(situacao === 404 && erro === 'PGRST202', `O acesso NÃO está comprovadamente encerrado (${situacao} ${erro}). Rode o arquivo de encerramento.`);
  console.log('CÓDIGO MORTO. A função não existe mais e o código antigo não abre nada.');
}

// Roda dentro do container do Storage, que já tem Node: a rede do ensaio não é alcançável de fora.
const MENSAGEIRO = `
let texto = ''; for await (const parte of process.stdin) texto += parte;
const saida = [];
for (const { url, metodo = 'GET', cabecalhos = {}, corpo } of JSON.parse(texto)) {
  try {
    const r = await fetch(url, { method: metodo, headers: cabecalhos, body: corpo === undefined ? undefined : Buffer.from(corpo, 'base64'), signal: AbortSignal.timeout(30000) });
    saida.push({ status: r.status, tipo: r.headers.get('content-type'), corpo: Buffer.from(await r.arrayBuffer()).toString('base64') });
  } catch (erro) { saida.push({ status: 0, tipo: '', corpo: '' }); }
}
process.stdout.write(JSON.stringify(saida));`;

function abrirPacote(arquivo, frase, pasta) {
  exigir(existsSync(arquivo), 'Informe --arquivo com a cópia.');
  exigir(existsSync(`${arquivo}.conferencia.txt`), 'Falta o arquivo .conferencia.txt que acompanha a cópia.');
  const pacote = decifrar(readFileSync(arquivo), readFileSync(`${arquivo}.conferencia.txt`, 'utf8'), frase);
  rodar('tar', ['-C', pasta, '-xzf', '-'], { entrada: pacote });
  for (const linha of readFileSync(join(pasta, 'CONFERENCIA.txt'), 'utf8').trim().split('\n')) {
    const [resumo, nome] = linha.split('  ');
    exigir(existsSync(join(pasta, nome)) && resumoDe(join(pasta, nome)) === resumo, 'Um arquivo de dentro da cópia não confere.');
  }
  const dados = JSON.parse(readFileSync(join(pasta, 'dados.json'), 'utf8'));
  conferirDados(dados);
  return { sobre: JSON.parse(readFileSync(join(pasta, 'SOBRE.json'), 'utf8')), dados };
}

function conferir() {
  const pasta = mkdtempSync('/dev/shm/utime-ensaio-');
  try {
    const { sobre } = abrirPacote(resolve(opcao('arquivo')), cifra(), pasta);
    console.log(`CÓPIA ÍNTEGRA. ${sobre.ref}, ${sobre.feitaEm}: ${sobre.tabelas} tabelas, ${sobre.linhas} linhas, ${sobre.contas} contas, ${sobre.fotos} fotos.`);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

function esperar(pronto, texto) {
  for (let vez = 0; !pronto(); vez += 1) {
    exigir(vez < 120, texto);
    spawnSync('sleep', ['1']);
  }
}

/** Um Supabase inteiro, sem porta publicada e sem saída para a internet. */
function montarSupabase(nome) {
  const senha = randomBytes(16).toString('hex');
  const jwt = randomBytes(32).toString('hex');
  const parte = (objeto) => Buffer.from(JSON.stringify(objeto)).toString('base64url');
  const chave = (role) => {
    const agora = Math.floor(Date.now() / 1000);
    const corpo = `${parte({ alg: 'HS256', typ: 'JWT' })}.${parte({ role, iss: 'ensaio', iat: agora, exp: agora + 7200 })}`;
    return `${corpo}.${createHmac('sha256', jwt).update(corpo).digest('base64url')}`;
  };
  const chaves = { publica: chave('anon'), servico: chave('service_role') };
  segredos.push(senha, jwt, chaves.publica, chaves.servico);
  const banco = (papel) => `postgresql://${papel}:${senha}@banco:5432/postgres`;
  const subir = (servico, imagem, ambiente, extras = []) =>
    rodar('docker', ['run', '-d', '--name', `${nome}-${servico}`, `--network=${nome}`, `--network-alias=${servico}`, ...extras, ...Object.keys(ambiente).flatMap((item) => ['-e', item]), imagem], { ambiente });
  const sql = (texto, opcoes = ['-XAtq'], papel = 'supabase_admin') => rodar('docker', ['exec', '-i', `${nome}-banco`, 'psql', '-h', '/var/run/postgresql', '-U', papel, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', ...opcoes], { entrada: texto });
  const pedir = (pedidos) =>
    JSON.parse(rodar('docker', ['exec', '-i', `${nome}-storage`, 'node', '--input-type=module', '-e', MENSAGEIRO], { entrada: JSON.stringify(pedidos.map((item) => ({ ...item, corpo: item.corpo === undefined ? undefined : Buffer.from(Buffer.isBuffer(item.corpo) ? item.corpo : JSON.stringify(item.corpo)).toString('base64') }))) })).map((item) => {
      const conteudo = Buffer.from(item.corpo, 'base64');
      let dados = null;
      if (/json/.test(item.tipo ?? '')) dados = JSON.parse(conteudo.toString('utf8') || 'null');
      return { status: item.status, conteudo, dados };
    });

  rodar('docker', ['network', 'create', '--internal', nome]);
  subir('banco', IMAGEM, { POSTGRES_PASSWORD: senha }, ['--tmpfs', '/var/lib/postgresql/data']);
  esperar(() => {
    const registros = spawnSync('docker', ['logs', `${nome}-banco`], { encoding: 'utf8' });
    return /init process complete/.test(registros.stdout + registros.stderr) && spawnSync('docker', ['exec', `${nome}-banco`, 'pg_isready', '-h', '/var/run/postgresql'], {}).status === 0;
  }, 'O Postgres do ensaio não abriu.');
  sql(['supabase_auth_admin', 'supabase_storage_admin', 'authenticator'].map((papel) => `alter role ${papel} password '${senha}';`).join('\n'));
  // Login e Storage sobem antes dos dados: eles criam as próprias tabelas, como num projeto novo.
  subir('login', IMAGEM_LOGIN, { GOTRUE_API_HOST: '0.0.0.0', GOTRUE_API_PORT: '9999', API_EXTERNAL_URL: 'http://login:9999', GOTRUE_SITE_URL: 'http://localhost', GOTRUE_DB_DRIVER: 'postgres', GOTRUE_DB_DATABASE_URL: banco('supabase_auth_admin'), GOTRUE_JWT_SECRET: jwt, GOTRUE_JWT_AUD: 'authenticated', GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated', GOTRUE_JWT_ADMIN_ROLES: 'service_role', GOTRUE_JWT_EXP: '3600', GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true', GOTRUE_DISABLE_SIGNUP: 'true', GOTRUE_RATE_LIMIT_VERIFY: '100000' });
  subir('storage', IMAGEM_STORAGE, { ANON_KEY: chaves.publica, SERVICE_KEY: chaves.servico, AUTH_JWT_SECRET: jwt, DATABASE_URL: banco('supabase_storage_admin'), STORAGE_BACKEND: 'file', STORAGE_FILE_BACKEND_PATH: '/mnt', STORAGE_S3_BUCKET: 'ensaio', STORAGE_S3_REGION: 'local', TENANT_ID: 'ensaio', FILE_SIZE_LIMIT: '52428800', IMAGE_TRANSFORMATION_ENABLED: 'false' }, ['--tmpfs', '/mnt']);
  const responde = (url) => () => {
    try {
      return pedir([{ url }])[0].status === 200;
    } catch {
      return false;
    }
  };
  esperar(responde('http://storage:5000/status'), 'O Storage do ensaio não abriu.');
  esperar(responde('http://login:9999/health'), 'O login do ensaio não abriu.');
  const abrirRest = () => {
    subir('rest', IMAGEM_REST, { PGRST_DB_URI: banco('authenticator'), PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: jwt });
    esperar(responde('http://rest:3000/'), 'A REST do ensaio não abriu.');
  };
  return { sql, pedir, chaves, abrirRest };
}

/** Restaura como "postgres", o mesmo papel do editor SQL, e tira uma cópia do restaurado com o mesmo arquivo da origem. */
function restaurar(pasta, dados, { sql }) {
  sql(readFileSync(join(pasta, 'restaurar.sql'), 'utf8'), ['-XAtq', '--single-transaction'], 'postgres');
  const acesso = sql(readFileSync(join(raiz, 'supabase/BACKUP-PROD-acesso-temporario-de-leitura.sql'), 'utf8'), ['-XAtq'], 'postgres');
  const codigo = /([0-9a-f]{64})\s*$/.exec(acesso)?.[1];
  exigir(codigo, 'O acesso temporário não abriu no ensaio.');
  const volta = JSON.parse(sql(`select public.utime_copia_externa('${codigo}');`));
  sql(readFileSync(join(raiz, 'supabase/DROP-PROD-acesso-temporario-de-leitura.sql'), 'utf8'), ['-XAtq'], 'postgres');
  conferirDados(volta);
  const achadas = diferencas(dados, volta);
  exigir(!achadas.length, `O restaurado ficou diferente da origem em ${achadas.length} pontos.\n  ${achadas.slice(0, 20).join('\n  ')}`);
}

/** Envia cada foto pelo Storage, reabre pelo endereço público e compara com o arquivo da cópia. */
function conferirFotos(pasta, { sql, pedir, chaves }) {
  const lista = JSON.parse(readFileSync(join(pasta, 'fotos.json'), 'utf8'));
  const donos = "select md5(coalesce(string_agg(bucket_id || name || coalesce(owner_id, '-'), '|' order by bucket_id, name), '')) from storage.objects;";
  const antes = sql(donos);
  for (const { bucket, nome, tipo, cache } of lista) {
    const conteudo = readFileSync(join(pasta, 'fotos', bucket, nome));
    const objeto = `${encodeURIComponent(bucket)}/${caminho(nome)}`;
    const [envio, volta] = pedir([
      { url: `http://storage:5000/object/${objeto}`, metodo: 'POST', cabecalhos: { authorization: `Bearer ${chaves.servico}`, 'x-upsert': 'true', 'content-type': tipo ?? 'application/octet-stream', ...(cache ? { 'cache-control': cache } : {}) }, corpo: conteudo },
      { url: `http://storage:5000/object/public/${objeto}` },
    ]);
    exigir(envio.status === 200, `O Storage do ensaio não aceitou ${bucket}/${nome} (${envio.status}: ${envio.dados?.message ?? ''}).`);
    exigir(volta.status === 200 && createHash('sha256').update(volta.conteudo).digest('hex') === resumoDe(join(pasta, 'fotos', bucket, nome)), `A foto ${bucket}/${nome} não voltou igual pelo Storage.`);
  }
  exigir(sql(donos) === antes, 'O dono de alguma foto mudou ao voltar pelo Storage.');
  return lista;
}

/**
 * Com a sessão de cada conta: só o próprio perfil, só os próprios contratos, só a própria pasta de fotos.
 * Num espaço público, quem sabe o endereço exato abre a foto; a política impede descobrir o endereço pela lista.
 */
function conferirSessoes(sessoes, fotos, { sql, pedir }) {
  const contratosDe = Object.fromEntries(sql("select user_id, count(*) from public.challenge_contracts group by 1;").split('\n').filter(Boolean).map((linha) => linha.split('|')));
  const comPerfil = new Set(sql('select user_id from public.profiles;').split('\n'));
  const total = { contratos: 0, fotos: 0, fechadas: 0 };
  for (const { id, token } of sessoes) {
    const cabecalhos = { authorization: `Bearer ${token}` };
    const minhas = fotos.filter((item) => item.nome.startsWith(`${id}/`));
    const alheia = fotos.find((item) => !item.nome.startsWith(`${id}/`));
    const listar = (item) => ({ url: `http://storage:5000/object/list/${encodeURIComponent(item.bucket)}`, metodo: 'POST', cabecalhos: { ...cabecalhos, 'content-type': 'application/json' }, corpo: { prefix: dirname(item.nome), limit: 1000 } });
    const abrir = (item) => ({ url: `http://storage:5000/object/authenticated/${encodeURIComponent(item.bucket)}/${caminho(item.nome)}`, cabecalhos });
    const [perfis, contratos, ...arquivos] = pedir([{ url: 'http://rest:3000/profiles?select=user_id', cabecalhos }, { url: 'http://rest:3000/challenge_contracts?select=user_id', cabecalhos }, ...minhas.flatMap((item) => [abrir(item), listar(item)]), ...(alheia ? [listar(alheia)] : [])]);
    exigir(perfis.status === 200 && perfis.dados.length === (comPerfil.has(id) ? 1 : 0) && perfis.dados.every((item) => item.user_id === id), 'Uma conta não viu exatamente o próprio perfil.');
    exigir(contratos.status === 200 && contratos.dados.length === Number(contratosDe[id] ?? 0) && contratos.dados.every((item) => item.user_id === id), 'Uma conta não viu exatamente os próprios contratos.');
    exigir(minhas.every((item, posicao) => arquivos[posicao * 2].status === 200 && arquivos[posicao * 2 + 1].dados?.some?.((achado) => achado.name === item.nome.split('/').at(-1))), 'Uma conta não abriu ou não encontrou a própria foto.');
    if (alheia) {
      exigir(arquivos.at(-1).status === 200 && arquivos.at(-1).dados.length === 0, 'Uma conta conseguiu listar as fotos de outra pessoa.');
      total.fechadas += 1;
    }
    total.contratos += contratos.dados.length;
    total.fotos += minhas.length;
  }
  return total;
}

/** O próprio serviço de login emite um link para cada conta: prova a conta sem conhecer a senha de ninguém. */
function abrirContas({ sql, pedir, chaves }) {
  const contas = JSON.parse(sql("select coalesce(json_agg(json_build_object('id', id, 'email', email) order by created_at), '[]') from auth.users where deleted_at is null and (banned_until is null or banned_until < now()) and coalesce(email, '') <> '';"));
  const json = { 'content-type': 'application/json' };
  const links = pedir(contas.map(({ email }) => ({ url: 'http://login:9999/admin/generate_link', metodo: 'POST', cabecalhos: { ...json, authorization: `Bearer ${chaves.servico}` }, corpo: { type: 'magiclink', email } })));
  exigir(links.every((item) => item.status === 200), `O login não reconheceu ${links.filter((item) => item.status !== 200).length} contas.`);
  const entradas = pedir(links.map((item) => ({ url: 'http://login:9999/verify', metodo: 'POST', cabecalhos: json, corpo: { type: 'magiclink', token_hash: item.dados.hashed_token } })));
  return contas.map(({ id }, posicao) => {
    const entrada = entradas[posicao];
    exigir(entrada.status === 200 && entrada.dados.user.id === id, `Uma conta restaurada não abriu sessão (${entrada.status}).`);
    return { id, token: entrada.dados.access_token };
  });
}

function entrarComSenha(email, senha, { pedir }) {
  const tentar = (valor) => ({ url: 'http://login:9999/token?grant_type=password', metodo: 'POST', cabecalhos: { 'content-type': 'application/json' }, corpo: { email, password: valor } });
  const [errada, certa] = pedir([tentar(`${senha}-errada`), tentar(senha)]);
  exigir(errada.status === 400 && errada.dados?.error_code === 'invalid_credentials', `A senha errada não foi recusada como esperado (${errada.status}).`);
  exigir(certa.status === 200, `A senha original não entrou (${certa.status}).`);
  return { id: certa.dados.user.id, token: certa.dados.access_token };
}

async function ensaiar() {
  const frase = cifra();
  const email = process.env.UTIME_ENSAIO_EMAIL?.trim() ?? '';
  const senha = process.env.UTIME_ENSAIO_SENHA ?? '';
  if (senha) segredos.push(senha);
  exigir(Boolean(email) === Boolean(senha), 'Informe UTIME_ENSAIO_EMAIL e UTIME_ENSAIO_SENHA juntos, ou nenhum.');
  const pasta = mkdtempSync('/dev/shm/utime-ensaio-');
  chmodSync(pasta, 0o700);
  const nome = `utime-ensaio-${randomBytes(4).toString('hex')}`;
  try {
    const { sobre, dados } = abrirPacote(resolve(opcao('arquivo')), frase, pasta);
    const servicos = montarSupabase(nome);
    restaurar(pasta, dados, servicos);
    const semFoto = servicos.sql("select count(*) from public.profiles p where coalesce(p.avatar_path, '') <> '' and not exists (select 1 from storage.objects o where o.name = p.avatar_path);");
    const extras = servicos.sql("select (select count(*) from pg_policies where schemaname in ('public', 'storage')), (select count(*) from pg_proc where pronamespace = 'public'::regnamespace), (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc f on f.oid = t.tgfoid where not tgisinternal and f.pronamespace = 'public'::regnamespace);").split('|');
    const fotos = conferirFotos(pasta, servicos);
    exigir(fotos.length === sobre.fotos, 'Número de fotos diferente.');
    servicos.abrirRest();
    const sessoes = abrirContas(servicos);
    const visto = conferirSessoes(sessoes, fotos, servicos);
    const comSenha = email ? conferirSessoes([entrarComSenha(email, senha, servicos)], fotos, servicos) : null;

    console.log(`ENSAIO APROVADO. ${sobre.tabelas} tabelas e ${sobre.linhas} linhas iguais à origem (${sobre.ref}, ${sobre.feitaEm}).`);
    console.log(`Voltaram também ${extras[0]} políticas, ${extras[1]} funções e ${extras[2]} gatilhos.`);
    console.log(`Contas: ${sessoes.length} de ${sobre.contas} abriram sessão e viram só o próprio perfil e os próprios contratos (${visto.contratos}).`);
    console.log(`Fotos: ${fotos.length} de ${sobre.fotos} reabertas pelo Storage com o mesmo SHA-256; ${visto.fotos} abertas e listadas pela própria conta; ${visto.fechadas} tentativas de listar a pasta de outra pessoa voltaram vazias.`);
    console.log(comSenha ? `Senha: a original entrou e a errada foi recusada na conta de teste (${comSenha.contratos} contratos, ${comSenha.fotos} fotos).` : 'Senha: não testada neste ensaio. As senhas cifradas voltaram iguais às da origem.');
    if (semFoto !== '0') console.log(`ATENÇÃO: ${semFoto} perfis apontam para uma foto que já não existe na origem. O aplicativo mostra a inicial do nome.`);
    for (const item of sobre.arquivosPrivadosForaDaCopia) console.log(`ATENÇÃO: ${item.arquivos} arquivos privados do espaço "${item.bucket}" não estão nesta cópia.`);
  } finally {
    spawnSync('docker', ['rm', '-fv', ...['banco', 'login', 'storage', 'rest'].map((servico) => `${nome}-${servico}`)]);
    spawnSync('docker', ['network', 'rm', nome]);
    rmSync(pasta, { recursive: true, force: true });
  }
}

try {
  if (acao === 'copiar') await copiar();
  else if (acao === 'conferir') conferir();
  else if (acao === 'ensaiar') await ensaiar();
  else if (acao === 'provar-fim') await provarFim();
  else throw new Recusado('Use "copiar", "conferir", "ensaiar" ou "provar-fim".');
} catch (erro) {
  console.error(`${erro instanceof Recusado ? 'RECUSADO' : 'ERRO'}. ${limpar(erro.message)}`);
  process.exitCode = 1;
}
