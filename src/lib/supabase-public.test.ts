import { isTestDatabase, resolveSupabaseKey, resolveSupabaseUrl } from '../../utils/supabase';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: valores diferentes`);
  }
}

function token(role: string) {
  const payload = btoa(JSON.stringify({ role })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `eyJhbGciOiJub25lIn0.${payload}.x`;
}

const fallback = resolveSupabaseKey([undefined, 'https://example.supabase.co', '']);
assertEqual(fallback.startsWith('sb_publishable_'), true, 'reserva publishable');
assertEqual(fallback.startsWith('sb_secret_'), false, 'reserva não é secreta');
assertEqual(resolveSupabaseKey([token('anon')]).includes('service_role'), false, 'jwt anon');

let secretRejected = false;
try {
  resolveSupabaseKey(['sb_secret_example']);
} catch (error) {
  secretRejected = error instanceof Error && error.message.includes('chave secreta');
}
assertEqual(secretRejected, true, 'rejeita sb_secret');

let serviceRejected = false;
try {
  resolveSupabaseKey([token('service_role')]);
} catch (error) {
  serviceRejected = error instanceof Error && error.message.includes('chave secreta');
}
assertEqual(serviceRejected, true, 'rejeita service_role');

const project = resolveSupabaseUrl(undefined);
assertEqual(project.startsWith('https://'), true, 'url do projeto');
assertEqual(resolveSupabaseUrl('sb_publishable_not_a_url'), project, 'chave não vira url');
assertEqual(resolveSupabaseUrl('https://crqxzqilnhghhctwnvta.supabase.co'), project, 'host antigo ignorado');
assertEqual(resolveSupabaseUrl('https://example.supabase.co/'), 'https://example.supabase.co', 'url explícita');

assertEqual(isTestDatabase(project, undefined), false, 'produção não mostra a etiqueta de teste');
assertEqual(isTestDatabase(project, ''), false, 'marca vazia não muda a produção');
assertEqual(isTestDatabase('https://abcdefghijklmnopqrst.supabase.co', undefined), true, 'outro projeto sempre mostra a etiqueta');
assertEqual(isTestDatabase('https://abcdefghijklmnopqrst.supabase.co', 'teste'), true, 'versão de teste');
assertEqual(isTestDatabase('http://127.0.0.1:3100', undefined), false, 'desenvolvimento local sem etiqueta');
let productionRejected = false;
try {
  isTestDatabase(resolveSupabaseUrl(undefined), 'teste');
} catch (error) {
  productionRejected = error instanceof Error && error.message.includes('banco de produção');
}
assertEqual(productionRejected, true, 'versão de teste sem endereço não cai na produção');

console.log('supabase-public-ok');
