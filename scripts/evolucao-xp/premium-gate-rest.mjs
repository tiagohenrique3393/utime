#!/usr/bin/env node
/**
 * O contrato das funções de Premium pela API do projeto de TESTE, com sessões de verdade.
 * Nunca roda na produção (ver staging-acesso.mjs). Cria três pessoas fictícias e apaga só elas.
 *
 *   node scripts/evolucao-xp/premium-gate-rest.mjs [--local]
 */
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { chamadas, compromissos, resultado } from './premium-gate-chamadas.mjs';
import { lerAcesso, ocultar } from './staging-acesso.mjs';

let acesso;
try {
  acesso = lerAcesso(process.env, { local: process.argv.includes('--local') });
} catch (erro) {
  console.error(`RECUSADO. ${erro.message}`);
  process.exit(2);
}
const dizer = (texto) => console.log(ocultar(texto, acesso.segredos));

function q(sql) {
  const saida = spawnSync('psql', ['-XAtq', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-f', '-'], {
    input: sql,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: process.env.HOME, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c client_min_messages=warning', ...acesso.pg },
  });
  if (saida.status !== 0) throw new Error(ocultar(saida.stderr.trim().split('\n').slice(0, 4).join(' '), acesso.segredos));
  return saida.stdout.trim();
}
async function http(caminho, { metodo = 'POST', corpo, token, cabecalhos = {} } = {}) {
  const resposta = await fetch(acesso.api + caminho, {
    method: metodo,
    headers: { apikey: acesso.chave, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...cabecalhos },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(30000),
  });
  const texto = await resposta.text();
  let dados = texto;
  try { dados = JSON.parse(texto); } catch { /* resposta vazia */ }
  return { status: resposta.status, ok: resposta.ok, dados, erro: resposta.ok ? undefined : String(dados?.message ?? dados?.msg ?? resposta.status) };
}

let certas = 0;
const falhas = [];
function prova(nome, certo, detalhe = '') {
  if (certo) certas += 1;
  else falhas.push(nome);
  dizer(`${certo ? 'OK    ' : 'FALHOU'} ${nome}${certo ? '' : `: ${typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)}`}`);
}

const marca = `xp-gate-${randomUUID().slice(0, 8)}`;
const apagar = () => q(`begin; select set_config('utime.allow_account_purge', '1', true); delete from auth.users where email like '${marca}-%@example.test'; commit;`);
function pessoa(apelido, plano) {
  const id = randomUUID();
  const email = `${marca}-${apelido}@example.test`;
  q(`begin;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated', '${email}',
      extensions.crypt('${acesso.senhaDasPessoas.replaceAll("'", "''")}', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now() - interval '3 days', now(), '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values ('${id}', '${id}', jsonb_build_object('sub', '${id}', 'email', '${email}', 'email_verified', true), 'email', now(), now(), now());
    insert into public.profiles (user_id, first_name, plan) values ('${id}', 'Pessoa Teste', '${plano}') on conflict (user_id) do update set plan = excluded.plan, first_name = excluded.first_name;
    commit;`);
  return { id, email };
}
const entrar = async ({ email }) => {
  const { ok, dados, status } = await http('/auth/v1/token?grant_type=password', { corpo: { email, password: acesso.senhaDasPessoas } });
  if (!ok) throw new Error(`login recusado (${status})`);
  return dados.access_token;
};
const rpc = (token, nome, corpo = {}) => http(`/rest/v1/rpc/${nome}`, { token, corpo });
const plano = (id, valor) => q(`update public.profiles set plan = '${valor}' where user_id = '${id}'`);
const retrato = () => q(`select md5(string_agg(pg_get_functiondef(p.oid) || coalesce(p.proacl::text, ''), '' order by p.oid::regprocedure::text)) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  union all select md5(string_agg(user_id::text || plan, '' order by user_id)) from public.profiles where user_id not in (select id from auth.users where email like '${marca}-%')`);

