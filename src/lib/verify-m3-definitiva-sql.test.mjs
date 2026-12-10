import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const drafts = [
  'supabase/PREPARE-PROD-avatars-list-hardening-DRAFT.sql',
  'supabase/PREPARE-PROD-circle-close-elapsed-auth-DRAFT.sql',
  'supabase/PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql',
  'supabase/PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql',
  'supabase/ROLLBACK-PREPARE-avatars-list-hardening-DRAFT.sql',
  'supabase/ROLLBACK-PREPARE-circle-close-elapsed-auth-DRAFT.sql',
  'supabase/ROLLBACK-PREPARE-circle-friends-as-of-revoke-DRAFT.sql',
  'supabase/ROLLBACK-PREPARE-settle-challenge-contracts-revoke-DRAFT.sql',
  'supabase/VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql',
  'supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql',
  'supabase/VERIFY-POST-APPLY-circle-friends-as-of-revoke-READ-ONLY.sql',
  'supabase/VERIFY-POST-APPLY-settle-challenge-contracts-revoke-READ-ONLY.sql',
  'supabase/VERIFY-BEFORE-circle-close-elapsed-auth-READ-ONLY.sql',
  'supabase/VERIFY-BEFORE-circle-friends-as-of-revoke-READ-ONLY.sql',
  'supabase/VERIFY-BEFORE-settle-challenge-contracts-revoke-READ-ONLY.sql',
  'supabase/VERIFY-PROD-rls-nine-deny-all-READ-ONLY.sql',
  'supabase/VERIFY-PROD-m3-definitiva-prioridades-READ-ONLY.sql',
];

