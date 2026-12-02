import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

function assert(condition, label) {
  if (!condition) {
    throw new Error(label);
  }
}

const files = [
  'supabase/circle-ranking-habits.sql',
  'supabase/APPLY-PROD-circle-ranking-habits.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-UNIFIED-SAFE.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-INDEXES.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-DIAGNOSE-LOCKS.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT-01.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT-02.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-VERIFY.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-VERIFY-01.sql',
  'supabase/APPLY-PROD-circle-ranking-habits-VERIFY-07.sql',
  'supabase/ROLLBACK-PROD-circle-ranking-habits.sql',
];

const ranking = readFileSync(resolve('supabase/circle-ranking-habits.sql'), 'utf8');
const apply = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits.sql'), 'utf8');
const safe = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-UNIFIED-SAFE.sql'), 'utf8');
const indexes = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-INDEXES.sql'), 'utf8');
const diagnose = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-DIAGNOSE-LOCKS.sql'), 'utf8');
const preflight = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT.sql'), 'utf8');
const preflight01 = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT-01.sql'), 'utf8');
const preflight02 = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT-02.sql'), 'utf8');
const verify = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-VERIFY.sql'), 'utf8');
const rollback = readFileSync(resolve('supabase/ROLLBACK-PROD-circle-ranking-habits.sql'), 'utf8');
const friends = readFileSync(resolve('supabase/circle-friends-fix.sql'), 'utf8');
const circle = readFileSync(resolve('supabase/circle.sql'), 'utf8');

assert(ranking === apply, 'APPLY-PROD deve ser byte-identical a circle-ranking-habits.sql');
assert(ranking === safe, 'UNIFIED-SAFE deve ser byte-identical ao apply canônico');

