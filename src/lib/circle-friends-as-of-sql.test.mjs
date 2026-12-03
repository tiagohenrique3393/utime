import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

function assert(condition, label) {
  if (!condition) throw new Error(label);
}

const applyPath = 'supabase/APPLY-PROD-circle-friends-as-of.sql';
const diagnosePath = 'supabase/DIAGNOSE-PROD-circle-friends-as-of-READ-ONLY.sql';
const verifyPath = 'supabase/VERIFY-PROD-circle-friends-as-of-READ-ONLY.sql';
const rollbackPath = 'supabase/ROLLBACK-PROD-circle-friends-as-of.sql';
const draftPath = 'supabase/APPLY-PROD-circle-friends-as-of-DRAFT.sql';
const fixPath = 'supabase/APPLY-PROD-circle-friends-as-of-FIX.sql';
const partAPath = 'supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-A.sql';
const partBPath = 'supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-B.sql';
const partCPath = 'supabase/APPLY-PROD-circle-friends-as-of-FINAL-PART-C.sql';
const permanencePath = 'supabase/ANALISE-PROD-circle-historico-permanence.md';
const editorPath = 'supabase/APPLY-PROD-circle-ranking-habits-EDITOR.sql';
const unifiedPath = 'supabase/circle-ranking-habits.sql';
const unifiedApplyPath = 'supabase/APPLY-PROD-circle-ranking-habits.sql';

for (const p of [
  applyPath,
  diagnosePath,
  verifyPath,
  rollbackPath,
  draftPath,
  fixPath,
  partAPath,
  partBPath,
  partCPath,
  permanencePath,
]) {
  assert(existsSync(resolve(p)), `${p} exists`);
}

const apply = readFileSync(resolve(applyPath), 'utf8');
const diagnose = readFileSync(resolve(diagnosePath), 'utf8');
const verify = readFileSync(resolve(verifyPath), 'utf8');
const rollback = readFileSync(resolve(rollbackPath), 'utf8');
const draft = readFileSync(resolve(draftPath), 'utf8');
const permanence = readFileSync(resolve(permanencePath), 'utf8');
const editor = readFileSync(resolve(editorPath), 'utf8');
const unified = readFileSync(resolve(unifiedPath), 'utf8');
const unifiedApply = readFileSync(resolve(unifiedApplyPath), 'utf8');

assert(unified === unifiedApply, 'UNIFIED byte-identical ao APPLY-PROD ranking habits');

const applyCode = apply
  .split('\n')
  .filter((line) => !/^\s*--/.test(line))
  .join('\n');

assert((apply.match(/^begin;/gm) || []).length >= 3, 'APPLY tem ≥3 blocos begin');
assert((apply.match(/^commit;/gm) || []).length >= 3, 'APPLY tem ≥3 commits');
assert(apply.includes('revoked_at'), 'schema revoked_at');
assert(apply.includes('edge_id'), 'schema edge_id multi-edge');
assert(apply.includes('circle_friends_active_uq'), 'unique ativo');
assert(apply.includes('circle_are_friends_as_of'), 'helper');
assert(apply.includes('create or replace function public.circle_rank_as_of'), 'rank_as_of');
assert(apply.includes('create or replace function public.circle_board'), 'board');
assert(apply.includes('create or replace function public.circle_trajectory'), 'trajectory');
assert(apply.includes('set revoked_at = pg_catalog.now()'), 'remove soft-delete');
assert(apply.includes('create or replace function public.circle_search'), 'search active-only via helper');
assert(apply.includes('circle_are_friends_as_of(uid, profile.user_id, pg_catalog.now())'), 'search usa as_of now');
assert(!/^\s*truncate\s+/im.test(applyCode), 'sem TRUNCATE');
assert(!/\bdrop\s+table\b/i.test(applyCode), 'sem DROP TABLE');

// RPCs usam helper — não EXISTS vivo sem revoked_at
for (const [name, bodyStart, bodyEnd] of [
  ['rank', 'create or replace function public.circle_rank_as_of', 'create or replace function public.circle_board'],
  ['board', 'drop function if exists public.circle_board', 'create or replace function public.circle_trajectory'],
  ['traj', 'create or replace function public.circle_trajectory', 'revoke all on function public.circle_trajectory'],
]) {
  const start = apply.indexOf(bodyStart);
  const end = apply.indexOf(bodyEnd, start + 1);
  assert(start > 0 && end > start, `${name} body bounds`);
  const body = apply.slice(start, end);
  assert(body.includes('circle_are_friends_as_of'), `${name} usa helper`);
  assert(!/select 1 from public\.circle_friends friend/i.test(body), `${name} sem EXISTS vivo clássico`);
}

