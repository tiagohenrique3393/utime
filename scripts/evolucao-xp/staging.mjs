#!/usr/bin/env node
// Instala e testa o XP no projeto Supabase de TESTE. Nunca roda na produção (ver staging-acesso.mjs).
//
//   node scripts/evolucao-xp/staging.mjs conferir     só confere o acesso; não grava nada
//   node scripts/evolucao-xp/staging.mjs rodar        faz as etapas que faltam e para na primeira falha
//   node scripts/evolucao-xp/staging.mjs rodar --refazer=regras,cron
//   node scripts/evolucao-xp/staging.mjs atualizar    repete as funções de Premium da produção e o pacote, sem mexer em pessoas
//   node scripts/evolucao-xp/staging.mjs situacao     mostra as etapas concluídas
//
// --local aceita apenas 127.0.0.1 (ensaio com o Supabase oficial em Docker).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { lerAcesso, ocultar, Recusado } from './staging-acesso.mjs';
import { paraProjetoDeTeste } from './premium-defs.mjs';
import { cenarios } from './staging-cenarios.mjs';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [comando = 'conferir', ...opcoes] = process.argv.slice(2);
const opcao = (nome) => opcoes.find((item) => item.startsWith(`--${nome}=`))?.split('=').slice(1).join('=');

let acesso;
try {
  acesso = lerAcesso(process.env, { local: opcoes.includes('--local') });
} catch (erro) {
  if (!(erro instanceof Recusado)) throw erro;
  console.error(`RECUSADO. ${erro.message}`);
  process.exit(2);
}

const linhas = [];
const dizer = (texto = '') => {
  const limpo = ocultar(texto, acesso.segredos);
  linhas.push(limpo);
  console.log(limpo);
};

// A senha vai por variável de ambiente, nunca na linha de comando.
function psql(entrada, { arquivo = false } = {}) {
  const saida = spawnSync('psql', ['-XAtq', '-F', '|', '-v', 'ON_ERROR_STOP=1', ...(arquivo ? ['-f', entrada] : ['-f', '-'])], {
    input: arquivo ? undefined : entrada,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, LANG: 'C.UTF-8', PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c client_min_messages=warning', ...acesso.pg },
  });
  if (saida.error?.code === 'ENOENT') throw new Error('O programa psql não está instalado. Rode: sudo apt-get install -y postgresql-client');
  if (saida.status !== 0) throw new Error(ocultar((saida.stderr || saida.stdout || '').trim().split('\n').slice(0, 6).join(' '), acesso.segredos));
  return saida.stdout.trim();
}
const q = (sql) => psql(sql);
const json = (sql) => JSON.parse(q(sql) || 'null');
const lit = (valor) => (valor == null ? 'null' : `'${String(valor).replaceAll("'", "''")}'`);
const arquivoSql = (nome) => psql(paraProjetoDeTeste(readFileSync(join(raiz, 'supabase', nome), 'utf8')));
const esperar = (ms) => new Promise((pronto) => setTimeout(pronto, ms));

async function http(caminho, { metodo = 'GET', corpo, token, cabecalhos = {}, bruto } = {}) {
  for (let tentativa = 1; ; tentativa += 1) {
    const resposta = await fetch(acesso.api + caminho, {
      method: metodo,
      headers: {
        apikey: acesso.chave,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(bruto ? {} : { 'content-type': 'application/json' }),
        ...cabecalhos,
      },
      body: bruto ?? (corpo === undefined ? undefined : JSON.stringify(corpo)),
      signal: AbortSignal.timeout(30000),
    });
    const texto = await resposta.text();
    // O pooler da API pode estar reiniciando logo após a troca de esquema.
    if ([502, 503, 504].includes(resposta.status) && tentativa < 5) {
      await esperar(2000 * tentativa);
      continue;
    }
    let dados = texto;
    try {
      dados = JSON.parse(texto);
    } catch {
      // Arquivos do Storage não são JSON.
    }
    return { status: resposta.status, ok: resposta.ok, dados, texto };
  }
}

const marca = () => q("select to_regclass('utime_teste.marca') is not null") === 't';
const feitas = () => (marca() ? json("select coalesce(json_object_agg(nome, terminada_em), '{}') from utime_teste.etapas") : {});

async function conferir() {
  dizer(`Projeto: ${acesso.ref}${acesso.local ? ' (ensaio local, não é um projeto Supabase hospedado)' : ''}`);
  dizer(`Postgres: ${q('show server_version')} como ${q('select current_user')}`);
  const saude = await http('/auth/v1/settings');
  if (!saude.ok) throw new Error(`A API não aceitou a chave pública (resposta ${saude.status}). Confira STAGING_SUPABASE_URL e STAGING_SUPABASE_ANON_KEY.`);
  dizer(`API: responde. Cadastro por e-mail: ${saude.dados.external?.email ? 'ligado' : 'DESLIGADO'}. Confirmação de e-mail: ${saude.dados.mailer_autoconfirm ? 'não exigida' : 'exigida'}.`);
  if (marca()) {
    const dono = q('select ref from utime_teste.marca');
    if (dono !== acesso.ref) throw new Recusado('A marca de teste é de outro projeto. Nada foi executado.');
    dizer('Banco: é o nosso projeto de teste.');
    return;
  }
  const sobra = json(`select json_build_object(
    'tabelas', (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm')),
    'funcoes', (select count(*) from pg_proc p where pronamespace = 'public'::regnamespace
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
    'pessoas', (select count(*) from auth.users),
    'arquivos', (select count(*) from storage.objects))`);
  // "rls_auto_enable" é criada pelo próprio Supabase quando se marca RLS automático no projeto novo.
  const automatica = Number(q("select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'rls_auto_enable'"));
  if (sobra.tabelas || sobra.pessoas || sobra.arquivos || sobra.funcoes > automatica) {
    throw new Recusado('O banco NÃO está vazio e não tem a nossa marca de teste. Nada foi executado.');
  }
  dizer('Banco: vazio, pronto para receber a estrutura.');
}

