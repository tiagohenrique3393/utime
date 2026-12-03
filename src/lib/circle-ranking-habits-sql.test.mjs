import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function assert(condition, label) {
  if (!condition) {
    throw new Error(label);
  }
}

const files = [
  'supabase/circle-ranking-habits.sql',
  'supabase/APPLY-PROD-circle-ranking-habits.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-VERIFY.sql',
  'supabase/ROLLBACK-PROD-circle-ranking-habits.sql',
];

const ranking = readFileSync(resolve('supabase/circle-ranking-habits.sql'), 'utf8');
const apply = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits.sql'), 'utf8');
const preflight = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT.sql'), 'utf8');
const verify = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-VERIFY.sql'), 'utf8');
const rollback = readFileSync(resolve('supabase/ROLLBACK-PROD-circle-ranking-habits.sql'), 'utf8');
const friends = readFileSync(resolve('supabase/circle-friends-fix.sql'), 'utf8');
const circle = readFileSync(resolve('supabase/circle.sql'), 'utf8');

assert(ranking === apply, 'APPLY-PROD deve ser byte-identical a circle-ranking-habits.sql');

for (const file of files) {
  const sql = readFileSync(resolve(file), 'utf8');
  const code = sql
    .split('\n')
    .filter((line) => !/^\s*--/.test(line))
    .join('\n');
  assert(!/^\s*delete\s+from\s+public\.(circle_|user_habits|habit_day_logs|profiles)/im.test(code), `${file} não apaga dados de produto`);
  assert(!/\btruncate\s+/i.test(code), `${file} não faz TRUNCATE`);
  assert(!/\bdrop\s+table\b/i.test(code), `${file} não DROP TABLE`);
}

assert(ranking.includes("set_config('utime.close_limit', '2', true)"), 'board/trajectory setam close_limit');
assert((ranking.match(/set_config\('utime\.close_limit'/g) || []).length >= 2, 'close_limit em board e trajectory');
assert(ranking.includes('use_frozen'), 'rank_as_of tem path congelado para período fechado');
assert(ranking.includes('period_closed'), 'trajectory distingue período fechado');
assert(ranking.includes('day_scores'), 'trajectory agrega day_points em passagem única');
assert(ranking.includes('my_rank - 5'), 'board inclui janela nearby');
assert(ranking.includes('limit 200'), 'board mantém topo navegável 200 (não é teto do universo)');
assert(ranking.includes('second_count'), 'board expõe second_count');
assert(ranking.includes('third_count'), 'board expõe third_count');
assert(ranking.includes('utime_require_premium'), 'gate Premium nas RPCs');
assert(ranking.includes('security definer'), 'SECURITY DEFINER');
assert(ranking.includes("set search_path = ''"), 'search_path vazio');
assert(ranking.includes('revoke all on function public.circle_board'), 'revoke anon/public no board');
assert(ranking.includes('revoke all on function public.circle_rank_as_of'), 'revoke rank_as_of');
assert(ranking.includes('revoke all on function public.circle_trajectory'), 'revoke trajectory');
assert(ranking.includes('circle_are_friends_as_of'), 'amigos via helper as_of');
assert(ranking.includes('friends_day'), 'board usa friends_day');
assert(ranking.includes('UNIFIED BLOCKED'), 'bloqueia APPLY sem helper friends-as-of');
assert(!/select 1 from public\.circle_friends friend/i.test(ranking), 'sem EXISTS vivo de amigos');
assert(ranking.includes('begin;'), 'UNIFIED em transação');
assert(ranking.includes('commit;'), 'UNIFIED fecha transação');

// Não reintroduzir bug #21: perform close_elapsed deve vir depois do set_config (ignora comentários).
const boardIdx = ranking.indexOf('create or replace function public.circle_board');
const trajIdx = ranking.indexOf('create or replace function public.circle_trajectory');
const boardBody = ranking.slice(boardIdx, trajIdx);
const trajBody = ranking.slice(trajIdx);
for (const [name, body] of [
  ['circle_board', boardBody],
  ['circle_trajectory', trajBody],
]) {
  const code = body
    .split('\n')
    .filter((line) => !/^\s*--/.test(line))
    .join('\n');
  const closeCall = code.indexOf('perform public.circle_close_elapsed()');
  const limitSet = code.indexOf("set_config('utime.close_limit'");
  assert(closeCall > 0 && limitSet > 0 && limitSet < closeCall, `${name}: close_limit ANTES de close_elapsed`);
}

assert(friends.includes("set_config('utime.close_limit', '2', true)"), 'friends-fix ainda é referência do close_limit');
assert(friends.includes('utime.close_limit'), 'close_elapsed friends-fix lê close_limit');
assert(circle.includes("timezone('America/Sao_Paulo'"), 'circle_today usa America/Sao_Paulo');

assert(preflight.includes('close_limit_aware'), 'PREFLIGHT checa close_limit');
assert(preflight.includes('READ-ONLY') || preflight.includes('Não altera'), 'PREFLIGHT é read-only');
assert(verify.includes('has_close_limit'), 'VERIFY checa close_limit no corpo');
assert(verify.includes('has_nearby_window') || verify.includes('my_rank - 5'), 'VERIFY checa nearby');
assert(verify.includes('trajectory_single_pass') || verify.includes('day_scores'), 'VERIFY checa single-pass');

assert(rollback.includes('drop function if exists public.circle_rank_as_of'), 'ROLLBACK remove rank_as_of');
assert(rollback.includes('drop function if exists public.circle_trajectory'), 'ROLLBACK remove trajectory');
assert(rollback.includes("set_config('utime.close_limit', '2', true)"), 'ROLLBACK board preserva close_limit');
const rollbackCode = rollback
  .split('\n')
  .filter((line) => !/^\s*--/.test(line))
  .join('\n');
assert(!/second_count|third_count/.test(rollbackCode), 'ROLLBACK volta assinatura sem second/third');
assert(!/delete\s+from\s+public\.circle_results/i.test(rollbackCode), 'ROLLBACK não apaga results');

// Path congelado: em período fechado no fim, usa circle_results — não só events
assert(/use_frozen[\s\S]*circle_results[\s\S]*return;/m.test(ranking) || ranking.includes('use_frozen := period_closed'), 'frozen path explícito');

console.log('circle-ranking-habits-sql-ok');