try {
  dizer(`Projeto ${acesso.ref}, Postgres ${q('show server_version')}`);
  const antes = retrato();
  const [gratuito, pago, outro] = [pessoa('gratuito', 'free'), pessoa('pago', 'premium'), pessoa('outro', 'premium')];
  const fichas = { gratuito: await entrar(gratuito), pago: await entrar(pago), outro: await entrar(outro) };
  const semana = q("select public.circle_period_start('semana', public.challenge_sao_paulo_date(now()))");
  const lista = () => chamadas({ outro: outro.id, contrato: randomUUID(), semana, chave: randomUUID() });

  for (const [nome, corpo] of lista()) {
    const { status } = await rpc(undefined, nome, corpo);
    prova(`visitante recusado: ${nome}`, status === 401 || status === 403, status);
  }
  for (const item of lista()) {
    const { recusada, detalhe } = resultado(await rpc(fichas.gratuito, item[0], item[1]), item);
    prova(`gratuito recusado: ${item[0]}`, recusada, detalhe);
  }
  let contrato;
  for (const item of lista()) {
    if (item[1].contract_id) item[1].contract_id = contrato ?? item[1].contract_id;
    const resposta = await rpc(fichas.pago, item[0], item[1]);
    if (item[0] === 'challenge_sign') contrato = resposta.dados;
    const { aceita, detalhe } = resultado(resposta, item);
    prova(`Premium aceito: ${item[0]}`, aceita, detalhe);
  }

  const internas = [['challenge_is_premium', { uid: pago.id }], ['utime_require_premium', {}], ['utime_ensure_lifetime_plan', { target: gratuito.id }], ['set_config', { setting_name: 'utime.allow_plan_change', new_value: 'on', is_local: false }], ['experience_reconcile_user', { p_user: gratuito.id }]];
  for (const [nome, corpo] of internas) {
    for (const [quem, ficha] of [['visitante', undefined], ['gratuito', fichas.gratuito], ['Premium', fichas.pago]]) {
      const { status } = await rpc(ficha, nome, corpo);
      prova(`${quem} não executa ${nome}`, [401, 403, 404].includes(status), status);
    }
  }

  const bloqueado = async (ficha = fichas.gratuito) => (await rpc(ficha, 'circle_state')).erro?.includes('Premium') && (await rpc(ficha, 'evolution_seals')).erro?.includes('Premium')
    && q(`select public.challenge_is_premium('${gratuito.id}')`) === 'f';
  const meu = `/rest/v1/profiles?user_id=eq.${gratuito.id}`;
  await http(meu, { metodo: 'PATCH', token: fichas.gratuito, corpo: { plan: 'premium' } });
  prova('autopromoção por UPDATE', await bloqueado());
  await http('/rest/v1/profiles', { token: fichas.gratuito, corpo: { user_id: gratuito.id, plan: 'premium' }, cabecalhos: { prefer: 'resolution=merge-duplicates' } });
  prova('autopromoção por upsert', await bloqueado());
  const apagou = await http(meu, { metodo: 'DELETE', token: fichas.gratuito });
  const criou = await http('/rest/v1/profiles', { token: fichas.gratuito, corpo: { user_id: gratuito.id, first_name: 'Pessoa Teste', plan: 'premium' } });
  prova(`autopromoção por DELETE (${apagou.status}) e INSERT (${criou.status})`, await bloqueado());
  const dados = await http('/auth/v1/user', { metodo: 'PUT', token: fichas.gratuito, corpo: { data: { plan: 'premium', premium: true, is_premium: true, subscription: 'active' } } });
  prova(`autopromoção pelos dados da conta (${dados.status}), com sessão nova`, dados.ok && await bloqueado(await entrar(gratuito)), dados.status);
  await http(`/rest/v1/profiles?user_id=eq.${outro.id}`, { metodo: 'PATCH', token: fichas.gratuito, corpo: { plan: 'free', first_name: 'Invasor' } });
  prova('perfil de outra pessoa intacto', q(`select first_name || plan from public.profiles where user_id = '${outro.id}'`) === 'Pessoa Testepremium');

  const { dados: alheio } = await rpc(fichas.outro, 'challenge_sign', { client_key: randomUUID(), duration_days: 7, commitments: compromissos, signature_mode: 'typed', signature_text: 'Assinatura Secreta', signature_strokes: null, accepted: true });
  prova('contrato de outra pessoa não abre', /não encontrado/.test((await rpc(fichas.pago, 'challenge_contract', { contract_id: alheio })).erro ?? ''));
  for (const tabela of ['profiles', 'habit_day_logs', 'challenge_contracts', 'circle_results', 'user_experience', 'experience_events', 'user_contract_seals']) {
    const lido = await http(`/rest/v1/${tabela}?select=user_id&user_id=neq.${pago.id}&limit=5`, { metodo: 'GET', token: fichas.pago });
    prova(`nada de outra pessoa em ${tabela}`, !lido.ok || lido.dados.length === 0, lido.status);
  }

  const aberto = async () => (await rpc(fichas.gratuito, 'circle_state')).ok && (await rpc(fichas.gratuito, 'evolution_seals')).ok && (await rpc(fichas.gratuito, 'utime_my_plan')).dados === 'premium';
  for (const vez of [1, 2]) {
    plano(gratuito.id, 'premium');
    prova(`virou Premium, vale na hora com a mesma sessão (${vez})`, await aberto());
    plano(gratuito.id, 'free');
    prova(`voltou ao gratuito, vale na hora com a mesma sessão (${vez})`, await bloqueado() && (await rpc(fichas.gratuito, 'utime_my_plan')).dados === 'free');
  }

  // O agendamento não tem sessão. A transação termina em ROLLBACK: nenhuma semana é gravada.
  const [semSessao, creditos] = q(`begin;
    select (auth.uid() is null) || '|' || public.challenge_is_premium('${gratuito.id}') || '|' || public.challenge_is_premium('${pago.id}');
    update public.experience_settings set activated_on = date '${semana}' - 14;
    insert into public.circle_closures (period_kind, period_start, closed_at) values ('semana', date '${semana}' - 7, now()) on conflict do nothing;
    delete from public.circle_results where period_kind = 'semana' and period_start = date '${semana}' - 7;
    insert into public.circle_results (period_kind, period_start, user_id, score, rank_position) values ('semana', date '${semana}' - 7, '${pago.id}', 200, 1), ('semana', date '${semana}' - 7, '${gratuito.id}', 100, 2);
    update public.user_experience set last_ranking_week = null where user_id in ('${pago.id}', '${gratuito.id}');
    do $x$ begin perform public.experience_reconcile_user('${pago.id}'); perform public.experience_reconcile_user('${gratuito.id}'); end $x$;
    select coalesce(sum(xp) filter (where user_id = '${pago.id}'), 0) || '|' || coalesce(sum(xp) filter (where user_id = '${gratuito.id}'), 0) from public.experience_events where category = 'weekly_ranking' and user_id in ('${pago.id}', '${gratuito.id}');
    rollback;`).split('\n').filter((linha) => linha.includes('|'));
  prova('sem sessão, a função responde pela pessoa perguntada', semSessao === 'true|false|true', semSessao);
  prova('sem sessão, só o Premium recebe o bônus da semana', creditos === '150|0', creditos);
  prova('funções, permissões e planos das outras pessoas iguais', retrato() === antes);
} catch (erro) {
  falhas.push('execução');
  dizer(`ERRO. ${erro.message}`);
} finally {
  apagar();
  dizer(`Pessoas do teste restantes: ${q(`select count(*) from auth.users where email like '${marca}-%'`)}`);
}
dizer(falhas.length ? `FALHOU: ${falhas.join('; ')}` : `TUDO CERTO. ${certas} provas.`);
process.exitCode = falhas.length ? 1 : 0;
