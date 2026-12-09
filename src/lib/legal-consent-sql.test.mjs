import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const consent = readFileSync(new URL('../../supabase/legal-consent.sql', import.meta.url), 'utf8');
const webhook = readFileSync(new URL('../../supabase/revenuecat-webhook-prep.sql', import.meta.url), 'utf8');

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
