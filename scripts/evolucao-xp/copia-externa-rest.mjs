#!/usr/bin/env node
/**
 * A cópia externa inteira no projeto de TESTE: abre o acesso, tenta passar dos limites, copia, ensaia, encerra e
 * prova que nada mudou. Nunca roda na produção (ver staging-acesso.mjs). Cria pessoas fictícias e apaga só elas.
 *
 *   node scripts/evolucao-xp/copia-externa-rest.mjs
 */
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { lerAcesso, ocultar } from './staging-acesso.mjs';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
let acesso;
try {
  acesso = lerAcesso(process.env);
} catch (erro) {
  console.error(`RECUSADO. ${erro.message}`);
  process.exit(2);
}
const segredos = [...acesso.segredos];
const dizer = (texto) => console.log(ocultar(texto, segredos));

function q(sql) {
  const saida = spawnSync('psql', ['-XAtq', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { input: sql, encoding: 'utf8', maxBuffer: 2 ** 28, env: { PATH: process.env.PATH, HOME: process.env.HOME, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c client_min_messages=warning', ...acesso.pg } });
  if (saida.status !== 0) throw new Error(ocultar(saida.stderr.trim().split('\n').slice(0, 4).join(' '), segredos));
  return saida.stdout.trim();
}
const arquivo = (nome) => q(readFileSync(resolve(raiz, 'supabase', nome), 'utf8'));
const encerrar = () => arquivo('DROP-PROD-acesso-temporario-de-leitura.sql');
async function http(caminho, { metodo = 'POST', corpo, token, tipo = 'application/json' } = {}) {
  const resposta = await fetch(acesso.api + caminho, { method: metodo, headers: { apikey: acesso.chave, 'content-type': tipo, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: corpo === undefined || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo), signal: AbortSignal.timeout(90000) });
  const dados = await resposta.json().catch(() => null);
  return { status: resposta.status, dados };
}
const rpc = (nome, corpo, token) => http(`/rest/v1/rpc/${nome}`, { corpo, token });
/** Depois de um "notify pgrst", a API leva um instante para conhecer a mudança. */
async function esperar(chamar, pronto) {
  for (let vez = 0; ; vez += 1) {
    const resposta = await chamar();
    if (pronto(resposta) || vez === 20) return resposta;
    await new Promise((seguir) => setTimeout(seguir, 1000));
  }
}

let certas = 0;
const falhas = [];
function prova(nome, certo, detalhe = '') {
  if (certo) certas += 1;
  else falhas.push(nome);
  dizer(`${certo ? 'OK    ' : 'FALHOU'} ${nome}${certo ? '' : `: ${typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe).slice(0, 300)}`}`);
}

const marca = `xp-copia-${randomUUID().slice(0, 8)}`;
function pessoa(apelido) {
  const id = randomUUID();
  const email = `${marca}-${apelido}@example.test`;
  q(`begin;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated', '${email}', extensions.crypt('${acesso.senhaDasPessoas.replaceAll("'", "''")}', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', 'FICHA-FALSA-${id}', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at) values ('${id}', '${id}', jsonb_build_object('sub', '${id}', 'email', '${email}', 'email_verified', true), 'email', now(), now(), now());
    insert into public.profiles (user_id, first_name, plan) values ('${id}', E'Pessoa \\\\ "Teste"\\n😀', 'free') on conflict (user_id) do update set first_name = excluded.first_name;
    commit;`);
  return { id, email };
}
const retrato = () => q(`select format('select %L, count(*), md5(coalesce(string_agg(md5(t::text), '''' order by md5(t::text)), '''')) from %I.%I t;', n.nspname || '.' || c.relname, n.nspname, c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and (n.nspname = 'public' or n.nspname || '.' || c.relname in ('auth.users', 'auth.identities', 'storage.buckets', 'storage.objects')) order by 1 \\gexec
  select md5(string_agg(pg_get_functiondef(p.oid) || coalesce(p.proacl::text, ''), '' order by p.oid::regprocedure::text)) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.proname <> 'utime_copia_externa';
  select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname <> 'utime_copia_externa';
  select md5(string_agg(jobname || schedule || command || active, '' order by jobname)) from cron.job;
  select md5(string_agg(rolname || rolsuper || rolcanlogin || rolbypassrls, '' order by rolname)) from pg_roles;
  select md5(string_agg(oid::text || coalesce(relacl::text, ''), '' order by oid)) from pg_class where relnamespace = 'public'::regnamespace;`);

const pasta = mkdtempSync('/dev/shm/utime-prova-');
const fotos = [];
let fichas = [];
try {
  dizer(`Projeto ${acesso.ref}, Postgres ${q('show server_version')}`);
  const pessoas = ['ana', 'bia', 'caio'].map(pessoa);
  for (const { id, email } of pessoas) {
    const { status, dados } = await http('/auth/v1/token?grant_type=password', { corpo: { email, password: acesso.senhaDasPessoas } });
    if (status !== 200) throw new Error(`login recusado (${status})`);
    fichas.push(dados.access_token);
    if (fichas.length === 3) break;
    const nome = `${id}/${randomUUID()}.png`;
    const envio = await http(`/storage/v1/object/avatars/${nome}`, { corpo: Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), randomBytes(3000)]), token: dados.access_token, tipo: 'image/png' });
    if (envio.status !== 200) throw new Error(`foto recusada (${envio.status})`);
    fotos.push({ nome, token: dados.access_token });
    q(`update public.profiles set avatar_path = '${nome}' where user_id = '${id}'`);
  }
  const semArquivo = `${pessoas[2].id}/${randomUUID()}.png`;
  q(`insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values ('avatars', '${semArquivo}', '${pessoas[2].id}', '${pessoas[2].id}', '{"size": 10, "mimetype": "image/png"}')`);

  const antes = retrato();
  const aberto = arquivo('BACKUP-PROD-acesso-temporario-de-leitura.sql');
  const codigo = /([0-9a-f]{64})\s*$/.exec(aberto)?.[1];
  if (!codigo) throw new Error('o acesso não abriu');
  segredos.push(codigo);
  dizer(aberto);
  prova('criar o acesso não muda tabelas, outras funções, papéis, permissões nem agendamentos', retrato() === antes);
  prova('a função é STABLE, com dono postgres, e só anon executa', q("select provolatile, prosecdef, proowner::regrole, (select string_agg(r.rolname, ',' order by r.rolname) from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role', 'authenticator') and has_function_privilege(r.oid, p.oid, 'execute')) from pg_proc p where proname = 'utime_copia_externa'") === 's|t|postgres|anon', q("select proacl from pg_proc where proname = 'utime_copia_externa'"));
  prova('o código não está no texto da função', q("select prosrc from pg_proc where proname = 'utime_copia_externa'").includes(codigo) === false);

  // Uma função de teste, criada do mesmo jeito, mostra como a API executa este tipo de função.
  q(`create function public.utime_teste_da_copia() returns text language plpgsql stable security definer set search_path = '' set statement_timeout = '60s' as $$ begin perform pg_sleep(9); return current_setting('transaction_read_only') || ' ' || current_setting('statement_timeout'); end $$;
     create function public.utime_teste_que_grava() returns void language plpgsql stable security definer set search_path = '' as $$ begin set local transaction_read_only = off; update public.profiles set first_name = first_name where false; end $$;
     revoke all on function public.utime_teste_da_copia(), public.utime_teste_que_grava() from public, authenticated, service_role;
     grant execute on function public.utime_teste_da_copia(), public.utime_teste_que_grava() to anon; notify pgrst, 'reload schema';`);
  const modo = await esperar(() => rpc('utime_teste_da_copia', {}), ({ status }) => status !== 404);
  prova('a API abre a transação só de leitura e respeita 60 s (9 s de espera)', modo.dados === 'on 1min', modo);
  const grava = await rpc('utime_teste_que_grava', {});
  prova('uma função STABLE não grava nem tentando desligar a trava', ['25006', '0A000', '25001'].includes(grava.dados?.code), grava);
  q('drop function public.utime_teste_da_copia(), public.utime_teste_que_grava()');

  const chamar = (corpo, token) => rpc('utime_copia_externa', corpo, token);
  await esperar(() => chamar({ codigo: '' }), ({ dados }) => dados?.code === '42501');
  for (const [nome, corpo] of [['vazio', { codigo: '' }], ['nulo', { codigo: null }], ['com uma letra trocada', { codigo: codigo.replace(/.$/, (letra) => (letra === '0' ? '1' : '0')) }], ['com SQL dentro', { codigo: "' or true --" }]]) {
    const { status, dados } = await chamar(corpo);
    prova(`código ${nome}: recusado e sem dados`, status >= 400 && dados.code === '42501' && !dados.tabelas, dados);
  }
  const extra = await chamar({ codigo, tabela: 'auth.sessions' });
  prova('não aceita escolher tabela', extra.status === 404, extra.status);
  const logada = await chamar({ codigo }, fichas[0]);
  prova('uma pessoa logada não executa, nem com o código', logada.status === 403, logada.status);

  const tabelas = q("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1").split('\n');
  const aceitas = [];
  for (const tabela of tabelas) {
    for (const [metodo, corpo] of [['POST', {}], ['PATCH', {}], ['DELETE', undefined]]) {
      const { status } = await http(`/rest/v1/${tabela}${metodo === 'POST' ? '' : '?limit=0'}`, { metodo, corpo });
      if (![400, 401, 403, 404].includes(status)) aceitas.push(`${metodo} ${tabela} ${status}`);
    }
  }
  prova(`a mesma chave não insere, altera nem apaga em ${tabelas.length} tabelas`, !aceitas.length, aceitas);
  for (const esquema of ['auth', 'cron', 'vault', 'utime_copia', 'storage']) {
    const resposta = await fetch(`${acesso.api}/rest/v1/users`, { headers: { apikey: acesso.chave, 'accept-profile': esquema } });
    prova(`a API não abre o esquema ${esquema}`, resposta.status === 406, resposta.status);
  }
  for (const [nome, corpo] of [['schedule', { schedule: '* * * * *', command: 'select 1' }], ['lo_create', { oid: 0 }], ['set_config', { setting_name: 'transaction_read_only', new_value: 'off', is_local: false }], ['pg_notify', { channel: 'x', payload: 'x' }], ['http_post', { url: 'https://example.com' }]]) {
    const { status } = await rpc(nome, corpo);
    prova(`a API não oferece ${nome}`, status === 404, status);
  }

  const { status, dados } = await chamar({ codigo });
  const texto = JSON.stringify(dados);
  prova('com o código certo, entrega todas as tabelas do aplicativo', status === 200 && tabelas.every((nome) => dados.tabelas.some((item) => item.nome === `public.${nome}`)), status);
  const colunas = dados.tabelas.flatMap(({ nome, colunas: lista }) => lista.map(([coluna]) => `${nome}.${coluna}`));
  prova('nenhuma coluna de código de confirmação, recuperação ou troca', !colunas.some((nome) => /^auth\..*(token|_change|reauth)/.test(nome)), colunas);
  prova('os códigos de recuperação falsos não saíram', !texto.includes('FICHA-FALSA'));
  prova('de auth só saem usuários e identidades', dados.tabelas.filter(({ nome }) => nome.startsWith('auth.')).length === 2);
  prova('sessões ficam de fora e são contadas', dados.fora.some(({ tabela, linhas }) => tabela === 'auth.sessions' && linhas > 0), dados.fora);
  prova('os agendamentos vêm sem o comando', dados.agendamentos.length > 0 && dados.agendamentos.every((item) => Object.keys(item).join() === 'nome,quando,ligado,conhecido'), dados.agendamentos);
  prova('o código não ficou nas estatísticas de comandos do banco', q(`select count(*) from extensions.pg_stat_statements where query like '%${codigo.slice(0, 20)}%' and query not like '%pg_stat_statements%'`) === '0');
  const app = await http(`/rest/v1/profiles?select=user_id`, { metodo: 'GET', token: fichas[0] });
  prova('o aplicativo continua respondendo com o acesso aberto', app.status === 200 && app.dados.length === 1, app.status);

  const frase = randomBytes(18).toString('base64');
  segredos.push(frase);
  const script = (acao, opcoes, ambiente = {}) => {
    const feito = spawnSync('node', [join(raiz, 'scripts/evolucao-xp/copia-externa.mjs'), acao, ...opcoes], { encoding: 'utf8', maxBuffer: 2 ** 26, env: { PATH: process.env.PATH, HOME: process.env.HOME, STAGING_SUPABASE_ANON_KEY: acesso.chave, UTIME_COPIA_SENHA_LEITURA: codigo, UTIME_COPIA_CIFRA: frase, ...ambiente } });
    const saida = feito.stdout + feito.stderr;
    prova(`"${acao}" não mostra código, frase nem e-mail`, ![codigo, frase, marca, acesso.senhaDasPessoas].some((segredo) => saida.includes(segredo)));
    dizer(saida.trim());
    return { certo: feito.status === 0, saida };
  };
  const copia = script('copiar', [`--ref=${acesso.ref}`, `--saida=${pasta}`]);
  prova('copiar', copia.certo && copia.saida.includes('2 fotos') && copia.saida.includes('1 registros de foto sem arquivo'));
  const pacote = join(pasta, readdirSync(pasta).find((nome) => nome.endsWith('.enc')));
  prova('conferir', script('conferir', [`--arquivo=${pacote}`]).certo);
  prova('conferir com a frase errada: recusado', script('conferir', [`--arquivo=${pacote}`], { UTIME_COPIA_CIFRA: `${frase}x` }).saida.includes('HMAC diferente'));
  const alterado = readFileSync(pacote);
  alterado[alterado.length >> 1] ^= 1;
  writeFileSync(join(pasta, 'alterado.enc'), alterado);
  writeFileSync(join(pasta, 'alterado.enc.conferencia.txt'), readFileSync(`${pacote}.conferencia.txt`, 'utf8').replace(/^sha256: .*$/m, `sha256: ${spawnSync('sha256sum', [join(pasta, 'alterado.enc')], { encoding: 'utf8' }).stdout.slice(0, 64)}`));
  prova('um byte trocado, com o SHA-256 refeito: recusado', script('conferir', [`--arquivo=${join(pasta, 'alterado.enc')}`]).saida.includes('HMAC diferente'));
  prova('ensaiar', script('ensaiar', [`--arquivo=${pacote}`], { UTIME_ENSAIO_EMAIL: pessoas[0].email, UTIME_ENSAIO_SENHA: acesso.senhaDasPessoas }).certo);

  prova('encerrar', encerrar() === 'ACESSO ENCERRADO');
  prova('encerrar pode ser repetido', encerrar() === 'ACESSO ENCERRADO');
  prova('a conferência do encerramento diz ENCERRADO', arquivo('VERIFY-PROD-acesso-temporario-encerrado-READ-ONLY.sql').split('\n')[0].endsWith('|ENCERRADO'));
  await esperar(() => chamar({ codigo }), ({ dados: fim }) => fim?.code === 'PGRST202');
  prova('provar-fim: o código antigo não abre mais nada', script('provar-fim', [`--ref=${acesso.ref}`]).certo);
  prova('depois de tudo, cada tabela, função, papel e agendamento está igual', retrato() === antes);
} catch (erro) {
  prova('execução completa', false, erro.message);
} finally {
  encerrar();
  q('drop function if exists public.utime_teste_da_copia(); drop function if exists public.utime_teste_que_grava();');
  for (const { nome, token } of fotos) await http(`/storage/v1/object/avatars/${nome}`, { metodo: 'DELETE', token });
  q(`begin; select set_config('storage.allow_delete_query', 'true', true); delete from storage.objects where bucket_id = 'avatars' and split_part(name, '/', 1) in (select id::text from auth.users where email like '${marca}-%@example.test'); commit;`);
  q(`begin; select set_config('utime.allow_account_purge', '1', true); delete from auth.users where email like '${marca}-%@example.test'; commit;`);
  rmSync(pasta, { recursive: true, force: true });
}
dizer(`${certas} provas certas, ${falhas.length} falhas${falhas.length ? `: ${falhas.join('; ')}` : ''}`);
process.exitCode = falhas.length ? 1 : 0;