describe('M3 definitiva segurança (DRAFT C/D + VERIFY)', () => {
  it('pacote A–D + VERIFY prioridades existe e marca prepare-only / RO', () => {
    for (const rel of drafts) {
      assert.equal(existsSync(join(root, rel)), true, rel);
      const sql = readFileSync(join(root, rel), 'utf8');
      if (rel.includes('PREPARE') || rel.includes('ROLLBACK-PREPARE')) {
        assert.match(sql, /NÃO EXECUTAR|autorização/i);
      }
      if (rel.includes('VERIFY')) {
        assert.match(sql, /READ-ONLY|NÃO altera/i);
        assert.doesNotMatch(sql, /\binsert\s+into\b/i);
        assert.doesNotMatch(sql, /^\s*grant\s+/im);
        assert.doesNotMatch(sql, /^\s*revoke\s+/im);
      }
    }
  });

  it('DRAFT C revoga friends_as_of nos dois overloads', () => {
    const sql = readFileSync(
      join(root, 'supabase/PREPARE-PROD-circle-friends-as-of-revoke-DRAFT.sql'),
      'utf8',
    );
    assert.match(
      sql,
      /revoke all on function public\.circle_are_friends_as_of\(uuid, uuid, timestamptz\)/i,
    );
    assert.match(
      sql,
      /revoke all on function public\.circle_are_friends_as_of\(uuid, uuid, date\)/i,
    );
    assert.doesNotMatch(sql, /grant execute on function public\.circle_are_friends_as_of/i);
  });

  it('DRAFT D revoga settle_challenge_contracts do cliente', () => {
    const sql = readFileSync(
      join(root, 'supabase/PREPARE-PROD-settle-challenge-contracts-revoke-DRAFT.sql'),
      'utf8',
    );
    assert.match(
      sql,
      /revoke all on function public\.settle_challenge_contracts\(timestamptz\)/i,
    );
    assert.doesNotMatch(
      sql,
      /grant execute on function public\.settle_challenge_contracts/i,
    );
  });

  it('VERIFY complementar inclui S12 settle', () => {
    const sql = readFileSync(
      join(root, 'supabase/VERIFY-PROD-m3-security-complementar-READ-ONLY.sql'),
      'utf8',
    );
    assert.match(sql, /S12_settle_challenge_contracts_grant/);
  });

  it('relatório M3 definitiva presente', () => {
    assert.equal(
      existsSync(join(root, 'artifacts/auditoria-m3-definitiva-seguranca.md')),
      true,
    );
  });

  it('SYNC tip B/C/D revoga EXECUTE cliente e tip canônico não re-GRANT', () => {
    const sync = readFileSync(
      join(root, 'supabase/APPLY-PROD-m3-bcd-hardening-SYNC.sql'),
      'utf8',
    );
    assert.match(sync, /revoke all on function public\.circle_close_elapsed\(\)/i);
    assert.match(
      sync,
      /revoke all on function public\.circle_are_friends_as_of\(uuid, uuid, timestamptz\)/i,
    );
    assert.match(
      sync,
      /revoke all on function public\.settle_challenge_contracts\(timestamptz\)/i,
    );
    assert.doesNotMatch(sync, /^\s*grant\s+execute\b/im);
    const tip = [
      'supabase/circle.sql',
      'supabase/desafios.sql',
      'supabase/APPLY-PROD-circle-friends-as-of-CONSOLIDATED.sql',
    ];
    for (const rel of tip) {
      const sql = readFileSync(join(root, rel), 'utf8');
      assert.doesNotMatch(
        sql,
        /grant execute on function public\.circle_close_elapsed\(\) to authenticated/i,
        rel,
      );
      assert.doesNotMatch(
        sql,
        /grant execute on function public\.settle_challenge_contracts\(timestamptz\) to authenticated/i,
        rel,
      );
      assert.doesNotMatch(
        sql,
        /grant execute on function public\.circle_are_friends_as_of/i,
        rel,
      );
    }
  });

  it('DRAFT A sincroniza estado Dashboard (authenticated+folder, sem anon amplo)', () => {
    const sql = readFileSync(
      join(root, 'supabase/PREPARE-PROD-avatars-list-hardening-DRAFT.sql'),
      'utf8',
    );
    assert.match(sql, /to authenticated/);
    assert.match(sql, /foldername/);
    assert.match(sql, /auth\.uid/);
    assert.doesNotMatch(
      sql,
      /create policy avatars_public_read[\s\S]*to anon,\s*authenticated[\s\S]*using\s*\(\s*bucket_id\s*=\s*'avatars'\s*\)/i,
    );
  });

  it('VERIFY-POST A / S03 / P_S03 exigem QUAL (não só nome)', () => {
    for (const rel of [
      'supabase/VERIFY-POST-APPLY-avatars-list-hardening-READ-ONLY.sql',
      'supabase/VERIFY-PROD-m3-security-complementar-READ-ONLY.sql',
      'supabase/VERIFY-PROD-m3-definitiva-prioridades-READ-ONLY.sql',
    ]) {
      const sql = readFileSync(join(root, rel), 'utf8');
      assert.match(sql, /broad_select/, rel);
      assert.match(sql, /foldername/, rel);
    }
  });

  it('relatório M3 final pré-RC presente', () => {
    assert.equal(
      existsSync(join(root, 'artifacts/auditoria-m3-final-pre-rc.md')),
      true,
    );
  });

  it('VERIFY-BEFORE B/C/D existem e são RO (sem mutação)', () => {
    for (const rel of [
      'supabase/VERIFY-BEFORE-circle-close-elapsed-auth-READ-ONLY.sql',
      'supabase/VERIFY-BEFORE-circle-friends-as-of-revoke-READ-ONLY.sql',
      'supabase/VERIFY-BEFORE-settle-challenge-contracts-revoke-READ-ONLY.sql',
    ]) {
      const sql = readFileSync(join(root, rel), 'utf8');
      assert.match(sql, /VERIFY BEFORE|pré-APPLY|ANTES de autorizar/i, rel);
      assert.doesNotMatch(sql, /^\s*grant\s+/im, rel);
      assert.doesNotMatch(sql, /^\s*revoke\s+/im, rel);
      assert.doesNotMatch(sql, /^\s*create or replace function/im, rel);
    }
  });

  it('VERIFY-POST B valida deps board/rank/trajectory', () => {
    const sql = readFileSync(
      join(root, 'supabase/VERIFY-POST-APPLY-circle-close-elapsed-auth-READ-ONLY.sql'),
      'utf8',
    );
    assert.match(sql, /C04_board_still_gates_close/);
    assert.match(sql, /C05_rank_still_gates_close/);
    assert.match(sql, /C06_trajectory_still_gates_close/);
  });

  it('VERIFY RLS nine nomeia as 9 tabelas', () => {
    const sql = readFileSync(
      join(root, 'supabase/VERIFY-PROD-rls-nine-deny-all-READ-ONLY.sql'),
      'utf8',
    );
    for (const name of [
      'account_exit_survey',
      'circle_closures',
      'circle_events',
      'circle_memberships',
      'circle_personal_habits',
      'circle_results',
      'circle_setup',
      'revenuecat_webhook_events',
      'utime_schema_migrations',
    ]) {
      assert.match(sql, new RegExp(name));
    }
  });
});
