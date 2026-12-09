import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const rel = 'supabase/AUDIT-PROD-users-profiles-consent-lifetime-READ-ONLY.sql';

describe('AUDIT inventário users×profiles×consent×lifetime (READ-ONLY)', () => {
  it('arquivo existe', () => {
    assert.equal(existsSync(join(root, rel)), true);
  });

  it('é somente leitura (sem DDL/DML de escrita)', () => {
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

  it('cobre R01–R10 numa única query', () => {
    const sql = readFileSync(join(root, rel), 'utf8');
    for (const id of [
      'R01_counts',
      'R02_orphan_auth_users',
      'R03_profiles_overview',
      'R04_auth_metadata_consent',
      'R05_profiles_mirror_consent',
      'R06_meta_without_mirror',
      'R07_plan_distribution',
      'R08_lifetime_tiago_francine',
      'R09_protect_profile_plan',
      'R10_structure_legal_rc',
    ]) {
      assert.match(sql, new RegExp(id));
    }
    assert.match(sql, /union all/i);
    assert.match(sql, /row_id/);
    assert.match(sql, /verdict/);
  });
});
