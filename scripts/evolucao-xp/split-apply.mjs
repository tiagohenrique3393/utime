/**
 * Divide APPLY-PROD-evolucao-xp.sql em partes que cabem num tablet.
 * Cada parte é uma transação própria, exige a anterior e não deixa nada ativo:
 * o aplicativo só enxerga o XP depois da última, e nenhum XP é creditado antes do ACTIVATE.
 * Uso: node scripts/evolucao-xp/split-apply.mjs [--conferir]
 */
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../../supabase');
const FULL = 'APPLY-PROD-evolucao-xp.sql';
const DONE = 'evolucao-xp-1';

const source = readFileSync(resolve(dir, FULL), 'utf8');
const [, body] = source.match(/\nbegin;\n[^]*?set local statement_timeout = '120s';\n([^]*)\ncommit;\s*$/) ?? [];
if (!body) throw new Error('Formato inesperado do APPLY.');
const chunks = body.split(/^-- >>> CORTE\n/m).map((text) => text.trim());
const total = chunks.length;
const name = (n) => `APPLY-PROD-evolucao-xp-PARTE-${n}-de-${total}.sql`;

const lock = `do $fechar$
declare
  proc record;
begin
  for proc in
    select p.oid::regprocedure as signature, p.proname
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.proname like 'experience\\_%' or p.proname like 'evolution\\_%')
      -- Numa reaplicação, o que o aplicativo já usa continua aberto.
      and not (p.proname like 'evolution\\_%' and exists (select 1 from public.utime_schema_migrations where id = '${DONE}'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', proc.signature);
  end loop;
end;
$fechar$;`;

function part(text, index) {
  const n = index + 1;
  const last = n === total;
  const previous = n > 1 ? `
do $ordem$
declare
  ready boolean := false;
begin
  if to_regclass('public.utime_schema_migrations') is not null then
    select exists (select 1 from public.utime_schema_migrations where id = '${DONE}-parte-${n - 1}') into ready;
  end if;
  if not ready then
    raise exception 'PAROU, nada mudou: rode antes a parte ${n - 1} de ${total}.';
  end if;
end;
$ordem$;
` : '';
  const finish = last
    ? `delete from public.utime_schema_migrations where id like '${DONE}-parte-%';`
    : `${lock}

insert into public.utime_schema_migrations (id) values ('${DONE}-parte-${n}') on conflict (id) do nothing;`;
  return `-- UTime: APPLY do XP, PARTE ${n} DE ${total}. NÃO execute sem autorização explícita do owner (SIM).
-- Gerado por scripts/evolucao-xp/split-apply.mjs a partir de ${FULL}. Não edite.
-- Cole o arquivo inteiro numa consulta nova. Resultado esperado: PARTE ${n} DE ${total} OK.
-- Se aparecer erro, esta parte não mudou nada: pare e envie a mensagem. Pode repetir a mesma parte.
-- Interromper entre as partes é seguro: o aplicativo continua como está.

begin;
set local lock_timeout = '8s';
set local statement_timeout = '120s';
${previous}
${text}

${finish}

commit;

select 'PARTE ${n} DE ${total} OK' as resultado;
`;
}

const files = new Map(chunks.map((text, index) => [name(index + 1), part(text, index)]));
const present = readdirSync(dir).filter((file) => /^APPLY-PROD-evolucao-xp-PARTE-/.test(file));
if (process.argv.includes('--conferir')) {
  const stale = [...new Set([...present, ...files.keys()])].filter((file) => !present.includes(file) || readFileSync(resolve(dir, file), 'utf8') !== files.get(file));
  if (stale.length) throw new Error(`Partes desatualizadas: ${stale.join(', ')}. Rode node scripts/evolucao-xp/split-apply.mjs`);
} else {
  present.forEach((file) => rmSync(resolve(dir, file)));
}
for (const [file, text] of files) {
  if (!process.argv.includes('--conferir')) writeFileSync(resolve(dir, file), text);
  console.log(`${file}: ${text.split('\n').length - 1} linhas, ${text.length} caracteres`);
}