function marcar() {
  if (marca()) return;
  q(`begin;
     create schema utime_teste;
     revoke all on schema utime_teste from public;
     create table utime_teste.marca (ref text primary key, criada_em timestamptz not null default now());
     create table utime_teste.etapas (nome text primary key, terminada_em timestamptz not null default now(), resultado text not null);
     insert into utime_teste.marca (ref) values (${lit(acesso.ref)});
     commit;`);
}

function estrutura() {
  if (q("select to_regclass('public.profiles') is null") === 't') {
    q('create extension if not exists pg_cron with schema pg_catalog');
    const saida = join(mkdtempSync(join(tmpdir(), 'utime-')), 'estrutura.sql');
    const gerado = spawnSync('bash', [join(raiz, 'scripts/evolucao-xp/build-staging-sql.sh'), saida], { encoding: 'utf8' });
    if (gerado.status !== 0) throw new Error(gerado.stderr);
    psql(saida, { arquivo: true });
    q("notify pgrst, 'reload schema'");
  }
}

let provas = { ok: 0, falhas: [] };
function conferirQue(nome, certo, detalhe = '') {
  if (certo) {
    provas.ok += 1;
    dizer(`  OK     ${nome}`);
  } else {
    provas.falhas.push(nome);
    dizer(`  FALHA  ${nome}${detalhe === '' ? '' : ` (${typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)})`}`);
  }
}

const contexto = { acesso, raiz, q, json, lit, http, arquivoSql, esperar, dizer, conferirQue, estrutura, lerSql: (nome) => readFileSync(join(raiz, 'supabase', nome), 'utf8'), psql };

async function rodar() {
  await conferir();
  marcar();
  const etapas = cenarios(contexto);
  const refazer = new Set((opcao('refazer') ?? '').split(',').filter(Boolean));
  for (const nome of refazer) if (!(nome in etapas)) throw new Error(`Etapa desconhecida: ${nome}. Existem: ${Object.keys(etapas).join(', ')}.`);
  const prontas = feitas();
  let total = 0;
  for (const [nome, executar] of Object.entries(etapas)) {
    if (prontas[nome] && !refazer.has(nome)) {
      dizer(`\n[${nome}] já concluída`);
      continue;
    }
    provas = { ok: 0, falhas: [] };
    dizer(`\n[${nome}]`);
    try {
      await executar();
    } catch (erro) {
      provas.falhas.push('a etapa foi interrompida');
      dizer(`  ERRO   ${erro.message}`);
    }
    total += provas.ok;
    if (provas.falhas.length) {
      dizer(`\nPAROU na etapa "${nome}": ${provas.falhas.length} falha(s). Depois da correção, rode o mesmo comando: ele continua daqui.`);
      return 1;
    }
    q(`insert into utime_teste.etapas (nome, resultado) values (${lit(nome)}, ${lit(`${provas.ok} provas`)})
       on conflict (nome) do update set terminada_em = now(), resultado = excluded.resultado`);
  }
  dizer(`\nTUDO CERTO. ${total} provas nesta execução, no projeto ${acesso.ref}${acesso.local ? ' (ensaio local)' : ''}.`);
  return 0;
}

/** Deixa o projeto de teste igual ao PR: funções de Premium da produção, conferência, pacote e conferência final. */
async function atualizar() {
  await conferir();
  if (!marca()) throw new Recusado('O projeto ainda não tem a nossa marca de teste. Rode antes: rodar.');
  arquivoSql('PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql');
  arquivoSql('premium-funcoes-producao.sql');
  dizer(`VERIFY-BEFORE: ${arquivoSql('VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql').split('\n').filter((linha, i) => i === 0 || linha.includes('|FALHA|')).join(' ; ')}`);
  for (let parte = 1; parte <= 7; parte += 1) dizer(arquivoSql(`APPLY-PROD-evolucao-xp-PARTE-${parte}-de-7.sql`).split('\n').at(-1));
  dizer(`VERIFY-AFTER: ${arquivoSql('VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql').split('\n').join(' ; ')}`);
}

let codigo = 0;
try {
  if (comando === 'conferir') await conferir();
  else if (comando === 'situacao') {
    await conferir();
    if (marca()) dizer(q("select coalesce(string_agg(to_char(terminada_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || '  ' || nome || ': ' || resultado, E'\\n' order by terminada_em), 'nenhuma etapa concluída') from utime_teste.etapas"));
  } else if (comando === 'rodar') codigo = await rodar();
  else if (comando === 'atualizar') await atualizar();
  else throw new Error('Use: conferir, rodar, atualizar ou situacao.');
} catch (erro) {
  codigo = erro instanceof Recusado ? 2 : 1;
  dizer(`${erro instanceof Recusado ? 'RECUSADO' : 'ERRO'}. ${erro.message}${erro.cause?.code ? ` (${erro.cause.code})` : ''}`);
}
const relatorio = opcao('relatorio') ?? join(tmpdir(), 'utime-staging-relatorio.txt');
writeFileSync(relatorio, `${linhas.join('\n')}\n`);
console.log(`Relatório: ${relatorio}`);
process.exitCode = codigo;
