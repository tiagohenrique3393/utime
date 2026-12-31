/// <reference types="node" />
/**
 * Apoio dos testes de execução real num Postgres LOCAL descartável. Nunca aponta para produção.
 */
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { after, before } from 'node:test';
import { promisify } from 'node:util';

export const run = promisify(execFile);
export const host = process.env.PGHOST ?? '';
if (!(host.startsWith('/') || host === 'localhost' || host === '127.0.0.1')) {
  throw new Error('PGHOST precisa ser local.');
}
export const base = process.env.XP_BASE_DB ?? 'utime_base';
export const db = `xp_test_${process.pid}`;
export const root = resolve(__dirname, '../..');
export const flags = ['-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1'];

export function psql(args: string[], database = db) {
  return execFileSync('psql', [...flags, '-d', database, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
export const q = (sql: string) => psql(['-c', sql]);
export const json = <T = any>(sql: string): T => JSON.parse(q(sql) || 'null');

export function claims(uid: string | null, role = 'authenticated') {
  const value = uid ? JSON.stringify({ sub: uid, role, iat: Math.floor(Date.now() / 1000) }) : JSON.stringify({ role });
  return `begin; set local role ${role}; set local "request.jwt.claims" to '${value}';`;
}
export const as = (uid: string | null, sql: string, role = 'authenticated') => q(`${claims(uid, role)} ${sql}; commit;`);
export const asAsync = async (uid: string, sql: string) =>
  (await run('psql', [...flags, '-d', db, '-c', `${claims(uid)} ${sql}; commit;`])).stdout.trim();
export const state = (uid: string) => JSON.parse(as(uid, 'select public.evolution_state()'));

export function denied(action: () => unknown, pattern: RegExp) {
  assert.throws(action, (error: any) => {
    assert.match(String(error.stderr ?? error), pattern);
    return true;
  });
}

export const today = () => q("select public.challenge_sao_paulo_date(now())");
export const shift = (day: string, amount: number) => q(`select date '${day}' + ${amount}`);
export const midnight = (day: string, extra = '5 minutes') => `(timestamp '${day} 00:00' at time zone 'America/Sao_Paulo' + interval '${extra}')`;

export function user(plan: 'free' | 'premium' = 'premium', createdDaysAgo = 900) {
  const id = randomUUID();
  q(`insert into auth.users (id, email, created_at) values ('${id}', '${id}@example.test', now() - interval '${createdDaysAgo} days');
     insert into public.profiles (user_id, first_name, plan) values ('${id}', 'Teste', '${plan}')
     on conflict (user_id) do update set plan = excluded.plan;`);
  return id;
}

/** Rotina personalizada: n hábitos por pilar. */
export function routine(uid: string, corpo: number, mente: number, espirito: number) {
  q(`insert into public.habit_routines (user_id, personalized) values ('${uid}', true) on conflict (user_id) do update set personalized = true;
     insert into public.user_habits (user_id, custom_label, period, pillar, sort_order, relevance)
     select '${uid}', 'h' || kind || n, 'manha', kind, n, 'alta'
     from (values ('corpo', ${corpo}), ('mente', ${mente}), ('espirito', ${espirito})) as t(kind, amount), generate_series(1, amount) n;`);
}

/** Grava o plano do dia e conclui os primeiros hábitos de cada pilar. */
export function day(uid: string, on: string, corpo: number, mente: number, espirito: number) {
  q(`set session_replication_role = replica;
     insert into public.habit_day_logs (user_id, user_habit_id, occurred_on, completed)
     select '${uid}', id, date '${on}', n <= case pillar when 'corpo' then ${corpo} when 'mente' then ${mente} else ${espirito} end
     from (select id, pillar, row_number() over (partition by pillar order by sort_order) n
           from public.user_habits where user_id = '${uid}') h
     on conflict (user_id, user_habit_id, occurred_on) do update set completed = excluded.completed;`);
}

export function reconcile(uid: string, now = 'now()') {
  return q(`select public.experience_reconcile_user('${uid}', ${now})`);
}
export const account = (uid: string) => json(`select row_to_json(x) from public.user_experience x where user_id = '${uid}'`);
export const events = (uid: string) =>
  json<any[]>(`select coalesce(json_agg(row_to_json(e) order by id), '[]') from public.experience_events e where user_id = '${uid}'`);
export const total = (uid: string, category: string) =>
  events(uid).filter((item) => item.category === category).reduce((sum, item) => sum + item.xp, 0);

export function activate(on: string) {
  q(`update public.experience_settings set activated_on = date '${on}', paused = false`);
}

/** Ponto de partida para cenários de saldo: crédito sintético só em banco de teste. */
export function seedBalance(uid: string, xp: number) {
  reconcile(uid);
  let missing = xp - account(uid).balance;
  while (missing > 0) {
    const part = Math.min(missing, 5000);
    q(`select public.experience_grant('${uid}', 'consistency_bonus', 'seed:${randomUUID()}', ${part}, public.challenge_sao_paulo_date(now()) - 1, null, null, now(), now(), gen_random_uuid(), '{"days": 365}')`);
    missing -= part;
  }
  q(`update public.experience_presentations set seen_at = now() where user_id = '${uid}'`);
}

export type Frequency = Record<string, unknown>;
export const daily = { kind: 'daily' };
export function contract(uid: string, days: number, startsOn: string, frequencies: Frequency[] = [daily, daily, daily]) {
  const id = randomUUID();
  const commitments = JSON.stringify(
    ['corpo', 'mente', 'espirito'].map((pillar, index) => ({ pillar, text: `Compromisso ${pillar}`, frequency: frequencies[index] })),
  );
  q(`insert into public.challenge_contracts (id, user_id, client_key, status, duration_days, starts_on, ends_on, clause_version, signature_mode, signature_text, accepted)
     values ('${id}', '${uid}', gen_random_uuid(), 'active', ${days}, '${startsOn}', date '${startsOn}' + ${days - 1}, 'desafios-1', 'typed', 'Pessoa Fictícia', true);
     insert into public.challenge_commitments (contract_id, user_id, pillar, body, frequency_kind)
     select '${id}', '${uid}', c->>'pillar', c->>'text', 'daily' from jsonb_array_elements('${commitments}') c;
     insert into public.challenge_obligations (contract_id, user_id, pillar, due_on, window_start, window_end, required_count)
     select '${id}', '${uid}', o->>'pillar', (o->>'dueOn')::date, (o->>'windowStart')::date, (o->>'windowEnd')::date, (o->>'requiredCount')::int
     from jsonb_array_elements(public.challenge_build_obligations('${startsOn}', ${days}, '${commitments}')) o;`);
  return id;
}
/** Cumpre as obrigações cujas janelas terminam até a data. */
export function fulfil(id: string, through: string) {
  q(`insert into public.challenge_checkins (contract_id, user_id, pillar, date_key)
     select distinct o.contract_id, o.user_id, o.pillar, o.window_start + n
     from public.challenge_obligations o, generate_series(0, 6) n
     where o.contract_id = '${id}' and o.window_end <= '${through}' and n < o.required_count
     on conflict do nothing`);
}
export const settle = (now: string) => q(`select public.settle_challenge_contracts(${now})`);
export const seals = (uid: string) =>
  json<any[]>(`select coalesce(json_agg(row_to_json(s) order by id), '[]') from public.user_contract_seals s where user_id = '${uid}'`);

/** Cada arquivo de teste usa o próprio banco, copiado da base já carregada. */
export function useDatabase(apply = true) {
  before(() => {
    psql(['-c', `create database ${db} template ${base}`], 'postgres');
    if (apply) {
      psql(['-f', resolve(root, 'supabase/APPLY-PROD-evolucao-xp.sql')]);
      psql(['-f', resolve(root, 'supabase/APPLY-PROD-niveis-plano.sql')]);
    }
  });
  after(() => {
    psql(['-c', `drop database if exists ${db} with (force)`], 'postgres');
  });
}
