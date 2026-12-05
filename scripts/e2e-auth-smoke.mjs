#!/usr/bin/env node
/**
 * Smoke autenticado mínimo (Free) — não destrutivo.
 *
 * Requer:
 *   UTIME_E2E_FREE_EMAIL
 *   UTIME_E2E_FREE_PASSWORD
 *
 * Opcional:
 *   EXPO_PUBLIC_SUPABASE_URL
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY
 *
 * Sai com código 2 se credenciais ausentes (NÃO TESTADO / BLOQUEADO).
 * Sai com código 1 se login ou checagens falharem.
 * Sai com 0 se login + utime_my_plan + leitura básica ok.
 */

import { createClient } from '@supabase/supabase-js';

const email = process.env.UTIME_E2E_FREE_EMAIL?.trim() ?? '';
const password = process.env.UTIME_E2E_FREE_PASSWORD?.trim() ?? '';
const url = (process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || 'https://svsxqpejzqejcvlshost.supabase.co').replace(/\/$/, '');
const key =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.EXPO_PUBLIC_SUPABASE_KEY?.trim() ||
  'sb_publishable_vv5aJD1ZdOpZdk3t4M2jfA_e_7i7T2b';

function fail(code, message) {
  console.error(message);
  process.exit(code);
}

if (!email || !password) {
  fail(
    2,
    [
      'E2E autenticado BLOQUEADO: defina UTIME_E2E_FREE_EMAIL e UTIME_E2E_FREE_PASSWORD',
      '(conta Free isolada — não use vitalícias Tiago/Francine).',
      'Infraestrutura pronta: npm run e2e:auth',
    ].join('\n'),
  );
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data, error } = await supabase.auth.signInWithPassword({ email, password });
if (error || !data.session?.user?.id) {
  fail(1, `Login falhou: ${error?.message ?? 'sessão ausente'}`);
}

const userId = data.session.user.id;
console.log(`login ok user=${userId}`);

const plan = await supabase.rpc('utime_my_plan');
if (plan.error) {
  await supabase.auth.signOut();
  fail(1, `utime_my_plan falhou: ${plan.error.message}`);
}
console.log(`utime_my_plan=${JSON.stringify(plan.data)}`);

const habits = await supabase.from('user_habits').select('id').eq('user_id', userId).limit(1);
if (habits.error) {
  await supabase.auth.signOut();
  fail(1, `user_habits falhou: ${habits.error.message}`);
}
console.log(`user_habits readable rows=${habits.data?.length ?? 0}`);

const anonProbe = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const denied = await anonProbe.from('user_habits').select('id').limit(1);
if (!denied.error) {
  await supabase.auth.signOut();
  fail(1, 'RLS anomalia: anon leu user_habits');
}
console.log('anon deny ok');

await supabase.auth.signOut();
console.log('e2e-auth-smoke ok');
