#!/usr/bin/env node
// Cópia externa, cifrada e conferida do banco. Só lê a origem.
//
//   node scripts/evolucao-xp/copia-externa.mjs copiar --ref=<ref> --saida=<pasta fora do repositório>
//   node scripts/evolucao-xp/copia-externa.mjs ensaiar --arquivo=<cópia>.tar.gz.enc
//
// "ensaiar" monta em Docker um Supabase descartável e sem internet (banco, login, REST e Storage), restaura,
// compara cada tabela e cada foto com a origem, abre uma sessão em cada conta e reabre as fotos pelo Storage.
//
// Variáveis (nunca na linha de comando):
//   UTIME_COPIA_ENDERECO       Connect > Session pooler, com [YOUR-PASSWORD] sem trocar
//   UTIME_COPIA_SENHA_LEITURA  senha mostrada por BACKUP-PROD-acesso-temporario-de-leitura.sql
//   UTIME_COPIA_CIFRA          frase inventada pelo owner, 16 letras ou mais; sem ela a cópia não abre
//   UTIME_ENSAIO_EMAIL e UTIME_ENSAIO_SENHA  opcionais: provam também o login com a senha original de uma conta
//
// A produção só é aceita com --producao-autorizada, depois do SIM do owner.
import { Buffer } from 'node:buffer';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PRODUCAO = 'svsxqpejzqejcvlshost';
const IMAGEM = 'public.ecr.aws/supabase/postgres:17.12.0.012';
const IMAGEM_LOGIN = 'public.ecr.aws/supabase/gotrue:v2.200.0';
const IMAGEM_STORAGE = 'public.ecr.aws/supabase/storage-api:v1.112.34';
const IMAGEM_REST = 'public.ecr.aws/supabase/postgrest:v16.8';
// O esquema public vai inteiro. Destas, só o conteúdo: a estrutura pertence ao Supabase, que a recria sozinho.
const DO_SUPABASE = { 'auth.users': 'utime_saida.users', 'auth.identities': 'utime_saida.identities', 'auth.mfa_factors': 'utime_saida.mfa_factors', 'storage.buckets': 'storage.buckets', 'storage.objects': 'storage.objects' };
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const acao = process.argv[2];
const opcao = (nome) => process.argv.find((item) => item.startsWith(`--${nome}=`))?.slice(nome.length + 3) ?? '';

class Recusado extends Error {}
const exigir = (certo, texto) => {
  if (!certo) throw new Recusado(texto);
};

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

const resumoDe = (arquivo) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');

function arquivosDe(pasta) {
  return readdirSync(pasta, { recursive: true }).map((nome) => join(pasta, String(nome))).filter((nome) => statSync(nome).isFile()).sort();
}

/** Linhas e resumo do conteúdo de cada tabela. O mesmo texto roda na origem e no ensaio. */
const CONTAGEM = `
select format('select %L, count(*), coalesce(md5(string_agg(md5(t::text), '''' order by md5(t::text))), ''-'') from only %I.%I t;', n.nspname || '.' || c.relname, n.nspname, c.relname)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and n.nspname = 'public'
order by 1`;
const contarColunas = (nome, fonte, colunas) => `select '${nome}', count(*), coalesce(md5(string_agg(md5(t::text), '' order by md5(t::text))), '-') from (select ${colunas} from ${fonte}) t;`;
const citar = (nome) => `"${nome.replaceAll('"', '""')}"`;
const COLUNAS = (fonte) => `select coalesce(json_agg(attname order by attnum), '[]') from pg_attribute where attrelid = to_regclass('${fonte}') and attnum > 0 and not attisdropped and attgenerated = '';`;
// O que o UTime criou em cima das tabelas do Supabase e que a cópia do esquema public não leva.
const COMPLEMENTOS = `
select pg_get_triggerdef(t.oid) || ';' from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc f on f.oid = t.tgfoid
where not t.tgisinternal and c.relnamespace in ('auth'::regnamespace, 'storage'::regnamespace) and f.pronamespace = 'public'::regnamespace
union all
select format('create policy %I on %I.%I as %s for %s to %s%s%s;', policyname, schemaname, tablename, permissive, cmd, (select string_agg(quote_ident(papel), ', ') from unnest(roles) papel), ' using (' || qual || ')', ' with check (' || with_check || ')')
from pg_policies where schemaname in ('auth', 'storage')
union all
select format('alter publication %I add table %I.%I;', pubname, schemaname, tablename) from pg_publication_tables where schemaname = 'public' and pubname = 'supabase_realtime';`;
const FORMATO = "set timezone = 'UTC'; set datestyle = 'ISO, YMD'; set intervalstyle = 'postgres'; set bytea_output = 'hex'; set extra_float_digits = 1;";

