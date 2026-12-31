import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const sql = readFileSync(resolve('supabase/APPLY-PROD-niveis-plano.sql'), 'utf8');
const before = readFileSync(resolve('supabase/VERIFY-BEFORE-PROD-niveis-plano-READ-ONLY.sql'), 'utf8');
const after = readFileSync(resolve('supabase/VERIFY-AFTER-PROD-niveis-plano-READ-ONLY.sql'), 'utf8');

test('a migração de níveis não apaga XP nem abre o plano ao cliente', () => {
  assert.match(sql, /NÃO execute em produção sem autorização específica/);
  assert.match(sql, /least\(earned, 2\)/);
  assert.match(sql, /challenge_is_premium/);
  assert.match(sql, /experience_sync_plan_level/);
  assert.match(sql, /shown_level := public\.experience_plan_level/);
  assert.match(sql, /premium or history\.level <= 2/);
  assert.doesNotMatch(sql, /delete from public\.(experience_events|user_experience|user_level_history)/i);
  assert.doesNotMatch(sql, /drop table/i);
  assert.doesNotMatch(sql, /truncate/i);
  assert.doesNotMatch(sql, /update public\.experience_events/i);
  assert.match(sql, /on conflict \(user_id, idempotency_key\) do nothing/);
  assert.match(sql, /revoke all on function public\.experience_plan_level/);
  assert.doesNotMatch(sql, /grant execute on function public\.experience_grant/i);
});

test('as conferências de níveis são somente leitura', () => {
  for (const file of [before, after]) {
    assert.match(file, /begin transaction read only/);
    assert.match(file, /rollback;/);
    assert.match(file, /PODE SEGUIR/);
    assert.match(file, /PARE/);
    assert.doesNotMatch(file, /^\s*(insert|update|delete|drop|alter|truncate|grant|revoke)\b/im);
  }
});
