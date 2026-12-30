import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const apply = readFileSync(resolve('supabase/APPLY-PROD-evolucao-xp.sql'), 'utf8');
const source = readFileSync(resolve('src/lib/xp-rules.ts'), 'utf8');

function sqlRules() {
  const block = apply.split('-- XP_RULES_BEGIN')[1].split('-- XP_RULES_END')[0];
  return JSON.parse(block.trim().replace(/^'/, '').replace(/'$/, ''));
}

function appRules() {
  const literal = source.split('export const XP_RULES = ')[1].split(' as const;')[0];
  return Function(`"use strict"; return (${literal});`)();
}

test('regras do banco e do aplicativo são idênticas', () => {
  assert.deepEqual(sqlRules(), appRules());
});

test('migração só acrescenta e não abre acesso ao cliente', () => {
  assert.doesNotMatch(apply, /drop table|truncate|drop column/i);
  // O registro técnico das execuções é a única limpeza: não tem dados de pessoas.
  assert.deepEqual(new Set(apply.match(/delete from \S+/gi)), new Set(['delete from public.experience_runs']));
  assert.doesNotMatch(apply, /alter table public\.(profiles|habit_|user_habits|challenge_|circle_)/i);
  assert.doesNotMatch(apply, /grant (select|insert|update|delete|all)/i);
  assert.doesNotMatch(apply, /cron\.schedule/i);
  assert.match(apply, /to authenticated', proc\.signature/);
  assert.equal((apply.match(/security definer\nset search_path = ''/g) ?? []).length, (apply.match(/^security definer$/gm) ?? []).length);
});

test('a versão da regra não entra na chave de idempotência', () => {
  const keys = apply.match(/'(habits|balance|consistency|contract|ranking:semana):'[^\n]*/g) ?? [];
  assert.ok(keys.length >= 5);
  for (const key of keys) {
    assert.doesNotMatch(key, /version/);
  }
});
