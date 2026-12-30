#!/usr/bin/env node
// Cópia externa, cifrada e conferida do banco. Só lê a origem.
//
//   node scripts/evolucao-xp/copia-externa.mjs copiar --ref=<ref> --saida=<pasta fora do repositório>
//   node scripts/evolucao-xp/copia-externa.mjs ensaiar --arquivo=<cópia>.tar.gz.enc
//
// "ensaiar" restaura num Postgres descartável em Docker, sem rede, e compara cada tabela com a origem.
//
// Variáveis (nunca na linha de comando):
//   UTIME_COPIA_ENDERECO       Connect > Session pooler, com [YOUR-PASSWORD] sem trocar
//   UTIME_COPIA_SENHA_LEITURA  senha mostrada por BACKUP-PROD-acesso-temporario-de-leitura.sql
//   UTIME_COPIA_CIFRA          frase inventada pelo owner, 16 letras ou mais; sem ela a cópia não abre
//
// A produção só é aceita com --producao-autorizada, depois do SIM do owner.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PRODUCAO = 'svsxqpejzqejcvlshost';
const IMAGEM = 'public.ecr.aws/supabase/postgres:17.12.0.012';
const ESQUEMAS = ['public', 'auth', 'storage'];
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
where c.relkind = 'r' and n.nspname in ('${ESQUEMAS.join("','")}')
order by 1`;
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
  const perguntar = (sql) =>
    new Promise((certo, errado) => {
      const marca = `fim-${randomBytes(6).toString('hex')}`;
      let texto = '';
      const ler = (parte) => {
        texto += parte;
        if (texto.includes(marca)) {
          sessao.stdout.off('data', ler);
          certo(texto.slice(0, texto.indexOf(marca)).trim());
        }
      };
      sessao.stdout.on('data', ler);
      sessao.once('close', () => errado(new Error(limpar(`A leitura falhou: ${erros.trim().slice(0, 800)}`))));
      if (fechada) errado(new Error(limpar(`A leitura falhou: ${erros.trim().slice(0, 800)}`)));
      sessao.stdin.write(`${sql}\n\\echo ${marca}\n`);
    });
  await perguntar(`begin transaction isolation level repeatable read read only; ${FORMATO}`);
  const somente = await perguntar("select current_setting('transaction_read_only'), current_user;");
  exigir(somente === 'on|utime_leitura', `A sessão não é somente leitura com o papel certo (${somente}).`);
  return { perguntar, nome: await perguntar('select pg_export_snapshot();'), fechar: () => sessao.stdin.end('rollback;\n') };
}

async function copiarFotos(ref, lista, pasta) {
  let bytes = 0;
  for (const { bucket, nome } of lista) {
    const destino = resolve(pasta, bucket, nome);
    exigir(destino.startsWith(`${pasta}/`), 'Nome de foto inesperado.');
    const resposta = await fetch(`https://${ref}.supabase.co/storage/v1/object/public/${bucket}/${nome.split('/').map(encodeURIComponent).join('/')}`, { signal: AbortSignal.timeout(60000) });
    if (!resposta.ok) throw new Error(`Uma foto não pôde ser lida (${resposta.status}).`);
    const conteudo = Buffer.from(await resposta.arrayBuffer());
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, conteudo);
    bytes += conteudo.length;
  }
  return bytes;
}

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
    const contagens = await instante.perguntar(`${CONTAGEM} \\gexec`);
    writeFileSync(join(pasta, 'contagens.txt'), `${contagens}\n`);
    writeFileSync(join(pasta, 'agendamentos.txt'), `${await instante.perguntar("select jobname, schedule, active, command from cron.job order by jobname;").catch(() => 'sem pg_cron')}\n`);
    cliente('pg_dump', ['--format=custom', `--snapshot=${instante.nome}`, ...ESQUEMAS.map((nome) => `--schema=${nome}`), `--file=${join(pasta, 'banco.dump')}`], ambiente, pasta);
    cliente('pg_dumpall', ['--roles-only', '--no-role-passwords', `--file=${join(pasta, 'papeis.sql')}`], ambiente, pasta);
    const objetos = JSON.parse((await instante.perguntar("select coalesce(json_agg(json_build_object('bucket', o.bucket_id, 'nome', o.name, 'publico', b.public)), '[]') from storage.objects o join storage.buckets b on b.id = o.bucket_id;")) || '[]');
    instante.fechar();

    const publicas = objetos.filter((item) => item.publico);
    const bytes = await copiarFotos(ref, publicas, join(pasta, 'fotos'));
    const tabelas = contagens.split('\n').length;
    const linhas = contagens.split('\n').reduce((soma, linha) => soma + Number(linha.split('|')[1]), 0);
    const itens = arquivosDe(pasta).map((nome) => `${resumoDe(nome)}  ${relative(pasta, nome)}`);
    writeFileSync(join(pasta, 'CONFERENCIA.txt'), `${itens.join('\n')}\n`);
    writeFileSync(join(pasta, 'SOBRE.json'), JSON.stringify({ ref, feitaEm, servidor, tabelas, linhas, fotos: publicas.length, fotosPrivadasForaDaCopia: objetos.length - publicas.length }, null, 2));

    const final = join(saida, `utime-${ref}-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz.enc`);
    const pacote = rodar('tar', ['-C', pasta, '-czf', '-', '.'], { bruto: true });
    const fechado = rodar('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-iter', '600000', '-salt', '-pass', 'env:FRASE'], { bruto: true, entrada: pacote, ambiente: { FRASE: frase } });
    writeFileSync(final, fechado, { mode: 0o600 });
    writeFileSync(`${final}.sha256`, `${resumoDe(final)}  ${final.split('/').at(-1)}\n`);
    console.log(`COPIA PRONTA. ${tabelas} tabelas, ${linhas} linhas, ${publicas.length} fotos (${bytes} bytes), ${objetos.length - publicas.length} arquivos privados fora da cópia.`);
    console.log(`Arquivo cifrado: ${final} (${fechado.length} bytes)`);
    console.log(`SHA-256: ${resumoDe(final)}`);
    console.log('Ela só vale depois de "ensaiar" responder ENSAIO APROVADO.');
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

