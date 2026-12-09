import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const rel = 'supabase/VERIFY-PROD-desafios-duracao-28-UNIFIED-READ-ONLY.sql';

describe('VERIFY desafios 28 unificado (READ-ONLY)', () => {
  it('arquivo existe', () => {
    assert.equal(existsSync(join(root, rel)), true);
  });

  it('é somente leitura', () => {
    const sql = readFileSync(join(root, rel), 'utf8');
    assert.match(sql, /READ-ONLY|NÃO altera/i);
    assert.doesNotMatch(sql, /\binsert\s+into\b/i);
    assert.doesNotMatch(sql, /\bupdate\s+/i);
    assert.doesNotMatch(sql, /\bdelete\s+from\b/i);
    assert.doesNotMatch(sql, /\btruncate\b/i);
    assert.doesNotMatch(sql, /\bdrop\s+(table|column|function|trigger|policy)\b/i);
    assert.doesNotMatch(sql, /\balter\s+table\b/i);
    assert.doesNotMatch(sql, /\bcreate\s+(table|or\s+replace|function|trigger|policy)\b/i);
    assert.doesNotMatch(sql, /\bgrant\s+/i);
    assert.doesNotMatch(sql, /\brevoke\s+/i);
  });

  it('cobre D01–D06 e legado 30', () => {
    const sql = readFileSync(join(root, rel), 'utf8');
    for (const id of [
      'D01_contracts_constraint',
      'D02_drafts_constraint',
      'D03_build_obligations_fn',
      'D04_contract_counts',
      'D05_draft_counts',
      'D06_migration_marker',
    ]) {
      assert.match(sql, new RegExp(id));
    }
    assert.match(sql, /legado 30/i);
    assert.match(sql, /7, 14, 21, 28/);
  });
});
