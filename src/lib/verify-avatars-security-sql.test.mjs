import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const rel = 'supabase/VERIFY-PROD-avatars-security-READ-ONLY.sql';

describe('VERIFY avatars security (READ-ONLY)', () => {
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

  it('cobre V01–V08', () => {
    const sql = readFileSync(join(root, rel), 'utf8');
    for (const id of [
      'V01_avatar_path_column',
      'V02_avatar_path_constraint',
      'V03_avatars_bucket',
      'V04_storage_policies',
      'V05_circle_avatars_rpc',
      'V06_protect_avatar_path',
      'V07_protect_profile_plan',
      'V08_advisor_manual',
    ]) {
      assert.match(sql, new RegExp(id));
    }
  });

  it('V04 exige QUAL endurecido (não PASS só pelo nome)', () => {
    const sql = readFileSync(join(root, rel), 'utf8');
    assert.match(sql, /broad_select/);
    assert.match(sql, /foldername/);
    assert.match(sql, /auth\\.uid/);
    assert.match(sql, /NÃO PASS só porque o NOME/);
  });
});