for (const file of files) {
  assert(existsSync(resolve(file)), `arquivo existe: ${file}`);
  const sql = readFileSync(resolve(file), 'utf8');
  const code = sql
    .split('\n')
    .filter((line) => !/^\s*--/.test(line))
    .join('\n');
  assert(!/^\s*delete\s+from\s+public\.(circle_|user_habits|habit_day_logs|profiles)/im.test(code), `${file} não apaga dados de produto`);
  assert(!/\btruncate\s+/i.test(code), `${file} não faz TRUNCATE`);
  assert(!/\bdrop\s+table\b/i.test(code), `${file} não DROP TABLE`);
  assert(!/\bdrop\s+.*\scascade\b/i.test(code), `${file} não usa DROP CASCADE`);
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
assert(ranking.includes('begin;'), 'UNIFIED em transação');
assert(ranking.includes('commit;'), 'UNIFIED fecha transação');
assert(ranking.includes("set local lock_timeout"), 'SAFE tem lock_timeout');
assert(ranking.includes("set local statement_timeout"), 'SAFE tem statement_timeout');
assert(!/^\s*create\s+index\b/im.test(ranking.split('\n').filter((l) => !/^\s*--/.test(l)).join('\n')), 'SAFE não cria índices (vão em INDEXES.sql)');

assert(indexes.includes('circle_memberships_user_cycle_idx'), 'INDEXES cria memberships cycle');
assert(indexes.includes('circle_results_period_idx'), 'INDEXES cria results period');
assert(indexes.toLowerCase().includes('concurrently'), 'INDEXES documenta CONCURRENTLY');

assert(diagnose.includes('pg_stat_activity') || diagnose.includes('pg_blocking_pids'), 'DIAGNOSE olha activity/locks');
assert(diagnose.includes('reltuples'), 'DIAGNOSE usa estimates, não count(*)');
assert(!/count\(\*\)\s+from\s+public\.circle_events/i.test(diagnose), 'DIAGNOSE não count(*) events');
assert(diagnose.includes("statement_timeout"), 'DIAGNOSE tem statement_timeout');

assert(preflight01.includes('close_limit_aware'), 'PREFLIGHT-01 checa close_limit (bloqueante)');
assert(preflight01.includes('BLOQUEANTE') || preflight01.includes('close_limit'), 'PREFLIGHT-01 marcado close_limit');
assert(preflight02.includes('helpers') || preflight02.includes('circle_today'), 'PREFLIGHT-02 helpers');
assert(preflight.includes('DEPRECATED') || preflight.includes('FAIL_USE_STEPPED'), 'PREFLIGHT consolidado deprecated');

for (let i = 1; i <= 10; i += 1) {
  const step = `supabase/APPLY-PROD-circle-ranking-habits-PREFLIGHT-${String(i).padStart(2, '0')}.sql`;
  assert(existsSync(resolve(step)), `PREFLIGHT step existe: ${step}`);
  const stepSql = readFileSync(resolve(step), 'utf8');
  assert(!/count\(\*\)\s+from\s+public\.circle_/i.test(stepSql), `${step} sem count(*) em circle_*`);
}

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

assert(
  verify.includes('close_elapsed_limit_aware') || verify.includes('has_close_limit'),
  'VERIFY checa close_limit / close_elapsed',
);
assert(verify.includes('has_nearby_window') || verify.includes('my_rank - 5'), 'VERIFY checa nearby');
assert(verify.includes('trajectory_single_pass') || verify.includes('day_scores'), 'VERIFY checa single-pass');
assert(verify.includes('VERIFY_FINAL') || verify.includes('VERIFY_FAST'), 'VERIFY final consolidado');
assert(verify.includes('circle_close_elapsed'), 'VERIFY final inclui close_elapsed');
assert(!/count\(\*\)\s+from\s+public\.circle_events/i.test(verify), 'VERIFY rápido sem count(*) events');

assert(rollback.includes('drop function if exists public.circle_rank_as_of'), 'ROLLBACK remove rank_as_of');
assert(rollback.includes('drop function if exists public.circle_trajectory'), 'ROLLBACK remove trajectory');
assert(rollback.includes("set_config('utime.close_limit', '2', true)"), 'ROLLBACK board preserva close_limit');
assert(rollback.includes('set local lock_timeout'), 'ROLLBACK tem lock_timeout');
assert(
  /NÃO desfaz o close_limit FIX|não toca|NÃO recria/i.test(rollback),
  'ROLLBACK documenta que não desfaz close_limit FIX',
);
const rollbackCode = rollback
  .split('\n')
  .filter((line) => !/^\s*--/.test(line))
  .join('\n');
assert(!/second_count|third_count/.test(rollbackCode), 'ROLLBACK volta assinatura sem second/third');
assert(!/delete\s+from\s+public\.circle_results/i.test(rollbackCode), 'ROLLBACK não apaga results');
assert(
  !/create\s+or\s+replace\s+function\s+public\.circle_close_elapsed/i.test(rollbackCode),
  'ROLLBACK não recria circle_close_elapsed',
);

// UNIFIED NÃO deve recriar close_elapsed (evita overwrite do FIX / friends-fix).
const safeCode = safe
  .split('\n')
  .filter((line) => !/^\s*--/.test(line))
  .join('\n');
assert(
  !/create\s+or\s+replace\s+function\s+public\.circle_close_elapsed/i.test(safeCode),
  'UNIFIED-SAFE omite recreate de circle_close_elapsed',
);
assert(safe.includes('UNIFIED-SAFE BLOCKED'), 'UNIFIED-SAFE tem precheck fail-loud');
assert(safe.includes('closed_count'), 'UNIFIED-SAFE precheck exige batch counter');
assert(existsSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-APPLY.md')), 'APPLY guide existe');
assert(existsSync(resolve('supabase/APPLY-PROD-circle-close-limit-FIX.sql')), 'close-limit FIX existe');
const applyGuide = readFileSync(resolve('supabase/APPLY-PROD-circle-ranking-habits-APPLY.md'), 'utf8');
assert(/Nunca|NUNCA|Proibido/i.test(applyGuide) && applyGuide.includes('circle.sql'), 'APPLY proíbe circle.sql');
assert(/circle-2\.sql/.test(applyGuide), 'APPLY proíbe circle-2.sql');

// Path congelado: em período fechado no fim, usa circle_results — não só events
assert(/use_frozen[\s\S]*circle_results[\s\S]*return;/m.test(ranking) || ranking.includes('use_frozen := period_closed'), 'frozen path explícito');

// circle.sql legado NÃO é close_limit-aware (motivo do ban em prod).
const circleCloseIdx = circle.indexOf('create or replace function public.circle_close_elapsed');
assert(circleCloseIdx > 0, 'circle.sql define close_elapsed');
const circleCloseBody = circle.slice(circleCloseIdx, circleCloseIdx + 2500);
assert(!circleCloseBody.includes('utime.close_limit'), 'circle.sql legado SEM close_limit (ban prod)');
assert(friends.includes('utime.close_limit'), 'friends-fix é a fonte close_limit');

console.log('circle-ranking-habits-sql-ok');
