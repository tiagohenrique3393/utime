#!/usr/bin/env node
// Monta a versão web de TESTE em ./dist, ligada só ao projeto Supabase de teste.
// Os dois valores são públicos por natureza: endereço do projeto e chave publishable.
// Vêm do ambiente ou de scripts/evolucao-xp/staging-publico.json, que só existe na branch de teste.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { conferirApi, PRODUCAO, Recusado } from './staging-acesso.mjs';

const pasta = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(pasta, '../..');
const saida = resolve(process.argv.find((item) => item.startsWith('--saida='))?.slice(8) ?? join(raiz, 'dist'));
const local = process.argv.includes('--local');

try {
  const branch = process.env.WORKERS_CI_BRANCH || spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: raiz, encoding: 'utf8' }).stdout?.trim();
  if (branch === 'main') throw new Recusado('A versão de teste nunca é montada a partir da branch main.');
  const arquivo = join(pasta, 'staging-publico.json');
  const guardado = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : {};
  const { api, chave, ref } = conferirApi(process.env.STAGING_SUPABASE_URL || guardado.url || '', process.env.STAGING_SUPABASE_ANON_KEY || guardado.chave || '', { local });

  // O cache do Metro guarda os valores EXPO_PUBLIC já embutidos. Numa pasta própria, o endereço de
  // teste nunca é reaproveitado por uma montagem oficial feita depois na mesma máquina.
  const cache = mkdtempSync(join(tmpdir(), 'utime-web-teste-'));
  // Sem CAPTCHA: a chave real do Turnstile não vale para o endereço de teste.
  const feito = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--clear', '--output-dir', saida], {
    cwd: raiz,
    stdio: 'inherit',
    env: {
      ...process.env,
      TMPDIR: cache,
      EXPO_NO_TELEMETRY: '1',
      EXPO_PUBLIC_SUPABASE_URL: api.origin,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: chave,
      EXPO_PUBLIC_SUPABASE_KEY: '',
      EXPO_PUBLIC_TURNSTILE_SITE_KEY: '',
      EXPO_PUBLIC_UTIME_AMBIENTE: 'teste',
    },
  });
  rmSync(cache, { recursive: true, force: true });
  if (feito.status !== 0) throw new Error('A montagem falhou.');

  const pacotes = join(saida, '_expo/static/js/web');
  const codigo = readdirSync(pacotes).filter((nome) => nome.endsWith('.js')).map((nome) => readFileSync(join(pacotes, nome), 'utf8')).join('\n');
  if (!codigo.includes(api.origin)) throw new Error('O endereço de teste não entrou no pacote.');
  const comProducao = readdirSync(saida, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile() && readFileSync(join(item.parentPath, item.name)).includes(PRODUCAO));
  if (comProducao.length) throw new Error(`A referência da produção apareceu em ${comProducao.length} arquivo(s) da versão de teste.`);
  writeFileSync(join(saida, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  writeFileSync(join(saida, '_headers'), '/*\n  X-Robots-Tag: noindex\n  X-UTime-Ambiente: teste\n');
  console.log(`Versão de TESTE pronta em ${saida}, ligada a ${ref}, sem a referência da produção.`);
} catch (erro) {
  console.error(`${erro instanceof Recusado ? 'RECUSADO' : 'ERRO'}. ${erro.message}`);
  process.exitCode = 1;
}
