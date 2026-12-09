import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const consent = readFileSync(join(root, 'supabase/legal-consent.sql'), 'utf8');
const webhook = readFileSync(join(root, 'supabase/revenuecat-webhook-prep.sql'), 'utf8');

const legalArtifacts = [
  'supabase/DIAGNOSE-PROD-legal-consent-READ-ONLY.sql',
  'supabase/legal-consent.sql',
  'supabase/VERIFY-PROD-legal-consent-READ-ONLY.sql',
  'supabase/ROLLBACK-PROD-legal-consent.sql',
];

const rcArtifacts = [
  'supabase/DIAGNOSE-PROD-revenuecat-webhook-prep-READ-ONLY.sql',
  'supabase/revenuecat-webhook-prep.sql',
  'supabase/VERIFY-PROD-revenuecat-webhook-prep-READ-ONLY.sql',
  'supabase/ROLLBACK-PROD-revenuecat-webhook-prep.sql',
];

describe('artefatos SQL legal-consent (4)', () => {
  for (const rel of legalArtifacts) {
    it(`existe ${rel}`, () => {
      assert.equal(existsSync(join(root, rel)), true);
    });
  }

  it('diagnose/verify são read-only (sem DDL destrutivo)', () => {
    const diagnose = readFileSync(join(root, legalArtifacts[0]), 'utf8');
    const verify = readFileSync(join(root, legalArtifacts[2]), 'utf8');
    for (const sql of [diagnose, verify]) {
      assert.doesNotMatch(sql, /\bdrop\s+table\b/i);
      assert.doesNotMatch(sql, /\btruncate\b/i);
      assert.doesNotMatch(sql, /\balter\s+table\b/i);
      assert.match(sql, /READ-ONLY|não altera|NÃO altera/i);
    }
  });

  it('rollback só remove colunas de consent', () => {
    const rollback = readFileSync(join(root, legalArtifacts[3]), 'utf8');
    assert.match(rollback, /drop column if exists terms_version/i);
    assert.match(rollback, /drop column if exists privacy_version/i);
    assert.doesNotMatch(rollback, /drop\s+table\s+public\.profiles/i);
    assert.doesNotMatch(rollback, /truncate/i);
  });
});

describe('artefatos SQL revenuecat-webhook-prep (4)', () => {
  for (const rel of rcArtifacts) {
    it(`existe ${rel}`, () => {
      assert.equal(existsSync(join(root, rel)), true);
    });
  }

  it('diagnose/verify são read-only', () => {
    const diagnose = readFileSync(join(root, rcArtifacts[0]), 'utf8');
    const verify = readFileSync(join(root, rcArtifacts[2]), 'utf8');
    for (const sql of [diagnose, verify]) {
      assert.doesNotMatch(sql, /\bdrop\s+table\b/i);
      assert.doesNotMatch(sql, /\bcreate\s+table\b/i);
      assert.match(sql, /READ-ONLY|NÃO altera|não altera/i);
    }
  });

  it('rollback só remove a tabela de eventos', () => {
    const rollback = readFileSync(join(root, rcArtifacts[3]), 'utf8');
    assert.match(rollback, /drop table if exists public\.revenuecat_webhook_events/i);
    assert.doesNotMatch(rollback, /drop\s+table\s+.*profiles/i);
    assert.doesNotMatch(rollback, /drop\s+function\s+.*utime_lifetime/i);
    assert.doesNotMatch(rollback, /update\s+public\.profiles/i);
  });
});

describe('legal-consent.sql', () => {
  it('é aditivo e não destrutivo', () => {
    assert.match(consent, /add column if not exists/i);
    assert.doesNotMatch(consent, /drop\s+table/i);
    assert.doesNotMatch(consent, /truncate/i);
    assert.doesNotMatch(consent, /disable\s+row\s+level\s+security/i);
  });
});

describe('revenuecat-webhook-prep.sql', () => {
  it('prepara idempotência sem abrir escrita anônima', () => {
    assert.match(webhook, /revenuecat_webhook_events/);
    assert.match(webhook, /enable row level security/i);
    assert.match(webhook, /revoke all/i);
    assert.doesNotMatch(webhook, /grant\s+insert.*authenticated/i);
    assert.doesNotMatch(webhook, /drop\s+table/i);
  });
});

const restoreArtifacts = [
  'supabase/RESTORE-PROD-legal-consent.sql',
  'supabase/RESTORE-PROD-revenuecat-webhook-prep.sql',
  'supabase/VERIFY-PROD-legal-rc-RESTORE-UNIFIED-READ-ONLY.sql',
];

describe('RESTORE pós-rollback PR #54', () => {
  for (const rel of restoreArtifacts) {
    it(`existe ${rel}`, () => {
      assert.equal(existsSync(join(root, rel)), true);
    });
  }

  it('Bloco A restaura 4 colunas legais idempotentes', () => {
    const sql = readFileSync(join(root, restoreArtifacts[0]), 'utf8');
    assert.match(sql, /add column if not exists terms_version/i);
    assert.match(sql, /add column if not exists privacy_version/i);
    assert.match(sql, /add column if not exists terms_accepted_at/i);
    assert.match(sql, /add column if not exists privacy_acknowledged_at/i);
    assert.doesNotMatch(sql, /drop\s+table/i);
    assert.doesNotMatch(sql, /truncate/i);
    assert.doesNotMatch(sql, /update\s+public\.profiles/i);
  });

  it('Bloco B restaura tabela RC + RLS + revoke sem webhook', () => {
    const sql = readFileSync(join(root, restoreArtifacts[1]), 'utf8');
    assert.match(sql, /create table if not exists public\.revenuecat_webhook_events/i);
    assert.match(sql, /enable row level security/i);
    assert.match(sql, /revoke all/i);
    assert.doesNotMatch(sql, /grant\s+insert.*authenticated/i);
    assert.doesNotMatch(sql, /drop\s+table\s+.*profiles/i);
    assert.doesNotMatch(sql, /update\s+public\.profiles/i);
  });

  it('VERIFY unificado é RO e retorna check_id/detail/verdict numa query', () => {
    const sql = readFileSync(join(root, restoreArtifacts[2]), 'utf8');
    assert.match(sql, /READ-ONLY|NÃO altera/i);
    assert.match(sql, /check_id/);
    assert.match(sql, /detail/);
    assert.match(sql, /verdict/);
    assert.match(sql, /union all/i);
    assert.doesNotMatch(sql, /\bdrop\s+table\b/i);
    assert.doesNotMatch(sql, /\btruncate\b/i);
    assert.doesNotMatch(sql, /\balter\s+table\b/i);
    assert.doesNotMatch(sql, /\bcreate\s+table\b/i);
    assert.match(sql, /A01_legal_columns_count/);
    assert.match(sql, /B01_rc_table_exists/);
    assert.match(sql, /S03_lifetime_tiago_francine/);
  });
});
