import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const verifyRel = 'supabase/VERIFY-PROD-m3-security-complementar-READ-ONLY.sql';
const drafts = [
  'supabase/PREPARE-PROD-avatars-list-hardening-DRAFT.sql',
  'supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql',
  'supabase/ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql',
  'supabase/ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql',
  'supabase/VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql',
  'supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql',
  'supabase/PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql',
  'supabase/PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql',
];

describe('VERIFY M3 security complementar (READ-ONLY + DRAFTs)', () => {
  it('VERIFY complementar existe e é somente leitura', () => {
    assert.equal(existsSync(join(root, verifyRel)), true);
    const sql = readFileSync(join(root, verifyRel), 'utf8');
    assert.match(sql, /READ-ONLY|NÃO altera/i);
    assert.doesNotMatch(sql, /\binsert\s+into\b/i);
    assert.doesNotMatch(sql, /\bdelete\s+from\b/i);
    assert.doesNotMatch(sql, /\btruncate\b/i);
    assert.doesNotMatch(sql, /\bdrop\s+(table|column|function|trigger|policy)\b/i);
    assert.doesNotMatch(sql, /\bgrant\s+/i);
    assert.doesNotMatch(sql, /\brevoke\s+/i);
    for (const id of [
      'S01_definer_inventory',
      'S02_circle_close_elapsed_auth',
      'S03_avatars_list_policy',
      'S11_advisor_export_manual',
    ]) {
      assert.match(sql, new RegExp(id));
    }
  });

  it('pacote DRAFT/ROLLBACK/VERIFY-POST existe e marca prepare-only', () => {
    for (const rel of drafts) {
      assert.equal(existsSync(join(root, rel)), true, rel);
      const sql = readFileSync(join(root, rel), 'utf8');
      if (rel.includes('PREPARE') || rel.includes('ROLLBACK-PREPARE')) {
        assert.match(sql, /NÃO EXECUTAR|autorização/i);
      }
      if (rel.includes('VERIFY-POST-APPLY')) {
        assert.match(sql, /READ-ONLY|NÃO altera/i);
        assert.doesNotMatch(sql, /\binsert\s+into\b/i);
        assert.doesNotMatch(sql, /\bgrant\s+/i);
        assert.doesNotMatch(sql, /\brevoke\s+/i);
      }
    }
  });

  it('DRAFT close_elapsed revoga execute do cliente', () => {
    const sql = readFileSync(join(root, 'supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql'), 'utf8');
    assert.match(sql, /revoke all on function public\.circle_close_elapsed\(\) from public, anon, authenticated/i);
    assert.match(sql, /challenge_is_premium/);
    assert.doesNotMatch(sql, /grant execute on function public\.circle_close_elapsed\(\) to authenticated/i);
  });
});