function lerOrigem() {
  const ref = opcao('ref');
  exigir(/^[a-z]{20}$/.test(ref), 'Informe --ref com a referência do projeto.');
  exigir(ref !== PRODUCAO || process.argv.includes('--producao-autorizada'), 'A referência é a da produção. Só com o SIM do owner e --producao-autorizada.');
  const texto = process.env.UTIME_COPIA_ENDERECO?.trim() ?? '';
  const partes = texto.match(/^postgres(?:ql)?:\/\/([^:@/]+):(.+)@([a-z0-9.-]+):(\d+)\/(\w+)/);
  exigir(partes, 'UTIME_COPIA_ENDERECO não parece o endereço do Session pooler.');
  const [, usuario, senha, host, porta, banco] = partes;
  if (!/^\[[A-Z-]+\]$/.test(senha)) {
    segredos.push(senha);
    throw new Recusado('UTIME_COPIA_ENDERECO contém uma senha. Deixe [YOUR-PASSWORD] sem trocar: a senha principal não é necessária.');
  }
  exigir(host.endsWith('.pooler.supabase.com') && porta === '5432', 'Use o Session pooler, porta 5432.');
  exigir(usuario === `postgres.${ref}`, 'O endereço é de outro projeto.');
  const leitura = process.env.UTIME_COPIA_SENHA_LEITURA?.trim() ?? '';
  exigir(leitura.length >= 32, 'Falta UTIME_COPIA_SENHA_LEITURA.');
  segredos.push(leitura);
  return { ref, ambiente: { PGHOST: host, PGPORT: porta, PGDATABASE: banco, PGUSER: `utime_leitura.${ref}`, PGPASSWORD: leitura, PGSSLMODE: 'require' } };
}

/** pg_dump precisa ser da mesma versão do servidor ou mais novo. Os valores passam pelo ambiente. */
function cliente(programa, argumentos, ambiente, pasta) {
  const versao = Number(spawnSync(programa, ['--version'], { encoding: 'utf8' }).stdout?.match(/(\d+)\./)?.[1] ?? 0);
  if (versao >= 17) return rodar(programa, argumentos, { ambiente });
  const nomes = Object.keys(ambiente).flatMap((nome) => ['-e', nome]);
  return rodar('docker', ['run', '--rm', '--network=host', `--user=${process.getuid()}:${process.getgid()}`, ...nomes, '-v', `${pasta}:${pasta}`, '--entrypoint', programa, IMAGEM, ...argumentos], { ambiente });
}

/** Uma transação somente leitura fica aberta: contagem e cópia enxergam exatamente o mesmo instante. */
async function abrirInstante(ambiente) {
  const sessao = spawn('psql', ['-XAtq', '-v', 'ON_ERROR_STOP=1'], { env: { PATH: process.env.PATH, ...ambiente } });
  let erros = '';
  let fechada = false;
  sessao.stderr.on('data', (parte) => (erros += parte));
  sessao.on('close', () => (fechada = true));
  const perguntar = (sql, bruto = false) =>
    new Promise((certo, errado) => {
      const marca = `fim-${randomBytes(6).toString('hex')}`;
      let texto = '';
      const falhar = () => errado(new Error(limpar(`A leitura falhou: ${erros.trim().slice(0, 800)}`)));
      const ler = (parte) => {
        texto += parte;
        if (texto.includes(marca)) {
          sessao.stdout.off('data', ler);
          sessao.off('close', falhar);
          const resposta = texto.slice(0, texto.indexOf(marca));
          certo(bruto ? resposta : resposta.trim());
        }
      };
      sessao.stdout.on('data', ler);
      sessao.once('close', falhar);
      if (fechada) falhar();
      sessao.stdin.write(`${sql}\n\\echo ${marca}\n`);
    });
  await perguntar(`begin transaction isolation level repeatable read read only; ${FORMATO}`);
  const somente = await perguntar("select current_setting('transaction_read_only'), current_user;");
  exigir(somente === 'on|utime_leitura', `A sessão não é somente leitura com o papel certo (${somente}).`);
  return { perguntar, nome: await perguntar('select pg_export_snapshot();'), fechar: () => sessao.stdin.end('rollback;\n') };
}