function ensaiar() {
  const frase = cifra();
  const arquivo = resolve(opcao('arquivo'));
  exigir(existsSync(arquivo), 'Informe --arquivo com a cópia.');
  exigir(readFileSync(`${arquivo}.sha256`, 'utf8').startsWith(resumoDe(arquivo)), 'O arquivo não é o mesmo que foi gravado (SHA-256 diferente).');
  const pasta = mkdtempSync('/dev/shm/utime-ensaio-');
  const caixa = `utime-ensaio-${randomBytes(4).toString('hex')}`;
  try {
    const pacote = rodar('openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-iter', '600000', '-pass', 'env:FRASE'], { bruto: true, entrada: readFileSync(arquivo), ambiente: { FRASE: frase } });
    rodar('tar', ['-C', pasta, '-xzf', '-'], { entrada: pacote });
    for (const linha of readFileSync(join(pasta, 'CONFERENCIA.txt'), 'utf8').trim().split('\n')) {
      const [resumo, nome] = linha.split('  ');
      exigir(resumoDe(join(pasta, nome)) === resumo, `Conteúdo alterado: ${nome}`);
    }
    const sobre = JSON.parse(readFileSync(join(pasta, 'SOBRE.json'), 'utf8'));

    // Sem rede e sem porta: nada do ensaio pode ser alcançado nem alcançar alguém.
    rodar('docker', ['run', '-d', '--rm', '--name', caixa, '--network=none', '--tmpfs', '/var/lib/postgresql/data', '-e', 'POSTGRES_PASSWORD', IMAGEM], { ambiente: { POSTGRES_PASSWORD: randomBytes(16).toString('hex') } });
    const dentro = (programa, argumentos, entrada) => rodar('docker', ['exec', '-i', caixa, programa, '-h', '/var/run/postgresql', '-U', 'supabase_admin', ...argumentos], { entrada });
    for (let vez = 0; ; vez += 1) {
      const registros = spawnSync('docker', ['logs', caixa], { encoding: 'utf8' });
      if (/init process complete/.test(registros.stdout + registros.stderr) && spawnSync('docker', ['exec', caixa, 'pg_isready', '-h', '/var/run/postgresql'], {}).status === 0) break;
      exigir(vez < 90, 'O Postgres do ensaio não abriu.');
      spawnSync('sleep', ['1']);
    }
    dentro('psql', ['-Xq', '-v', 'ON_ERROR_STOP=1', '-d', 'postgres'], 'create database ensaio template template0;');
    dentro('psql', ['-Xq', '-v', 'ON_ERROR_STOP=1', '-d', 'ensaio'], 'drop schema public; create schema extensions; grant usage on schema extensions to public; create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions;');
    dentro('pg_restore', ['--exit-on-error', '--single-transaction', '-d', 'ensaio'], readFileSync(join(pasta, 'banco.dump')));

    const obtidas = dentro('psql', ['-XAtq', '-v', 'ON_ERROR_STOP=1', '-d', 'ensaio'], `${FORMATO} ${CONTAGEM} \\gexec\n`).split('\n').sort();
    const esperadas = readFileSync(join(pasta, 'contagens.txt'), 'utf8').trim().split('\n').sort();
    const diferentes = esperadas.filter((linha) => !obtidas.includes(linha)).map((linha) => linha.split('|')[0]);
    exigir(diferentes.length === 0 && obtidas.length === esperadas.length, `Conteúdo diferente em: ${diferentes.join(', ') || 'número de tabelas'}`);
    const extras = dentro('psql', ['-XAtq', '-d', 'ensaio'], "select (select count(*) from pg_policies where schemaname = 'public'), (select count(*) from pg_proc where pronamespace = 'public'::regnamespace), (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not tgisinternal and c.relnamespace = 'public'::regnamespace);").split('|');
    const fotos = existsSync(join(pasta, 'fotos')) ? arquivosDe(join(pasta, 'fotos')).length : 0;
    exigir(fotos === sobre.fotos, 'Número de fotos diferente.');
    console.log(`ENSAIO APROVADO. ${esperadas.length} tabelas e ${sobre.linhas} linhas iguais à origem (${sobre.ref}, ${sobre.feitaEm}), ${fotos} fotos.`);
    console.log(`Voltaram também ${extras[0]} políticas, ${extras[1]} funções e ${extras[2]} gatilhos.`);
  } finally {
    spawnSync('docker', ['rm', '-f', caixa]);
    rmSync(pasta, { recursive: true, force: true });
  }
}

try {
  if (acao === 'copiar') await copiar();
  else if (acao === 'ensaiar') ensaiar();
  else throw new Recusado('Use "copiar" ou "ensaiar".');
} catch (erro) {
  console.error(`${erro instanceof Recusado ? 'RECUSADO' : 'ERRO'}. ${limpar(erro.message)}`);
  process.exitCode = 1;
}
