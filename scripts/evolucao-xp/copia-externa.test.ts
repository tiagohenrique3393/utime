import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { after, afterEach, test } from 'node:test';

import { as, base, day, db, denied, flags, psql, q, root, routine, shift, today, useDatabase, user } from './harness';

type Tabela = { nome: string; colunas: [string, string][]; linhas: number; resumo: string; conteudo: string[] };
type Dados = { tabelas: Tabela[]; estrutura: [number, string][]; fora: { tabela: string; linhas: number }[]; gatilhosDeFora: string[]; papeisProprios: string[]; esquemasDeFora: string[] };
type Pacote = {
  cifrar(pacote: Buffer, frase: string, nome: string): { fechado: Buffer; ficha: string };
  decifrar(fechado: Buffer, ficha: string, frase: string): Buffer;
  conferirDados(dados: unknown): void;
  sqlDeRestauracao(dados: unknown): string;
  diferencas(origem: unknown, volta: unknown): string[];
  sha256(conteudo: Buffer): string;
};
const pacote: Promise<Pacote> = import(resolve(root, 'scripts/evolucao-xp/copia-pacote.mjs'));

useDatabase(false);
const novo = `${db}_novo`;
const papel = `papel_de_fora_${process.pid}`;
after(() => {
  psql(['-c', `drop database if exists ${novo} with (force)`], 'postgres');
  psql(['-c', `drop database if exists ${db} with (force)`], 'postgres');
  psql(['-c', `drop role if exists ${papel}`], 'postgres');
  psql(['-c', 'drop role if exists utime_leitura'], 'postgres');
});
afterEach(() => void encerrar());

const arquivo = (nome: string, banco = db) => psql(['-f', resolve(root, `supabase/${nome}.sql`)], banco);
const encerrar = (banco = db) => arquivo('DROP-PROD-acesso-temporario-de-leitura', banco);
const conferir = () => arquivo('VERIFY-PROD-acesso-temporario-encerrado-READ-ONLY').split('\n')[0];
function abrir(banco = db) {
  const saida = arquivo('BACKUP-PROD-acesso-temporario-de-leitura', banco);
  assert.match(saida, /ACESSO CRIADO/);
  return { saida, codigo: /([0-9a-f]{64})$/.exec(saida)?.[1] ?? '' };
}
const pedir = (codigo: string, banco = db): Dados =>
  JSON.parse(execFileSync('psql', [...flags, '-d', banco, '-f', '-'], { input: `begin; set local role anon; select public.utime_copia_externa('${codigo}'); commit;`, encoding: 'utf8', maxBuffer: 2 ** 28 }));
const retrato = () =>
  q(`select string_agg(c.relname || (xpath('/row/d/text()', query_to_xml(format('select md5(coalesce(string_agg(t::text, '','' order by t::text), '''')) as d from public.%I t', c.relname), true, true, '')))[1]::text || coalesce(c.relacl::text, ''), ' ' order by c.relname) from pg_class c where relnamespace = 'public'::regnamespace and relkind = 'r'`);

test('o código é a única porta: só anon, só com ele, só por 24 horas', () => {
  const ana = user();
  const antes = retrato();
  const { codigo } = abrir();
  assert.equal(retrato(), antes, 'abrir não muda o aplicativo');
  assert.ok(pedir(codigo).tabelas.length > 30);
  for (const errado of ['', codigo.slice(1), codigo.toUpperCase() === codigo ? `${codigo}0` : codigo.toUpperCase()]) denied(() => pedir(errado), /acesso negado/);
  denied(() => as(ana, `select public.utime_copia_externa('${codigo}')`), /permission denied/);
  denied(() => as(null, `select public.utime_copia_externa('${codigo}')`, 'service_role'), /permission denied/);
  assert.equal(q(`select count(*) from pg_proc where prosrc like '%${codigo}%'`), '0', 'o banco só guarda o resumo do código');
  denied(() => abrir(), /já existe um acesso temporário/);
  assert.ok(pedir(codigo).tabelas.length, 'a segunda tentativa não derruba o acesso aberto');

  q(`do $$ begin execute regexp_replace(pg_get_functiondef('public.utime_copia_externa(text)'::regprocedure), 'now\\(\\) > ''[^'']+''', 'now() > ''2020-01-01'''); end $$`);
  denied(() => pedir(codigo), /acesso negado/);

  assert.match(conferir(), /AINDA ABERTO|LEITURA CORTADA/);
  assert.equal(encerrar(), 'ACESSO ENCERRADO');
  assert.equal(encerrar(), 'ACESSO ENCERRADO', 'pode repetir');
  denied(() => pedir(codigo), /does not exist/);
  assert.match(conferir(), /\|ENCERRADO$/);
  assert.equal(retrato(), antes, 'encerrar não muda o aplicativo');
});