assert(apply.includes('limit 200'), 'board LIMIT 200 preservado');
assert(apply.includes('my_rank - 5'), 'nearby preservado');
assert(apply.includes('second_count'), 'second_count preservado');
assert(apply.includes('day_scores'), 'trajectory single-pass');
assert(apply.includes("set_config('utime.close_limit', '2', true)"), 'close_limit');
assert(apply.includes('utime_require_premium'), 'premium gate');
assert(apply.includes("set search_path = ''"), 'search_path vazio');
assert(apply.includes('security definer'), 'SECURITY DEFINER');
assert(apply.includes('IRRECUPERÁVEIS') || apply.includes('irrecuperável') || apply.includes('Backfill honesto'), 'backfill honesty');

assert(diagnose.includes('READ-ONLY') || diagnose.includes('Sem DDL'), 'diagnose read-only');
assert(diagnose.includes('backfill_honesty'), 'diagnose backfill note');
assert(verify.includes('FRIENDS_AS_OF_VERIFY'), 'verify id');
assert(verify.includes('rank_uses_as_of'), 'verify rank');
assert(verify.includes('remove_is_soft'), 'verify soft remove');
assert(rollback.includes('drop function if exists public.circle_are_friends_as_of'), 'rollback drops helper');
assert(draft.includes('SUPERSEDED'), 'DRAFT aponta para APPLY definitivo');
assert(draft.includes('APPLY-PROD-circle-friends-as-of-FIX.sql'), 'DRAFT aponta para FIX');
assert(draft.includes('FINAL-PART-A.sql'), 'DRAFT aponta PART A');
assert(draft.includes('FINAL-PART-B.sql'), 'DRAFT aponta PART B');
assert(draft.includes('FINAL-PART-C.sql'), 'DRAFT aponta PART C');

const fix = readFileSync(resolve(fixPath), 'utf8');
assert((fix.match(/^begin;/gm) || []).length === 1, 'FIX single begin');
assert((fix.match(/^commit;/gm) || []).length === 1, 'FIX single commit');
assert(fix.includes('COPIE ESTE ARQUIVO'), 'FIX labeled for owner copy');
assert(fix.includes('FRIENDS_AS_OF FIX BLOCKED'), 'FIX precheck bloco 1');
assert(fix.includes('viewer uuid') && fix.includes('as_of timestamptz'), 'FIX helper timestamptz names');
assert(fix.includes('as_of_day date'), 'FIX helper date overload');
assert(fix.includes("pg_get_function_identity_arguments(p.oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone'"), 'FIX postcheck identity ts');
assert(fix.includes("pg_get_function_identity_arguments(p.oid) = 'viewer uuid, peer uuid, as_of_day date'"), 'FIX postcheck identity date');
assert(fix.includes('create or replace function public.circle_rank_as_of'), 'FIX rank');
assert(fix.includes('create or replace function public.circle_board'), 'FIX board');
assert(fix.includes('create or replace function public.circle_trajectory'), 'FIX traj');
assert(fix.includes('set revoked_at = pg_catalog.now()'), 'FIX soft remove');
assert(fix.includes('limit 200'), 'FIX LIMIT 200');
assert(fix.includes('day_scores'), 'FIX day_scores');
assert(fix.includes("set_config('utime.close_limit', '2', true)"), 'FIX close_limit');
assert(fix.includes('utime_require_premium'), 'FIX premium');
assert(!/create\s+table[\s\S]*circle_daily_ranks/i.test(fix), 'FIX does not create daily_ranks');
assert(fix.includes("to_regclass('public.circle_daily_ranks') is not null"), 'FIX postcheck daily_ranks absent');
assert(verify.includes("pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone'"), 'VERIFY identity ts');
assert(verify.includes("pg_get_function_identity_arguments(oid) = 'viewer uuid, peer uuid, as_of_day date'"), 'VERIFY identity date');

