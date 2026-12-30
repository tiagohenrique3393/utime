import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { as, day, json, psql, q, root, routine, today, useDatabase, user } from './harness';

useDatabase(false);
const file = (name: string) => psql(['-f', resolve(root, `supabase/${name}-PROD-copia-antes-do-xp.sql`)]);
const digest = () =>
  json<Record<string, string>>(`select json_object_agg(relname, (xpath('/row/d/text()', query_to_xml(format('select md5(coalesce(string_agg(t::text, '','' order by t::text), '''')) as d from public.%I t', relname), true, true, '')))[1]::text)
    from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`);

test('cópia, estrago, recuperação e limpeza', () => {
  const [ana, bia, caio] = [user(), user('free'), user()];
  for (const uid of [ana, bia, caio]) {
    routine(uid, 2, 2, 2);
    day(uid, q(`select date '${today()}' - 3`), 2, 1, 0);
  }
  const original = digest();
  assert.match(file('BACKUP'), /COPIA PRONTA/);
  assert.deepEqual(digest(), original, 'copiar não muda nada');
  assert.throws(() => file('BACKUP'), /COPIA BLOQUEADA/);
  assert.throws(() => as(ana, 'select count(*) from utime_copia.profiles'), /permission denied/);
  assert.match(file('RESTORE'), /NADA A RECUPERAR/);

  q(`set session_replication_role = replica; delete from public.habit_day_logs; delete from public.user_habits where user_id = '${ana}'; delete from public.profiles where user_id = '${bia}';`);
  assert.notDeepEqual(digest(), original);
  assert.match(file('RESTORE'), /RECUPERADO/);
  assert.deepEqual(digest(), original, 'tudo o que sumiu voltou igual');

  q(`update public.profiles set first_name = 'Novo' where user_id = '${ana}'`);
  file('RESTORE');
  assert.equal(q(`select first_name from public.profiles where user_id = '${ana}'`), 'Novo', 'linha atual não é trocada sem pedido');

  q(`begin; select set_config('utime.allow_account_purge', '1', true); delete from auth.users where id = '${caio}'; commit;`);
  file('RESTORE');
  assert.equal(q(`select count(*) from public.user_habits where user_id = '${caio}'`), '0', 'conta excluída não volta');

  const live = digest();
  assert.match(file('DROP'), /COPIA APAGADA/);
  assert.deepEqual(digest(), live);
});