test('o arquivo único encerra, confere e só então cria um código novo', async () => {
  const antes = retrato();
  const renovar = () => {
    const saida = arquivo('RENOVAR-PROD-acesso-temporario-de-leitura');
    assert.match(saida, /ACESSO CRIADO/);
    const codigo = /([0-9a-f]{64})$/.exec(saida)?.[1] ?? '';
    assert.equal(codigo.length, 64);
    assert.equal(saida.split(codigo).length, 2, 'o código aparece uma vez só');
    return codigo;
  };
  const primeiro = renovar();
  assert.ok(pedir(primeiro).tabelas.length > 30);
  denied(() => pedir('nao'), /acesso negado/);
  const segundo = renovar();
  assert.ok(segundo !== primeiro, 'a segunda execução troca o código');
  denied(() => pedir(primeiro), /acesso negado/);
  assert.ok(pedir(segundo).tabelas.length > 30);
  assert.equal(retrato(), antes, 'renovar não muda o aplicativo');

  const texto = readFileSync(resolve(root, 'supabase/RENOVAR-PROD-acesso-temporario-de-leitura.sql'), 'utf8');
  execFileSync('psql', [...flags, '-d', db, '-f', '-'], { input: texto.slice(0, texto.lastIndexOf('commit;')), encoding: 'utf8' });
  assert.equal(q("select count(*) from pg_proc where proname = 'utime_copia_externa'"), '0', 'colagem cortada antes do COMMIT não deixa a função');
  assert.ok(pedir(renovar()).tabelas.length > 30);

  q(`create role utime_leitura login password 'so-de-teste'; grant connect on database ${db} to utime_leitura;`);
  const sessao = spawn('psql', [...flags, '-d', db, '-c', 'select pg_sleep(20)'], { env: { ...process.env, PGUSER: 'utime_leitura', PGPASSWORD: 'so-de-teste' }, stdio: 'ignore' });
  try {
    for (let vez = 0; q("select count(*) from pg_stat_activity where usename = 'utime_leitura'") === '0'; vez += 1) {
      assert.ok(vez < 40, 'a conexão do papel antigo não abriu');
      await new Promise((seguir) => setTimeout(seguir, 100));
    }
    const parado = arquivo('RENOVAR-PROD-acesso-temporario-de-leitura');
    assert.match(parado, /PAROU: LEITURA CORTADA/);
    assert.doesNotMatch(parado, /[0-9a-f]{64}/);
    assert.equal(q("select count(*) from pg_proc where proname = 'utime_copia_externa'"), '0', 'não cria código enquanto o papel antigo existe');
  } finally {
    sessao.kill();
    q("select pg_terminate_backend(pid) from pg_stat_activity where usename = 'utime_leitura'");
  }
  assert.match(arquivo('RENOVAR-PROD-acesso-temporario-de-leitura'), /ACESSO CRIADO/);
  assert.equal(q("select count(*) from pg_roles where rolname = 'utime_leitura'"), '0');
  assert.equal(retrato(), antes);
});

test('a limpeza para se o papel temporário for dono de objeto do aplicativo, ou se algo de fora depender do esquema', () => {
  const antes = retrato();
  q(`create role utime_leitura login password 'so-de-teste';
     create table public.nao_e_backup (id int);
     alter table public.nao_e_backup owner to utime_leitura;`);
  denied(() => arquivo('RENOVAR-PROD-acesso-temporario-de-leitura'), /dono de objeto fora do backup temporário/);
  assert.equal(q("select count(*) from pg_class where relname = 'nao_e_backup'"), '1');
  assert.equal(q("select count(*) from pg_proc where proname = 'utime_copia_externa'"), '0');
  q('drop table public.nao_e_backup; drop role utime_leitura;');

  q(`create schema utime_saida;
     create view utime_saida.perfis as select id from auth.users;
     create view public.depende_do_backup as select * from utime_saida.perfis;
     create function public.usa_backup() returns bigint language sql as $$ select count(*) from utime_saida.perfis $$;`);
  denied(() => arquivo('DROP-PROD-acesso-temporario-de-leitura'), /depende de utime_saida/);
  assert.equal(q("select count(*) from pg_class where relname = 'depende_do_backup'"), '1');
  assert.equal(q("select count(*) from pg_proc where proname = 'usa_backup'"), '1');
  q('drop view public.depende_do_backup; drop function public.usa_backup(); drop schema utime_saida cascade;');
  assert.equal(retrato(), antes);
});

