import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const sql = readFileSync(resolve('supabase/delete-account.sql'), 'utf8');
const diagnose = readFileSync(resolve('supabase/delete-account-diagnose.sql'), 'utf8');

function assert(condition, label) {
  if (!condition) {
    throw new Error(label);
  }
}

const ownDeletes = [
  'delete from public.habit_day_logs where user_id = uid;',
  'delete from public.circle_events where user_id = uid;',
  'delete from public.hydration_days where user_id = uid;',
  'delete from public.day_celebrations where user_id = uid;',
  'delete from public.user_habits where user_id = uid;',
  'delete from public.habit_routines where user_id = uid;',
  'delete from public.circle_friends where owner_id = uid or friend_id = uid;',
  'delete from public.circle_friend_requests where from_id = uid or to_id = uid;',
  'delete from public.circle_memberships where user_id = uid;',
  'delete from public.circle_results where user_id = uid;',
  'delete from public.journey_days where user_id = uid;',
  'delete from public.journey_state where user_id = uid;',
  'delete from public.profiles where user_id = uid;',
  'delete from auth.users where id = uid;',
];

for (const statement of ownDeletes) {
  assert(sql.includes(statement), `falta ${statement}`);
}

for (const preserved of ['habit_catalog', 'circle_personal_habits', 'circle_closures', 'circle_setup']) {
  assert(!new RegExp(`delete\\s+from\\s+public\\.${preserved}\\b`, 'i').test(sql), `preserva ${preserved}`);
}

assert(!/delete\s+from\s+storage\.objects/i.test(sql), 'nao apaga storage.objects');
assert(!/execute\s+(?:pg_catalog\.)?format\(\s*'delete/i.test(sql), 'sem delete dinamico');
assert(/execute\s+pg_catalog\.format\(\s*'select count\(\*\)/i.test(sql), 'conta vinculos sem cascade');
assert((sql.match(/execute\s+(?:pg_catalog\.)?format\(/gi) ?? []).length === 1, 'um unico execute');
assert(sql.includes('uid uuid := auth.uid()'), 'identidade da sessao');
assert(!sql.includes('user_id uuid'), 'pesquisa sem identificador');
assert(/function public\.delete_own_account\(\s*reason text/s.test(sql), 'sem id de terceiro');
assert(
  sql.includes('grant execute on function public.delete_own_account(text, text, text) to authenticated;'),
  'somente autenticado',
);
assert(
  sql.includes('revoke all on function public.delete_own_account(text, text, text) from public, anon;'),
  'anon bloqueado',
);
assert(
  sql.includes('alter function public.delete_own_account(text, text, text) owner to postgres;'),
  'dono postgres',
);
assert(sql.includes("raise exception 'avatar files remain'"), 'foto restante interrompe');
assert(sql.includes("raise exception 'account delete blocked'"), 'vinculo sem cascade interrompe');
assert(sql.includes("set_config('utime.allow_account_purge', '1', true)"), 'purge libera dia fechado');

const lock = readFileSync(resolve('supabase/constancy-day-lock.sql'), 'utf8');
assert(lock.includes("current_setting('utime.allow_account_purge', true)"), 'trigger respeita purge');
assert(lock.includes("raise exception 'closed day'"), 'trigger ainda bloqueia dia fechado');

const verifyBefore = readFileSync(
  resolve('supabase/VERIFY-BEFORE-PROD-delete-account-closed-day-READ-ONLY.sql'),
  'utf8',
);
assert(verifyBefore.includes('union all'), 'VERIFY BEFORE unificado');
assert(verifyBefore.includes('row_id'), 'VERIFY BEFORE tem row_id');
assert(verifyBefore.includes("'V05'"), 'VERIFY BEFORE tem V05');
const verifyBeforeNoComments = verifyBefore.replace(/--[^\n]*/g, '');
assert(
  !/\b(insert|update|drop|create|alter|truncate|grant|revoke)\b/i.test(verifyBeforeNoComments),
  'VERIFY BEFORE somente leitura',
);

const apply = readFileSync(resolve('supabase/APPLY-PROD-delete-account-closed-day.sql'), 'utf8');
assert(apply.includes("set_config('utime.allow_account_purge', '1', true)"), 'APPLY seta purge');
assert(apply.includes('uid uuid := auth.uid()'), 'APPLY mantem auth.uid');
assert(apply.includes("interval '10 minutes'"), 'APPLY mantem JWT 10 min');

const antiBypass = readFileSync(
  resolve('supabase/VERIFY-PROD-delete-account-purge-anti-bypass-READ-ONLY.sql'),
  'utf8',
);
assert(antiBypass.includes("'B01'"), 'anti-bypass tem B01');
assert(antiBypass.includes('union all'), 'anti-bypass unificado');
assert(antiBypass.includes('is_local'), 'anti-bypass documenta is_local');
const antiNoComments = antiBypass.replace(/--[^\n]*/g, '').replace(/'[^']*'/g, "''");
assert(
  !/\b(drop|create|alter|truncate|grant|revoke)\b/i.test(antiNoComments),
  'anti-bypass somente leitura',
);
assert(/^\s*select\b/im.test(antiNoComments), 'anti-bypass só SELECT');
assert(
  lock.includes("tg_op = 'DELETE'") && lock.includes('utime.allow_account_purge'),
  'trigger só libera purge no DELETE',
);

const avatarAt = sql.indexOf("raise exception 'avatar files remain'");
const blockedAt = sql.indexOf("raise exception 'account delete blocked'");
const authAt = sql.indexOf('delete from auth.users where id = uid;');
assert(avatarAt > 0 && avatarAt < authAt, 'foto restante antes do auth');
assert(blockedAt > avatarAt && blockedAt < authAt, 'vinculo antes do auth');
assert((sql.match(/when others then/gi) ?? []).length === 3, 'so a pesquisa e o agendamento ignoram erro');
assert(!/\b(insert|update|delete|drop|create|alter|truncate|grant|revoke|execute)\b/i.test(diagnose), 'diagnostico somente leitura');
assert(diagnose.includes('auth.users'), 'diagnostico lista vinculos de auth.users');
assert(diagnose.includes('storage.objects'), 'diagnostico lista politicas do storage');
