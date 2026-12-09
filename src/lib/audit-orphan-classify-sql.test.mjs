import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const rel = 'supabase/AUDIT-PROD-orphan-auth-classify-READ-ONLY.sql';

describe('AUDIT orphan Auth classify (READ-ONLY)', () => {
  it('arquivo existe', () => {
    assert.equal(existsSync(join(root, rel)), true);
  });

  it('é somente leitura e não cria/exclui profiles/auth', () => {
    const sql = readFileSync(join(root, rel), 'utf8');
    assert.match(sql, /READ-ONLY|NÃO altera/i);
    assert.doesNotMatch(sql, /\binsert\s+into\b/i);
    assert.doesNotMatch(sql, /\bupdate\s+/i);
    assert.doesNotMatch(sql, /\bdelete\s+from\b/i);
    assert.doesNotMatch(sql, /\btruncate\b/i);
    assert.doesNotMatch(sql, /\bdrop\s+/i);
    assert.doesNotMatch(sql, /\balter\s+(table|user)/i);
    assert.doesNotMatch(sql, /\bcreate\s+(table|or\s+replace|function|trigger|policy)\b/i);
    assert.doesNotMatch(sql, /\bgrant\s+/i);
    assert.doesNotMatch(sql, /\brevoke\s+/i);
  });

  it('classifica incompleto / teste / inconsistencia', () => {
    const sql = readFileSync(join(root, rel), 'utf8');
    assert.match(sql, /incompleto/);
    assert.match(sql, /teste_provavel/);
    assert.match(sql, /inconsistencia/);
    assert.match(sql, /O00_summary/);
  });
});