test('a concessão do papel a postgres não fica depois da limpeza', () => {
  q(`create role utime_leitura login password 'so-de-teste';`);
  assert.equal(arquivo('DROP-PROD-acesso-temporario-de-leitura'), 'ACESSO ENCERRADO');
  assert.equal(q("select count(*) from pg_roles where rolname = 'utime_leitura'"), '0');
  assert.equal(q("select count(*) from pg_auth_members m join pg_roles r on r.oid = m.roleid join pg_roles u on u.oid = m.member where r.rolname = 'utime_leitura' or u.rolname = 'utime_leitura'"), '0');
});

test('o encerramento também limpa a versão antiga, com papel e visões', () => {
  const antes = retrato();
  q(`create role utime_leitura login bypassrls password 'so-de-teste'; create schema utime_saida; create view utime_saida.users as select id from auth.users;
     grant usage on schema utime_saida, public to utime_leitura; grant select on all tables in schema public, utime_saida to utime_leitura;`);
  denied(() => abrir(), /já existe um acesso temporário/);
  assert.doesNotMatch(conferir(), /\|ENCERRADO$/);
  assert.equal(encerrar(), 'ACESSO ENCERRADO');
  assert.match(conferir(), /\|ENCERRADO$/);
  assert.equal(retrato(), antes);
});

test('para, sem deixar nada, quando existe algo que a cópia não sabe recriar', () => {
  for (const [criar, apagar] of [
    ['create materialized view public.mv_teste as select 1 as n', 'drop materialized view public.mv_teste'],
    ['create domain public.dominio_teste as text', 'drop domain public.dominio_teste'],
    ['create table public.partes_teste (n int) partition by range (n)', 'drop table public.partes_teste'],
    ['create rule regra_teste as on delete to public.profiles do instead nothing', 'drop rule regra_teste on public.profiles'],
  ]) {
    q(criar);
    denied(() => abrir(), /ainda não sabe recriar isto: .*_teste/);
    assert.equal(q("select count(*) from pg_proc where proname = 'utime_copia_externa'"), '0');
    q(apagar);
  }
});

