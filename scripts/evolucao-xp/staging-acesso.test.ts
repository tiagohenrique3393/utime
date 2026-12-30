import assert from 'node:assert/strict';
import { test } from 'node:test';

// @ts-expect-error módulo JavaScript sem tipos
import { lerAcesso, ocultar, PRODUCAO, Recusado } from './staging-acesso.mjs';

const ref = 'abcdefghijklmnopqrst';
const outro = 'zyxwvutsrqponmlkjihg';
const jwt = (corpo: object) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(corpo)).toString('base64url')}.assinatura`;
const bom = {
  STAGING_DATABASE_URL: `postgresql://postgres.${ref}:s3nh4@f:orte/1@aws-1-sa-east-1.pooler.supabase.com:5432/postgres`,
  STAGING_SUPABASE_URL: `https://${ref}.supabase.co`,
  STAGING_SUPABASE_ANON_KEY: 'sb_publishable_exemplo',
  STAGING_TEST_PASSWORD: 'senha-ficticia-1',
};
const recusa = (troca: object, padrao: RegExp, opcoes = {}) =>
  assert.throws(() => lerAcesso({ ...bom, ...troca }, opcoes), (erro: Error) => {
    assert.ok(erro instanceof Recusado);
    assert.match(erro.message, padrao);
    assert.doesNotMatch(erro.message, /s3nh4|senha-ficticia/);
    return true;
  });

test('acesso correto, com senha cheia de símbolos', () => {
  const acesso = lerAcesso(bom);
  assert.equal(acesso.ref, ref);
  assert.equal(acesso.pg.PGPASSWORD, 's3nh4@f:orte/1');
  assert.equal(acesso.pg.PGSSLMODE, 'require');
});

test('a referência de produção em qualquer variável impede tudo', () => {
  for (const nome of Object.keys(bom) as (keyof typeof bom)[]) recusa({ [nome]: bom[nome].replaceAll(ref, '') + PRODUCAO }, /PRODUÇÃO/);
  recusa({ STAGING_SUPABASE_ANON_KEY: jwt({ role: 'anon', ref: PRODUCAO }) }, /PRODUÇÃO/);
  recusa({ STAGING_SUPABASE_ANON_KEY: 'sb_publishable_vv5aJD1ZdOpZdk3t4M2jfA_e_7i7T2b' }, /PRODUÇÃO/);
});

test('projetos diferentes, chave secreta e valores incompletos são recusados', () => {
  recusa({ STAGING_SUPABASE_URL: `https://${outro}.supabase.co` }, /DIFERENTES/);
  recusa({ STAGING_SUPABASE_ANON_KEY: jwt({ role: 'anon', ref: outro }) }, /outro projeto/);
  recusa({ STAGING_SUPABASE_ANON_KEY: 'sb_secret_x' }, /SECRETA/);
  recusa({ STAGING_SUPABASE_ANON_KEY: jwt({ role: 'service_role', ref }) }, /SECRETA/);
  recusa({ STAGING_DATABASE_URL: bom.STAGING_DATABASE_URL.replace(':5432', ':6543') }, /Session pooler/);
  recusa({ STAGING_DATABASE_URL: bom.STAGING_DATABASE_URL.replace('s3nh4@f:orte/1', '[YOUR-PASSWORD]') }, /YOUR-PASSWORD/);
  recusa({ STAGING_DATABASE_URL: `postgresql://postgres.${ref}:x@exemplo.com:5432/postgres` }, /pooler/);
  recusa({ STAGING_TEST_PASSWORD: '' }, /STAGING_TEST_PASSWORD/);
  recusa({}, /--local/, { local: true });
});

test('segredos e tokens não chegam à tela', () => {
  const acesso = lerAcesso(bom);
  const texto = ocultar(`falha em ${bom.STAGING_DATABASE_URL} com ${bom.STAGING_TEST_PASSWORD} e ${jwt({ sub: '1' })}`, acesso.segredos);
  assert.doesNotMatch(texto, /s3nh4|senha-ficticia|eyJ/);
});
