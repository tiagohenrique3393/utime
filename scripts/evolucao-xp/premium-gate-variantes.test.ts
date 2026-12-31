/// <reference types="node" />
/**
 * Prova que premium-gate.test.ts acusa implementações ruins, não acusa as boas escritas de outro jeito,
 * e que o caminho do diagnóstico até a conferência funciona. Só Postgres LOCAL descartável.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test, { before } from 'node:test';
import { pathToFileURL } from 'node:url';

import { db, psql, root, useDatabase } from './harness';

useDatabase(false);

const dir = mkdtempSync(join(tmpdir(), 'xp-variantes-'));
const file = (name: string, text: string) => { writeFileSync(join(dir, name), text); return join(dir, name); };
const read = (name: string) => readFileSync(resolve(root, 'supabase', name), 'utf8');
const DIAGNOSE = 'DIAGNOSE-PROD-funcoes-premium-READ-ONLY.sql';
let tools: any;
before(async () => { tools = await import(pathToFileURL(resolve(root, 'scripts/evolucao-xp/premium-defs.mjs')).href); });

/** Roda o contrato inteiro com as definições e devolve os números das provas que falharam. */
function broken(definitions: string, diagnosis = '') {
  const env: NodeJS.ProcessEnv = { ...process.env, XP_PREMIUM_DEFS: definitions, XP_PREMIUM_RESULTADO: diagnosis };
  delete env.NODE_TEST_CONTEXT;
  const child = spawnSync('npx', ['tsx', '--test', '--test-reporter=tap', 'scripts/evolucao-xp/premium-gate.test.ts'], { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const done = [...child.stdout.matchAll(/^(not ok|ok) \d+ - (P\d\d) /gm)];
  assert.equal(new Set(done.map((item) => item[2])).size, 23, child.stdout.slice(-3000) + child.stderr);
  return { failed: done.filter((item) => item[1] === 'not ok').map((item) => item[2]), text: child.stdout };
}

const premium = (body: string, options = 'volatile') => `
  create or replace function public.challenge_is_premium(uid uuid) returns boolean language plpgsql ${options} security definer set search_path = '' as $f$ ${body} $f$;`;
const gate = (body: string) => `
  create or replace function public.utime_require_premium() returns void language plpgsql security definer set search_path = '' as $f$ ${body} $f$;`;
const RULE = "return exists (select 1 from public.profiles p where p.user_id = uid and p.plan = 'premium');";

/** [variante, definições, provas que precisam falhar] */
const bad: [string, string, string[]][] = [
  ['responde por quem está conectado e ignora a pessoa perguntada', premium("begin return exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.plan = 'premium'); end"), ['P15', 'P16', 'P17']],
  ['diz "não" para qualquer pessoa que não seja a conectada', premium(`begin if uid is distinct from auth.uid() then return false; end if; ${RULE} end`), ['P15', 'P16', 'P17']],
  ['dá erro para qualquer pessoa que não seja a conectada', premium(`begin if uid is distinct from auth.uid() then raise exception 'sem permissão'; end if; ${RULE} end`), ['P13', 'P15', 'P16', 'P17']],
  ['só responde ao papel do aplicativo', premium(`begin if coalesce(auth.role(), '') <> 'authenticated' then return false; end if; ${RULE} end`), ['P15', 'P17']],
  ['sempre verdadeira', premium('begin return true; end'), ['P03', 'P07', 'P11', 'P13', 'P14', 'P15', 'P17']],
  ['sempre falsa', premium('begin return false; end'), ['P04', 'P11', 'P12', 'P15', 'P17']],
  ['lê uma coluna do perfil que o cliente grava', `alter table public.profiles add column assinante boolean not null default false; ${premium("begin return exists (select 1 from public.profiles p where p.user_id = uid and (p.plan = 'premium' or p.assinante)); end")}`, ['P07']],
  ['lê os dados que a pessoa grava na própria conta', premium(`begin if exists (select 1 from auth.users u where u.id = uid and u.raw_user_meta_data->>'plan' = 'premium') then return true; end if; ${RULE} end`), ['P08']],
  ['confia em tabela de assinatura aberta ao cliente', `create table public.assinaturas (user_id uuid, ativa boolean); ${premium(`begin if exists (select 1 from public.assinaturas a where a.user_id = uid and a.ativa) then return true; end if; ${RULE} end`)}`, ['P09']],
  ['gatilho do plano desligado', '-- @depois: alter table public.profiles disable trigger profiles_protect_plan', ['P07']],
  ['gatilho desligado e função que não repara o vitalício', `-- @depois: alter table public.profiles disable trigger profiles_protect_plan\n${premium(`begin ${RULE} end`)}`, ['P07', 'P12']],
  ['trava do círculo vazia', gate('begin return; end'), ['P03', 'P05', 'P11']],
  ['trava do círculo deixa passar quem não tem sessão', gate("begin if auth.uid() is not null and not public.challenge_is_premium(auth.uid()) then raise exception 'O UTime Circle é uma função Premium.'; end if; end"), ['P05']],
  ['pessoa nula conta como Premium', premium(`begin if uid is null then return true; end if; ${RULE} end`), ['P13']],
  ['o cliente pode executar a função', 'grant execute on function public.challenge_is_premium(uuid) to authenticated;', ['P02', 'P06']],
  ['o plano novo demora a valer', premium("begin return exists (select 1 from public.profiles p where p.user_id = uid and p.plan = 'premium' and p.updated_at < now() - interval '1 day'); end"), ['P04', 'P11']],
  ['fonte separada, sem atualizar profiles.plan', `
    -- @plano premium: insert into public.assinaturas (user_id, ativa) values (:uid, true)
    -- @plano free: delete from public.assinaturas where user_id = :uid
    -- @plano vencido: update public.assinaturas set ativa = false where user_id = :uid
    create table public.assinaturas (user_id uuid primary key references auth.users (id) on delete cascade, ativa boolean not null);
    alter table public.assinaturas enable row level security; revoke all on public.assinaturas from anon, authenticated;
    ${premium("begin return public.utime_user_has_lifetime(uid) or exists (select 1 from public.assinaturas a where a.user_id = uid and a.ativa); end")}`.replace(/^ {4}/gm, ''), ['P18']],
  ['versão antiga do repositório, que só lê o plano e esquece o vitalício', premium(`begin ${RULE} end`, 'stable'), ['P12', 'P15', 'P18']],
  ['versão antiga do repositório, que grava o plano ao responder', premium(`begin if public.utime_user_is_lifetime(uid) then update public.profiles set plan = 'premium' where user_id = uid and plan <> 'premium'; end if; ${RULE} end`), ['P16', 'P19']],
  ['grava no perfil a cada pergunta', premium(`begin update public.profiles set first_name = first_name || '.' where user_id = uid; ${RULE} end`), ['P19', 'P20']],
];
for (const [title, sql, expected] of bad) {
  test(`acusa: ${title}`, (t) => {
    const { failed } = broken(file('ruim.sql', sql));
    t.diagnostic(`falham ${failed.join(', ')}`);
    assert.deepEqual(expected.filter((name) => !failed.includes(name)), [], `falharam só ${failed.join(', ')}`);
  });
}

const subscription = `
-- @plano premium: insert into public.assinaturas (user_id, vence_em) values (:uid, now() + interval '30 days') on conflict (user_id) do update set vence_em = excluded.vence_em; update public.profiles set plan = 'premium' where user_id = :uid
-- @plano free: delete from public.assinaturas where user_id = :uid; update public.profiles set plan = 'free' where user_id = :uid
-- @plano vencido: update public.assinaturas set vence_em = now() where user_id = :uid; update public.profiles set plan = 'free' where user_id = :uid
`;
const legitimate = `
create table public.assinaturas (user_id uuid, vence_em timestamp with time zone);
create unique index assinaturas_user on public.assinaturas (user_id);
alter table public.assinaturas enable row level security;
revoke all on public.assinaturas from anon, authenticated;
grant select on public.assinaturas to authenticated;
create policy "assinaturas próprias" on public.assinaturas for select to authenticated using (auth.uid() = user_id);
create function public.assinatura_ativa(pessoa uuid) returns boolean language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.assinaturas a where a.user_id = pessoa and a.vence_em > now());
$f$;
revoke all on function public.assinatura_ativa(uuid) from public, anon, authenticated;
${premium(`
begin
  -- Vitalício não depende de assinatura || nem de webhook.
  if public.utime_user_has_lifetime(uid) then

    return true;
  end if;
  return public.assinatura_ativa(uid);
end;
`, 'stable')}
${gate(`
declare
  actor uuid := auth.uid();
begin
  if actor is null or public.challenge_is_premium(actor) is not true then
    raise exception 'O UTime Circle é uma função Premium.';
  end if;
end;
`)}`;

test('do diagnóstico à conferência: monta, prova, compara e mostra o que muda, sem gravar nada', () => {
  psql(['-c', legitimate]);
  const query = read(DIAGNOSE);
  const run = (args: string[]) => execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', db, ...args, '-c', query], { encoding: 'utf8' });
  const table = run(['--csv']);
  const rows = tools.lerResultado(table);
  const markdown = `| n | objeto | tipo | conteudo |\n| --- | --- | --- | --- |\n${rows.map((row: any) => `| ${row.n} | ${row.objeto} | ${row.tipo} | ${row.conteudo.trimEnd()} |`).join('\n')}`;
  const { sql, codigos, avisos } = tools.montar(rows);
  assert.equal(tools.montar(tools.lerResultado(markdown)).codigos.challenge_is_premium, codigos.challenge_is_premium);
  assert.deepEqual(tools.montar(tools.lerResultado(JSON.stringify(rows))).codigos, codigos);
  assert.match(avisos.join('\n'), /public\.assinaturas não existe no repositório/);

  // Texto incompleto ou alterado na cópia não passa.
  assert.throws(() => tools.lerResultado(table.split('\n').filter((line: string) => !/^5,/.test(line)).join('\n')), /falta a linha 5/);
  assert.throws(() => tools.montar(tools.lerResultado(table.replace('return true;', 'return false;'))), /código [0-9a-f]{12}, esperado/);

  const definitions = file('producao.sql', `${sql}\ncreate unique index if not exists assinaturas_user on public.assinaturas (user_id);\n${subscription}`);
  const { failed, text } = broken(definitions, file('resultado.csv', table));
  assert.deepEqual(failed, [], text.slice(-3000));
  // Uma trava a menos em quem chama, no banco oficial, aparece na comparação.
  const missing = broken(definitions, file('outro.csv', table.replace('circle_board, ', '')));
  assert.deepEqual(missing.failed, ['P21']);
  assert.match(missing.text, /só na produção: QUEM CHAMA utime_require_premium/);

  const verify = 'VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql';
  const saved = tools.PACOTE.map(read);
  assert.throws(() => tools.planoDeAceite(sql.replace('return public.assinatura_ativa(uid);', 'return true;'), rows), /Só o texto da produção pode ser aceito/);
  const plan = tools.planoDeAceite(sql, rows);
  assert.deepEqual(plan.codigos, codigos);
  const result = (sqlText: string) => psql(['-c', sqlText]).split('\n')[0];
  assert.match(result(read(verify)), /PARE\|35 de 37/);
  assert.match(result(plan.arquivos.get(resolve(root, 'supabase', verify))), /PODE SEGUIR\|37 de 37/);
  assert.deepEqual(tools.PACOTE.map(read), saved);
});