test('ida e volta: dados difíceis, estrutura inteira e nada além do escopo', async () => {
  const { conferirDados, diferencas, sqlDeRestauracao } = await pacote;
  const ana = user();
  routine(ana, 2, 2, 2);
  day(ana, shift(today(), -1), 2, 1, 0);
  q(`update auth.users set encrypted_password = 'senha-cifrada', recovery_token = 'FICHA-R', confirmation_token = 'FICHA-C', email_change_token_new = 'FICHA-E' where id = '${ana}'`);
  q(`create type public."Humor" as enum ('bom', 'ru''im');
     create function public.padrao_teste() returns text language sql immutable set search_path = '' as $f$ select 'a\\b;$x$ 100% -- texto'::text $f$;
     create table public."Tabela Nova" (id bigint generated always as identity (start 100 increment 5) primary key, s serial, "Coluna ""x""" text default public.padrao_teste(),
       h public."Humor" default 'bom', sai int, dobro int generated always as (s * 2) stored, js json, b bytea, f float8, t timestamptz, i interval, a text[]);
     alter table public."Tabela Nova" drop column sai;
     insert into public."Tabela Nova" ("Coluna ""x""", h, js, b, f, t, i, a) values
       (E'linha\\nnova\\ttab \\\\. \\\\N "aspas" ''simples'' \\r 😀', 'ru''im', '{"a" :  1,"a":2}', '\\x00ff5c', 'NaN', 'infinity', '1 mon 2 days 03:04:05.6', array['a,b', '{c}', null, '"', '\\']),
       (null, null, null, null, 0.1, '2026-12-31 02:59:59.123456+00', null, '{}'), ('', 'bom', 'null', '', '-infinity', null, '-1 day', null);
     create unique index "Índice parcial" on public."Tabela Nova" (lower("Coluna ""x""")) where s > 1;
     alter table public."Tabela Nova" enable row level security, force row level security, add constraint "regra nova" check (f <> 7) not valid;
     create policy "só leitura" on public."Tabela Nova" as restrictive for select to authenticated using (true);
     revoke all on public."Tabela Nova" from anon, authenticated; grant select (id), update (h) on public."Tabela Nova" to authenticated;
     create view public.resumo_teste with (security_invoker = true) as select id, dobro from public."Tabela Nova";
     create function public.gatilho_teste() returns trigger language plpgsql as $f$ begin return new; end $f$;
     create trigger parado before update on public."Tabela Nova" for each row execute function public.gatilho_teste(); alter table public."Tabela Nova" disable trigger parado;
     comment on table public."Tabela Nova" is 'it''s 100%';`);
  q(`create schema aviso_teste; create function aviso_teste.http() returns trigger language plpgsql as $f$ begin return new; end $f$;
     create trigger aviso after insert on public.profiles for each row execute function aviso_teste.http('CHAVE-DO-AVISO');
     create table aviso_teste.fila (n int); create role ${papel};
     create schema utime_copia; create table utime_copia.profiles as select 'COPIA-INTERNA'::text as marca;`);

  const { saida, codigo } = abrir();
  assert.match(saida, /não conhece\|public\.Tabela Nova \(3\)/, 'a tabela desconhecida entra e aparece pelo nome');
  for (const nome of ['aviso_teste', papel, 'profiles.aviso']) assert.ok(saida.includes(nome), `avisa ${nome}`);
  const dados = pedir(codigo);
  const texto = JSON.stringify(dados);
  assert.doesNotMatch(texto, /FICHA-|CHAVE-DO-AVISO|COPIA-INTERNA/);
  assert.match(texto, /senha-cifrada/);
  conferirDados(dados);

  psql(['-c', `create database ${novo} template ${base}_vazia`], 'postgres');
  execFileSync('psql', [...flags, '--single-transaction', '-d', novo, '-f', '-'], { input: sqlDeRestauracao(dados), stdio: ['pipe', 'ignore', 'pipe'] });
  assert.equal(psql(['-c', 'select count(*) from auth.users where recovery_token is null or confirmation_token is null'], novo), '0', 'o login não aceita nulo nesses códigos');
  assert.deepEqual(diferencas(dados, pedir(abrir(novo).codigo, novo)), []);
  assert.equal(psql(['-c', `insert into public."Tabela Nova" (h) values ('bom') returning id, s, "Coluna ""x"""`], novo), '115|4|a\\b;$x$ 100% -- texto', 'contadores e padrões continuam de onde estavam');

  const mexida = structuredClone(dados);
  mexida.tabelas[0].conteudo.push('(x)');
  assert.throws(() => conferirDados(mexida), /chegou diferente/);
  mexida.tabelas[0].resumo = 'outro';
  mexida.estrutura.pop();
  assert.equal(diferencas(dados, mexida).length, 3);
});

test('cifra: abre com ferramentas comuns e recusa frase errada e alteração', async () => {
  const { cifrar, decifrar, sha256 } = await pacote;
  const conteudo = randomBytes(5000);
  const frase = 'frase só de teste, com acento';
  const { fechado, ficha } = cifrar(conteudo, frase, 'x.enc');
  assert.deepEqual(decifrar(fechado, ficha, frase), conteudo);
  assert.throws(() => decifrar(fechado, ficha, `${frase}.`), /HMAC diferente/);
  for (const posicao of [0, 9, 20, fechado.length - 1]) {
    const mexido = Buffer.from(fechado);
    mexido[posicao] ^= 1;
    assert.throws(() => decifrar(mexido, ficha, frase), /SHA-256 diferente/);
    assert.throws(() => decifrar(mexido, ficha.replace(sha256(fechado), sha256(mexido)), frase), /HMAC diferente/);
  }
  assert.throws(() => decifrar(fechado.subarray(0, -16), ficha.replace(sha256(fechado), sha256(fechado.subarray(0, -16))), frase), /HMAC diferente/);

  const ambiente = { ...process.env, FRASE: frase };
  assert.deepEqual(execFileSync('openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-iter', '600000', '-pass', 'env:FRASE'], { input: fechado, env: ambiente }), conteudo);
  const sal = /^sal-do-hmac: (\w+)$/m.exec(ficha)?.[1] ?? '';
  const chave = /key=(\w{64})/.exec(execFileSync('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-iter', '600000', '-S', sal, '-P', '-pass', 'env:FRASE'], { env: ambiente, encoding: 'utf8' }))?.[1];
  const hmac = execFileSync('openssl', ['dgst', '-sha256', '-mac', 'HMAC', '-macopt', `hexkey:${chave}`], { input: fechado, encoding: 'utf8' });
  assert.ok(hmac.trim().endsWith(/^hmac-sha256: (\w+)$/m.exec(ficha)?.[1] ?? 'x'));
});
