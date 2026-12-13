import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const decode = require('../../vendor/decode-uri-component/index.js');

test('decode-uri-component compatível com query-string 7 e sem DoS quadrático', () => {
  assert.equal(decode('a+b'), 'a b');
  assert.equal(decode('a%40b.com'), 'a@b.com');
  assert.equal(decode('caf%C3%A9'), 'café');
  assert.throws(() => decode(1), TypeError);

  const started = performance.now();
  const decoded = decode('%'.repeat(80_000));
  const elapsed = performance.now() - started;
  assert.equal(decoded.length, 80_000);
  assert.ok(elapsed < 500, `fallback linear lento demais: ${elapsed.toFixed(0)}ms`);

  const source = readFileSync(fileURLToPath(new URL('../../vendor/decode-uri-component/index.js', import.meta.url)), 'utf8');
  assert.equal(source.includes('new RegExp(key'), false);
});
