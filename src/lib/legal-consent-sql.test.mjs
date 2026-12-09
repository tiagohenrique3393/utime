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
