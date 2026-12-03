import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

function assert(condition, label) {
  if (!condition) throw new Error(label);
}

const editorPath = 'supabase/APPLY-PROD-circle-ranking-habits-EDITOR.sql';
const verifyPath = 'supabase/APPLY-PROD-circle-ranking-habits-EDITOR-VERIFY.sql';
assert(existsSync(resolve(editorPath)), 'EDITOR sql exists');
assert(existsSync(resolve(verifyPath)), 'EDITOR VERIFY exists');

const sql = readFileSync(resolve(editorPath), 'utf8');
const verify = readFileSync(resolve(verifyPath), 'utf8');
const code = sql
  .split('\n')
  .filter((line) => !/^\s*--/.test(line))
  .join('\n');

assert(sql.includes('begin;'), 'txn begin');
assert(sql.includes('commit;'), 'txn commit');
assert(sql.includes("set local lock_timeout"), 'lock_timeout');
assert(sql.includes("set local statement_timeout"), 'statement_timeout');

assert(sql.includes('create or replace function public.utime_require_premium()'), 'creates utime_require_premium');
assert(sql.includes('challenge_is_premium(auth.uid())'), 'wrapper uses challenge_is_premium');
assert(sql.includes("raise exception 'O UTime Circle é uma função Premium.'"), 'premium message');
assert(sql.includes('revoke all on function public.utime_require_premium()'), 'revoke require_premium');

assert(sql.includes('EDITOR BLOCKED'), 'fail-loud precheck');
assert(sql.includes('challenge_is_premium(uuid)'), 'precheck requires challenge_is_premium');
assert(sql.includes('utime.close_limit'), 'close_limit awareness');
assert(sql.includes('closed_count'), 'batch counter check');

const preIdx = sql.indexOf('do $pre$');
const premIdx = sql.indexOf('create or replace function public.utime_require_premium');
assert(preIdx > 0 && premIdx > preIdx, 'precheck before creating utime_require_premium');
assert(!/to_regprocedure\('public\.utime_require_premium\(\)'\) is null/.test(sql.slice(preIdx, premIdx)), 'precheck does not require utime_require_premium');

assert(!/create\s+or\s+replace\s+function\s+public\.circle_close_elapsed/i.test(code), 'does not recreate close_elapsed');

assert(sql.includes('create or replace function public.circle_rank_as_of'), 'rank_as_of');
assert(sql.includes('create or replace function public.circle_board'), 'board');
assert(sql.includes('create or replace function public.circle_trajectory'), 'trajectory');
assert(sql.includes('second_count'), 'second_count');
assert(sql.includes('third_count'), 'third_count');
assert(sql.includes('use_frozen'), 'frozen ranks');
assert(sql.includes('day_scores'), 'single-pass traj');
assert(sql.includes('my_rank - 5'), 'nearby±5');
assert(sql.includes('circle_are_friends_as_of'), 'friends-as-of helper');
assert(sql.includes('revoked_at'), 'exige revoked_at no precheck');
assert(!/select 1 from public\.circle_friends friend/i.test(sql), 'sem EXISTS vivo de amigos');
assert((sql.match(/set_config\('utime\.close_limit', '2', true\)/g) || []).length >= 2, 'close_limit before close on board+traj');

assert(/\(select[^\n]*limit 200\)/i.test(sql) || /\(select[\s\S]{0,120}?limit 200\)/i.test(sql), 'paren-wrapped limit 200');
assert(!/limit 200\s*\n\s*union/i.test(sql), 'no bare limit 200 union');
assert(!/limit 200\s+union/i.test(code), 'no bare limit 200 union in code');

assert((sql.match(/perform public\.utime_require_premium\(\);/g) || []).length >= 3, 'direct premium perform in 3 RPCs');
assert(sql.includes("set search_path = ''"), 'search_path empty');
assert(sql.includes('security definer'), 'SECURITY DEFINER');
assert(sql.includes('revoke all on function public.circle_board'), 'revoke board');
assert(sql.includes('grant execute on function public.circle_board'), 'grant board authenticated');

const boardIdx = sql.indexOf('create or replace function public.circle_board');
const trajIdx = sql.indexOf('create or replace function public.circle_trajectory');
const boardBody = sql.slice(boardIdx, trajIdx);
const trajBody = sql.slice(trajIdx);
for (const [name, body] of [
  ['circle_board', boardBody],
  ['circle_trajectory', trajBody],
]) {
  const bare = body
    .split('\n')
    .filter((line) => !/^\s*--/.test(line))
    .join('\n');
  const closeCall = bare.indexOf('perform public.circle_close_elapsed()');
  const limitSet = bare.indexOf("set_config('utime.close_limit'");
  assert(closeCall > 0 && limitSet > 0 && limitSet < closeCall, `${name}: close_limit before close_elapsed`);
}

const commitIdx = sql.indexOf('\ncommit;');
const afterCommit = sql.slice(commitIdx);
assert(afterCommit.includes('create index if not exists circle_memberships_user_cycle_idx'), 'index memberships after commit');
assert(afterCommit.includes('create index if not exists circle_results_period_idx'), 'index results after commit');
assert(!/^\s*create\s+index\b/im.test(code.slice(0, code.indexOf('commit;'))), 'no indexes inside txn');

assert(!/^\s*delete\s+from\s+/im.test(code), 'no DELETE');
assert(!/\btruncate\s+/i.test(code), 'no TRUNCATE');
assert(!/\bdrop\s+table\b/i.test(code), 'no DROP TABLE');
assert(!/\bdrop\s+.*\scascade\b/i.test(code), 'no DROP CASCADE');

assert(verify.includes('EDITOR_VERIFY'), 'verify id');
assert(verify.includes('union_limit_paren_ok') || verify.includes('limit 200'), 'verify checks union paren');
assert(verify.includes('has_utime_require_premium'), 'verify checks premium wrapper');
assert(verify.includes('challenge_is_premium'), 'verify checks challenge_is_premium');
assert(!/count\(\*\)\s+from\s+public\.circle_events/i.test(verify), 'verify no count(*) events');

console.log('circle-editor-sql-ok');