/** O endereço público passa por um cache: o parâmetro força a versão atual de cada foto. */
async function copiarFotos(ref, lista, pasta) {
  const problemas = [];
  let bytes = 0;
  let semTamanho = 0;
  for (const { bucket, nome, tamanho } of lista) {
    const destino = resolve(pasta, bucket, nome);
    exigir(destino.startsWith(`${pasta}/`), 'Nome de foto inesperado.');
    const resposta = await fetch(`https://${ref}.supabase.co/storage/v1/object/public/${encodeURIComponent(bucket)}/${caminho(nome)}?copia=${randomBytes(8).toString('hex')}`, { signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (!resposta?.ok) {
      problemas.push(`${bucket}/${nome}: não abriu (${resposta?.status ?? 'sem resposta'})`);
      continue;
    }
    const conteudo = Buffer.from(await resposta.arrayBuffer());
    if (tamanho === null) semTamanho += 1;
    else if (conteudo.length !== Number(tamanho)) problemas.push(`${bucket}/${nome}: ${conteudo.length} bytes, mas o Storage registra ${tamanho}`);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, conteudo);
    bytes += conteudo.length;
  }
  if (problemas.length) throw new Error(`A cópia NÃO foi gravada: ${problemas.length} de ${lista.length} fotos com problema.\n  ${problemas.slice(0, 20).join('\n  ')}\nSe alguém trocou a foto durante a cópia, repita. Se o problema continuar, a foto já está assim na origem.`);
  return { bytes, semTamanho };
}

const caminho = (nome) => nome.split('/').map(encodeURIComponent).join('/');

async function copiar() {
  const { ref, ambiente } = lerOrigem();
  const frase = cifra();
  const saida = resolve(opcao('saida') || '.');
  exigir(relative(raiz, saida).startsWith('..'), 'A cópia tem dados pessoais e nunca pode ficar dentro do repositório. Informe --saida.');
  mkdirSync(saida, { recursive: true });

  // Memória, e não disco: o conteúdo aberto some com o processo.
  const pasta = mkdtempSync('/dev/shm/utime-copia-');
  chmodSync(pasta, 0o700);
  try {
    const instante = await abrirInstante(ambiente);
    const feitaEm = await instante.perguntar('select now();');
    const servidor = await instante.perguntar("select current_setting('server_version');");
    const contagens = [await instante.perguntar(`${CONTAGEM} \\gexec`)];
    const colunas = {};
    mkdirSync(join(pasta, 'supabase'));
    for (const [nome, fonte] of Object.entries(DO_SUPABASE)) {
      colunas[nome] = JSON.parse(await instante.perguntar(COLUNAS(fonte)));
      exigir(colunas[nome].length, `O acesso temporário não mostra ${nome}. Crie-o de novo com o arquivo atual.`);
      const lista = colunas[nome].map(citar).join(', ');
      contagens.push(await instante.perguntar(contarColunas(nome, fonte, lista)));
      writeFileSync(join(pasta, 'supabase', `${nome}.txt`), await instante.perguntar(`copy (select ${lista} from ${fonte}) to stdout;`, true));
    }
    writeFileSync(join(pasta, 'colunas.json'), JSON.stringify(colunas, null, 2));
    writeFileSync(join(pasta, 'contagens.txt'), `${contagens.join('\n')}\n`);
    writeFileSync(join(pasta, 'complementos.sql'), `${await instante.perguntar(COMPLEMENTOS)}\n`);
    const temAgenda = (await instante.perguntar("select to_regclass('utime_saida.agendamentos') is not null;")) === 't';
    const agendamentos = temAgenda ? await instante.perguntar('select jobname, schedule, active, command from utime_saida.agendamentos order by jobname;') : '';
    writeFileSync(join(pasta, 'agendamentos.txt'), `${agendamentos || 'nenhum'}\n`);
    const fora = await instante.perguntar("select string_agg(tabela || ' ' || linhas, ', ' order by tabela) from utime_saida.fora_da_copia where linhas > 0;");
    cliente('pg_dump', ['--format=custom', `--snapshot=${instante.nome}`, '--schema=public', `--file=${join(pasta, 'banco.dump')}`], ambiente, pasta);
    // to_jsonb: versões do Storage sem arquivamento não têm essas colunas.
    const objetos = JSON.parse(await instante.perguntar("select coalesce(json_agg(json_build_object('bucket', o.bucket_id, 'nome', o.name, 'publico', b.public, 'tamanho', o.metadata ->> 'size', 'tipo', o.metadata ->> 'mimetype', 'cache', o.metadata ->> 'cacheControl')), '[]') from storage.objects o join storage.buckets b on b.id = o.bucket_id where to_jsonb(o) ->> 'archived_at' is null and coalesce(to_jsonb(o) ->> 'is_delete_marker', 'false') <> 'true';"));
    instante.fechar();

    const publicas = objetos.filter((item) => item.publico);
    const privados = Object.entries(Object.groupBy(objetos.filter((item) => !item.publico), (item) => item.bucket)).map(([bucket, itens]) => ({ bucket, arquivos: itens.length, bytes: itens.reduce((soma, item) => soma + Number(item.tamanho ?? 0), 0) }));
    const { bytes, semTamanho } = await copiarFotos(ref, publicas, join(pasta, 'fotos'));
    writeFileSync(join(pasta, 'fotos.json'), JSON.stringify(publicas, null, 2));
    const resumos = contagens.join('\n').split('\n').filter(Boolean);
    const tabelas = resumos.length;
    const linhas = resumos.reduce((soma, linha) => soma + Number(linha.split('|')[1]), 0);
    const contas = Number(resumos.find((linha) => linha.startsWith('auth.users|')).split('|')[1]);
    const itens = arquivosDe(pasta).map((nome) => `${resumoDe(nome)}  ${relative(pasta, nome)}`);
    writeFileSync(join(pasta, 'CONFERENCIA.txt'), `${itens.join('\n')}\n`);
    writeFileSync(join(pasta, 'SOBRE.json'), JSON.stringify({ ref, feitaEm, servidor, tabelas, linhas, contas, fotos: publicas.length, arquivosPrivadosForaDaCopia: privados, linhasForaDaCopia: fora || 'nenhuma' }, null, 2));

    const final = join(saida, `utime-${ref}-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz.enc`);
    const pacote = rodar('tar', ['-C', pasta, '-czf', '-', '.'], { bruto: true });
    const fechado = rodar('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-iter', '600000', '-salt', '-pass', 'env:FRASE'], { bruto: true, entrada: pacote, ambiente: { FRASE: frase } });
    writeFileSync(final, fechado, { mode: 0o600 });
    writeFileSync(`${final}.sha256`, `${resumoDe(final)}  ${final.split('/').at(-1)}\n`);
    console.log(`COPIA PRONTA. ${tabelas} tabelas, ${linhas} linhas, ${contas} contas, ${publicas.length} fotos (${bytes} bytes, ${publicas.length - semTamanho} com o tamanho igual ao registrado no Storage).`);
    if (semTamanho) console.log(`ATENÇÃO: ${semTamanho} fotos sem tamanho registrado no Storage, copiadas sem essa conferência.`);
    for (const item of privados) console.log(`ATENÇÃO: ${item.arquivos} arquivos privados (${item.bytes} bytes) do espaço "${item.bucket}" NÃO entraram na cópia.`);
    console.log(`Fora da cópia, de propósito: ${fora || 'nada'}. Sem as sessões, cada pessoa entra de novo depois de uma restauração.`);
    console.log(`Arquivo cifrado: ${final} (${fechado.length} bytes)`);
    console.log(`SHA-256: ${resumoDe(final)}`);
    console.log('Ela só vale depois de "ensaiar" responder ENSAIO APROVADO.');
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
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
  exigir(existsSync(`${arquivo}.sha256`), 'Falta o arquivo .sha256 que acompanha a cópia.');
  exigir(readFileSync(`${arquivo}.sha256`, 'utf8').startsWith(resumoDe(arquivo)), 'O arquivo não é o mesmo que foi gravado (SHA-256 diferente).');
  try {
    const pacote = rodar('openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-iter', '600000', '-pass', 'env:FRASE'], { bruto: true, entrada: readFileSync(arquivo), ambiente: { FRASE: frase } });
    rodar('tar', ['-C', pasta, '-xzf', '-'], { entrada: pacote });
  } catch {
    throw new Recusado('A frase não abre este arquivo, ou o conteúdo cifrado foi alterado.');
  }
  for (const linha of readFileSync(join(pasta, 'CONFERENCIA.txt'), 'utf8').trim().split('\n')) {
    const [resumo, nome] = linha.split('  ');
    exigir(existsSync(join(pasta, nome)) && resumoDe(join(pasta, nome)) === resumo, `Conteúdo alterado: ${nome}`);
  }
  return JSON.parse(readFileSync(join(pasta, 'SOBRE.json'), 'utf8'));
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
  const sql = (texto, opcoes = ['-XAtq']) => rodar('docker', ['exec', '-i', `${nome}-banco`, 'psql', '-h', '/var/run/postgresql', '-U', 'supabase_admin', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', ...opcoes], { entrada: texto });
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

/** Devolve quantas tabelas voltaram iguais à origem. */
function restaurar(nome, pasta, { sql }) {
  const colunas = JSON.parse(readFileSync(join(pasta, 'colunas.json'), 'utf8'));
  const contagens = [];
  const carregar = (tabela) => {
    const existentes = JSON.parse(sql(COLUNAS(tabela)));
    const faltam = colunas[tabela].filter((coluna) => !existentes.includes(coluna));
    const lista = colunas[tabela].map(citar).join(', ');
    // A origem pode ter uma versão mais nova do serviço. Coluna que o ensaio não conhece só passa se estiver vazia.
    const extras = faltam.map((coluna) => `add column ${citar(coluna)} text`).join(', ');
    sql(`begin; set local session_replication_role = replica;
create temporary table chegada (like ${tabela}) on commit drop;
${existentes.map((coluna) => `alter table chegada alter column ${citar(coluna)} drop not null;`).join('\n')}
${extras ? `alter table chegada ${extras};` : ''}
copy chegada (${lista}) from stdin;
${readFileSync(join(pasta, 'supabase', `${tabela}.txt`), 'utf8')}\\.
${faltam.map((coluna) => `do $$ begin if exists (select 1 from chegada where ${citar(coluna)} is not null) then raise exception 'a coluna ${tabela}.${coluna} tem dados e não existe na versão usada no ensaio'; end if; end $$;`).join('\n')}
insert into ${tabela} (${colunas[tabela].filter((coluna) => existentes.includes(coluna)).map(citar).join(', ')}) select ${colunas[tabela].filter((coluna) => existentes.includes(coluna)).map(citar).join(', ')} from chegada;
commit;`);
    contagens.push(contarColunas(tabela, tabela, colunas[tabela].map((coluna) => (faltam.includes(coluna) ? `null::text as ${citar(coluna)}` : citar(coluna))).join(', ')));
  };
  for (const tabela of Object.keys(colunas).filter((item) => item.startsWith('auth.'))) carregar(tabela);
  // A cópia traz as permissões do papel temporário. Ele existe só enquanto o ensaio lê o arquivo.
  sql('drop schema public cascade; create role utime_leitura nologin;');
  rodar('docker', ['exec', '-i', `${nome}-banco`, 'pg_restore', '-h', '/var/run/postgresql', '-U', 'supabase_admin', '--exit-on-error', '--single-transaction', '-d', 'postgres'], { entrada: readFileSync(join(pasta, 'banco.dump')) });
  sql('drop owned by utime_leitura; drop role utime_leitura;');
  for (const tabela of Object.keys(colunas).filter((item) => item.startsWith('storage.'))) carregar(tabela);
  sql(readFileSync(join(pasta, 'complementos.sql'), 'utf8'), ['-XAtq', '--single-transaction']);

  const obtidas = sql(`${FORMATO} ${CONTAGEM} \\gexec\n${contagens.join('\n')}\n`).split('\n').sort();
  const esperadas = readFileSync(join(pasta, 'contagens.txt'), 'utf8').trim().split('\n').sort();
  const diferentes = esperadas.filter((linha) => !obtidas.includes(linha)).map((linha) => linha.split('|')[0]);
  exigir(diferentes.length === 0 && obtidas.length === esperadas.length, `Conteúdo diferente em: ${diferentes.join(', ') || 'número de tabelas'}`);
  return esperadas.length;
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
    const sobre = abrirPacote(resolve(opcao('arquivo')), frase, pasta);
    const servicos = montarSupabase(nome);
    const tabelas = restaurar(nome, pasta, servicos);
    const extras = servicos.sql("select (select count(*) from pg_policies where schemaname in ('public', 'storage')), (select count(*) from pg_proc where pronamespace = 'public'::regnamespace), (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc f on f.oid = t.tgfoid where not tgisinternal and f.pronamespace = 'public'::regnamespace);").split('|');
    const fotos = conferirFotos(pasta, servicos);
    exigir(fotos.length === sobre.fotos, 'Número de fotos diferente.');
    servicos.abrirRest();
    const sessoes = abrirContas(servicos);
    const visto = conferirSessoes(sessoes, fotos, servicos);
    const comSenha = email ? conferirSessoes([entrarComSenha(email, senha, servicos)], fotos, servicos) : null;

    console.log(`ENSAIO APROVADO. ${tabelas} tabelas e ${sobre.linhas} linhas iguais à origem (${sobre.ref}, ${sobre.feitaEm}).`);
    console.log(`Voltaram também ${extras[0]} políticas, ${extras[1]} funções e ${extras[2]} gatilhos.`);
    console.log(`Contas: ${sessoes.length} de ${sobre.contas} abriram sessão e viram só o próprio perfil e os próprios contratos (${visto.contratos}).`);
    console.log(`Fotos: ${fotos.length} de ${sobre.fotos} reabertas pelo Storage com o mesmo SHA-256; ${visto.fotos} abertas e listadas pela própria conta; ${visto.fechadas} tentativas de listar a pasta de outra pessoa voltaram vazias.`);
    console.log(comSenha ? `Senha: a original entrou e a errada foi recusada na conta de teste (${comSenha.contratos} contratos, ${comSenha.fotos} fotos).` : 'Senha: não testada neste ensaio. As senhas cifradas voltaram iguais às da origem.');
    for (const item of sobre.arquivosPrivadosForaDaCopia) console.log(`ATENÇÃO: ${item.arquivos} arquivos privados do espaço "${item.bucket}" não estão nesta cópia.`);
  } finally {
    spawnSync('docker', ['rm', '-fv', ...['banco', 'login', 'storage', 'rest'].map((servico) => `${nome}-${servico}`)]);
    spawnSync('docker', ['network', 'rm', nome]);
    rmSync(pasta, { recursive: true, force: true });
  }
}

try {
  if (acao === 'copiar') await copiar();
  else if (acao === 'ensaiar') await ensaiar();
  else throw new Recusado('Use "copiar" ou "ensaiar".');
} catch (erro) {
  console.error(`${erro instanceof Recusado ? 'RECUSADO' : 'ERRO'}. ${limpar(erro.message)}`);
  process.exitCode = 1;
}