// FINAL PARTS (mobile-safe): size + content gates
const partA = readFileSync(resolve(partAPath), 'utf8');
const partB = readFileSync(resolve(partBPath), 'utf8');
const partC = readFileSync(resolve(partCPath), 'utf8');
const MOBILE_LIMIT = 12288;
const utf8Bytes = (s) => new TextEncoder().encode(s).length;
assert(utf8Bytes(partA) < MOBILE_LIMIT, 'PART A <12KB');
assert(utf8Bytes(partB) < MOBILE_LIMIT, 'PART B <12KB');
assert(utf8Bytes(partC) < MOBILE_LIMIT, 'PART C <12KB');
assert(utf8Bytes(fix) > 25000, 'FIX monolith still large (explains mobile truncate)');
for (const [label, sql] of [
  ['A', partA],
  ['B', partB],
  ['C', partC],
]) {
  assert((sql.match(/^begin;/gm) || []).length === 1, `PART ${label} single begin`);
  assert((sql.match(/^commit;/gm) || []).length === 1, `PART ${label} single commit`);
  assert(/select 'PR36 PART/.test(sql), `PART ${label} success select`);
}
assert(partA.includes('circle_are_friends_as_of'), 'PART A helpers');
assert(partA.includes('as_of timestamptz') || partA.includes('as_of timestamp'), 'PART A ts overload');
assert(partA.includes('as_of_day date'), 'PART A date overload');
assert(
  partA.includes("pg_get_function_identity_arguments(p.oid)='viewer uuid, peer uuid, as_of timestamp with time zone'") ||
    partA.includes("pg_get_function_identity_arguments(p.oid) = 'viewer uuid, peer uuid, as_of timestamp with time zone'"),
  'PART A identity ts postcheck',
);
assert(partA.includes('set revoked_at=pg_catalog.now()') || partA.includes('set revoked_at = pg_catalog.now()'), 'PART A soft remove');
assert(partA.includes('circle_accept_friend') && partA.includes('circle_add_friend') && partA.includes('circle_search'), 'PART A mutators');
assert(!partA.includes('create or replace function public.circle_rank_as_of'), 'PART A sem rank');
assert(partB.includes('create or replace function public.circle_rank_as_of'), 'PART B rank');
assert(partB.includes('circle_are_friends_as_of'), 'PART B wires helper');
assert(partB.includes('use_frozen'), 'PART B frozen');
assert(partB.includes('utime_require_premium'), 'PART B premium');
assert(!partB.includes('create or replace function public.circle_board'), 'PART B sem board');
assert(partC.includes('create or replace function public.circle_board'), 'PART C board');
assert(partC.includes('create or replace function public.circle_trajectory'), 'PART C traj');
assert(/limit\s+200/i.test(partC), 'PART C LIMIT 200');
assert(partC.includes('my_rank - 5'), 'PART C nearby');
assert(partC.includes('second_count'), 'PART C second_count');
assert(partC.includes('day_scores'), 'PART C day_scores');
assert(partC.includes("set_config('utime.close_limit','2',true)") || partC.includes("set_config('utime.close_limit', '2', true)"), 'PART C close_limit');
assert(partC.includes('utime_require_premium'), 'PART C premium');
assert(!/create\s+table[\s\S]*circle_daily_ranks/i.test(partA + partB + partC), 'PARTS sem daily_ranks');
assert(fix.includes('FINAL-PART-A.sql'), 'FIX header aponta PARTS');

assert(permanence.includes('from-now-on'), 'permanence from-now-on');
assert(/irrecuper/i.test(permanence), 'permanence honest backfill');

// EDITOR / UNIFIED alinhados ao helper
assert(editor.includes('circle_are_friends_as_of'), 'EDITOR usa helper');
assert(editor.includes('FRIENDS_AS_OF BLOCKED') || editor.includes('circle_are_friends_as_of ausente'), 'EDITOR exige helper');
assert(unified.includes('circle_are_friends_as_of'), 'UNIFIED usa helper');
assert(unified.includes('friends_day'), 'UNIFIED board friends_day');
assert(!/select 1 from public\.circle_friends friend/i.test(editor), 'EDITOR sem EXISTS vivo');
assert(!/select 1 from public\.circle_friends friend/i.test(unified), 'UNIFIED sem EXISTS vivo');

// Lógica temporal (unitário, espelha o helper SQL)
function areFriendsAsOf(forward, back, asOf) {
  const active = (edge) =>
    edge &&
    edge.created_at <= asOf &&
    (edge.revoked_at == null || edge.revoked_at > asOf);
  return active(forward) && active(back);
}

const t0 = Date.parse('2026-01-01T12:00:00Z');
const t1 = Date.parse('2026-02-01T12:00:00Z');
const t2 = Date.parse('2026-03-01T12:00:00Z');
const t3 = Date.parse('2026-04-01T12:00:00Z');

assert(
  areFriendsAsOf({ created_at: t0, revoked_at: null }, { created_at: t0, revoked_at: null }, t1),
  'amigos ativos no meio',
);
assert(
  !areFriendsAsOf({ created_at: t2, revoked_at: null }, { created_at: t2, revoked_at: null }, t1),
  'amigo novo NÃO entra no passado',
);
assert(
  areFriendsAsOf({ created_at: t0, revoked_at: t2 }, { created_at: t0, revoked_at: t2 }, t1),
  'ainda amigos antes do revoke',
);
assert(
  !areFriendsAsOf({ created_at: t0, revoked_at: t2 }, { created_at: t0, revoked_at: t2 }, t3),
  'após revoke some do ranking futuro',
);

// Re-friend multi-edge: intervalo antigo + novo
const edgesFwd = [
  { created_at: t0, revoked_at: t2 },
  { created_at: t3, revoked_at: null },
];
function anyEdgeActive(edges, asOf) {
  return edges.some((e) => e.created_at <= asOf && (e.revoked_at == null || e.revoked_at > asOf));
}
assert(anyEdgeActive(edgesFwd, t1), 'multi-edge: passado no 1º intervalo');
assert(!anyEdgeActive(edgesFwd, Date.parse('2026-03-15T12:00:00Z')), 'multi-edge: gap sem amizade');
assert(anyEdgeActive(edgesFwd, Date.parse('2026-05-01T12:00:00Z')), 'multi-edge: 2º intervalo ativo');

console.log('circle-friends-as-of-sql-ok');
