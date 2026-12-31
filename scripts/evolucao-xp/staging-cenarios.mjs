// Etapas do teste no projeto de TESTE. Valores esperados escritos à mão a partir da regra aprovada,
// sem importar xp-rules.ts, para que um erro igual no código e no banco também apareça.
import { randomUUID } from 'node:crypto';

const NIVEIS = [0, 250, 750, 1500, 3000, 6000, 12000, 20000, 35000, 60000];
const SEQUENCIAS = [[3, 15], [7, 50], [14, 100], [21, 150], [30, 250], [60, 500], [90, 1000], [180, 2000], [365, 5000]];
const CONTRATOS = [[7, 150, 'Ouro'], [14, 350, 'Platina'], [21, 600, 'Diamante'], [28, 1000, 'Titânio Negro']];
// Dez hábitos: 4 de corpo, 3 de mente e 3 de espírito. [feitos por pilar, XP de hábitos, XP de equilíbrio].
const DIAS = [
  [[2, 0, 0], 0, 0], [[3, 0, 0], 5, 0], [[4, 0, 0], 5, 0], [[3, 1, 1], 10, 0], [[4, 1, 1], 10, 0],
  [[4, 2, 1], 20, 0], [[4, 3, 1], 25, 0], [[4, 3, 2], 30, 0], [[3, 3, 3], 30, 10], [[4, 3, 3], 40, 20],
];
const PARTES = [1, 2, 3, 4, 5, 6, 7];

export function cenarios({ acesso, q, json, lit, http, arquivoSql, lerSql, esperar, dizer, conferirQue, estrutura, psql }) {
  const email = (apelido) => `xp-${apelido}@example.test`;
  const hoje = () => q('select public.challenge_sao_paulo_date(now())');
  const dia = (deslocamento) => q(`select public.challenge_sao_paulo_date(now()) + (${deslocamento})`);
  const segunda = (semanas) => q(`select public.circle_period_start('semana', public.challenge_sao_paulo_date(now())) + (${semanas * 7})`);
  const sessoes = new Map();

  const apagar = (filtro) =>
    q(`begin; select set_config('utime.allow_account_purge', '1', true); delete from auth.users where ${filtro}; commit;`);

  /** Pessoa fictícia criada por SQL: o Auth hospedado recusa endereços de exemplo no cadastro pela API. */
  function pessoa(apelido, { nome = 'Pessoa Teste', jornada = 'metime', plano = 'premium', endereco = email(apelido), criadaHa = 500 } = {}) {
    apagar(`email = ${lit(endereco)}`);
    sessoes.delete(apelido);
    const id = randomUUID();
    q(`begin;
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated', ${lit(endereco)},
        extensions.crypt(${lit(acesso.senhaDasPessoas)}, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}',
        now() - interval '${criadaHa} days', now(), '', '', '', '');
      insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values ('${id}', '${id}', jsonb_build_object('sub', '${id}', 'email', ${lit(endereco)}, 'email_verified', true), 'email', now(), now(), now());
      insert into public.profiles (user_id, first_name, journey, onboarding_completed, plan, terms_version, terms_accepted_at, privacy_version, privacy_acknowledged_at)
      values ('${id}', ${lit(nome)}, ${lit(jornada)}, true, ${lit(plano)}, '1', now(), '1', now())
      on conflict (user_id) do update set first_name = excluded.first_name, journey = excluded.journey, onboarding_completed = true, plan = excluded.plan,
        terms_version = '1', terms_accepted_at = now(), privacy_version = '1', privacy_acknowledged_at = now();
      commit;`);
    return { id, apelido, endereco };
  }

  async function entrar(quem) {
    if (sessoes.has(quem.apelido)) return sessoes.get(quem.apelido);
    const resposta = await http('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email: quem.endereco, password: acesso.senhaDasPessoas } });
    if (!resposta.ok) throw new Error(`login de ${quem.apelido} falhou (${resposta.status} ${resposta.dados?.error_code ?? resposta.dados?.msg ?? ''})`);
    sessoes.set(quem.apelido, resposta.dados.access_token);
    return resposta.dados.access_token;
  }

  const rpc = async (quem, nome, corpo = {}) => http(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo, token: quem ? await entrar(quem) : undefined });
  const rest = async (quem, caminho, opcoes = {}) => http(`/rest/v1/${caminho}`, { ...opcoes, token: quem ? await entrar(quem) : undefined });
  const estado = async (quem) => {
    const resposta = await rpc(quem, 'evolution_state');
    if (!resposta.ok) throw new Error(`evolution_state respondeu ${resposta.status}: ${resposta.texto.slice(0, 200)}`);
    return resposta.dados;
  };
  const ativarEm = (data) => q(`update public.experience_settings set activated_on = ${lit(data)}, paused = false`);
  const creditos = (quem) => json(`select coalesce(json_agg(row_to_json(e) order by id), '[]') from public.experience_events e where user_id = '${quem.id}'`);
  const soma = (lista, categoria) => lista.filter((item) => item.category === categoria).reduce((total, item) => total + item.xp, 0);
  const visto = (quem) => q(`update public.experience_presentations set seen_at = now() where user_id = '${quem.id}'`);

  const rotina = (quem, corpo, mente, espirito) =>
    q(`insert into public.habit_routines (user_id, personalized) values ('${quem.id}', true) on conflict (user_id) do update set personalized = true;
       insert into public.user_habits (user_id, custom_label, period, pillar, sort_order, relevance)
       select '${quem.id}', 'Hábito ' || pilar || ' ' || n, 'manha', pilar, n, 'alta'
       from (values ('corpo', ${corpo}), ('mente', ${mente}), ('espirito', ${espirito})) t(pilar, quantos), generate_series(1, quantos) n;`);

  // Dias passados: a trava de dia encerrado vale para o aplicativo; aqui ela é desligada só nesta sessão do banco de teste.
  const dias = (quem, de, ate, [corpo, mente, espirito]) =>
    q(`set session_replication_role = replica;
       insert into public.habit_day_logs (user_id, user_habit_id, occurred_on, completed)
       select '${quem.id}', h.id, g::date, h.n <= case h.pillar when 'corpo' then ${corpo} when 'mente' then ${mente} else ${espirito} end
       from (select id, pillar, row_number() over (partition by pillar order by sort_order) n from public.user_habits where user_id = '${quem.id}') h,
         generate_series(date ${lit(de)}, date ${lit(ate)}, interval '1 day') g
       on conflict (user_id, user_habit_id, occurred_on) do update set completed = excluded.completed;`);

  const compromissos = [['corpo', 'Treinar antes do trabalho'], ['mente', 'Ler dez páginas'], ['espirito', 'Meditar por cinco minutos']]
    .map(([pillar, text]) => ({ pillar, text, frequency: { kind: 'daily' } }));
  const RUBRICA = [Array.from({ length: 60 }, (_, i) => ({ x: +(0.12 + i * 0.011).toFixed(3), y: +(0.5 + 0.26 * Math.sin(i / 3.2) * Math.exp(-i / 55)).toFixed(3) }))];

  /** Contrato com início no passado, já cumprido até a data indicada. */
  function contrato(quem, duracao, inicio, cumpridoAte) {
    const id = randomUUID();
    const texto = lit(JSON.stringify(compromissos));
    q(`insert into public.challenge_contracts (id, user_id, client_key, status, duration_days, starts_on, ends_on, clause_version, signature_mode, signature_strokes, accepted, signed_at)
       values ('${id}', '${quem.id}', gen_random_uuid(), 'active', ${duracao}, ${lit(inicio)}, date ${lit(inicio)} + ${duracao - 1}, 'desafios-1', 'touch', ${lit(JSON.stringify(RUBRICA))}, true, ${lit(`${inicio} 12:00-03`)});
       insert into public.challenge_commitments (contract_id, user_id, pillar, body, frequency_kind)
       select '${id}', '${quem.id}', c->>'pillar', c->>'text', 'daily' from jsonb_array_elements(${texto}::jsonb) c;
       insert into public.challenge_obligations (contract_id, user_id, pillar, due_on, window_start, window_end, required_count)
       select '${id}', '${quem.id}', o->>'pillar', (o->>'dueOn')::date, (o->>'windowStart')::date, (o->>'windowEnd')::date, (o->>'requiredCount')::int
       from jsonb_array_elements(public.challenge_build_obligations(${lit(inicio)}, ${duracao}, ${texto}::jsonb)) o;
       insert into public.challenge_checkins (contract_id, user_id, pillar, date_key)
       select contract_id, user_id, pillar, due_on from public.challenge_obligations where contract_id = '${id}' and due_on <= ${lit(cumpridoAte)};`);
    return id;
  }

  function linhasOk(saida, minimo) {
    const linhas = saida.split('\n');
    const ruins = linhas.filter((linha) => /\|(FALHA|PARE)$/.test(linha));
    conferirQue(`conferência com ${linhas.length} linhas, sem FALHA`, ruins.length === 0 && linhas.length >= minimo && /PODE SEGUIR/.test(linhas[0]), ruins.slice(0, 4).join(' ; ') || linhas[0]);
  }
  const recusado = (sql, padrao) => {
    try {
      psql(sql);
      return false;
    } catch (erro) {
      return padrao.test(erro.message);
    }
  };
  const trabalhos = () => json("select coalesce(json_agg(json_build_object('nome', jobname, 'quando', schedule, 'ligado', active) order by jobname), '[]') from cron.job");
  const execucoes = () => json(`select json_build_object('certas', count(*) filter (where r.status = 'succeeded'), 'falhas', count(*) filter (where r.status = 'failed'))
    from cron.job_run_details r join cron.job j on j.jobid = r.jobid where j.jobname = 'experience-close-all'`);
  async function esperarCron(certas) {
    for (let volta = 0; volta < 50; volta += 1) {
      if (execucoes().certas >= certas) return true;
      await esperar(5000);
    }
    return false;
  }
  const historico = () => json(`select json_build_object('creditos', count(*), 'xp', coalesce(sum(xp), 0), 'digital', md5(coalesce(string_agg(id || ':' || user_id || ':' || idempotency_key || ':' || xp, ',' order by id), '')),
    'selos', (select count(*) from public.user_contract_seals), 'niveis', (select count(*) from public.user_level_history)) from public.experience_events`);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  return {
    async estrutura() {
      estrutura();
      conferirQue('30 tabelas criadas', Number(q("select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'")) === 30);
      conferirQue('XP ainda não instalado', q("select to_regclass('public.experience_events') is null") === 't');
      const nomes = trabalhos().map((item) => item.nome);
      for (const nome of ['circle-close-brasilia', 'circle-close-brasilia-retry', 'settle-challenge-contracts', 'purge-account-exit-survey']) {
        conferirQue(`agendamento existente ${nome}`, nomes.includes(nome), nomes.join(', '));
      }
      conferirQue('bucket avatars', q("select count(*) from storage.buckets where id = 'avatars'") === '1');
    },

    async 'antes-do-xp'() {
      const ana = pessoa('antes', { nome: 'Ana' });
      await esperar(1500);
      conferirQue('login real pelo Auth', Boolean(await entrar(ana)));
      const perfil = await rest(ana, 'profiles?select=first_name,plan');
      conferirQue('o aplicativo atual lê o próprio perfil', perfil.dados?.[0]?.first_name === 'Ana', perfil.texto.slice(0, 200));
      const semXp = await rpc(ana, 'evolution_state');
      conferirQue('sem o pacote, o aplicativo novo recebe "não existe" e esconde o XP', semXp.status === 404, semXp.status);
      const nome = await rest(ana, `profiles?user_id=eq.${ana.id}`, { metodo: 'PATCH', corpo: { first_name: 'Ana Clara' } });
      conferirQue('troca de nome (correção do perfil)', nome.ok, nome.texto.slice(0, 200));
    },

    async conferencia() {
      const antes = arquivoSql('VERIFY-BEFORE-PROD-evolucao-xp-READ-ONLY.sql');
      linhasOk(antes, 37);
      dizer(`  código de comparação: ${/\b[0-9a-f]{12}\b/.exec(antes.split('\n')[0])?.[0] ?? 'não encontrado'}`);
      conferirQue('ANALYZE roda sem erro', arquivoSql('ANALYZE-PROD-evolucao-xp-READ-ONLY.sql').length > 0);
    },

    async pacote() {
      const ana = { apelido: 'antes', endereco: email('antes') };
      for (const parte of PARTES) {
        const saida = arquivoSql(`APPLY-PROD-evolucao-xp-PARTE-${parte}-de-7.sql`);
        conferirQue(`parte ${parte} de 7`, saida.includes(`PARTE ${parte} DE 7 OK`), saida.slice(-120));
        if (parte === 6) conferirQue('antes da última parte nada aparece no aplicativo', (await rpc(ana, 'evolution_state')).status === 404);
      }
      linhasOk(arquivoSql('VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql'), 10);
      arquivoSql('APPLY-PROD-evolucao-xp.sql');
      linhasOk(arquivoSql('VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql'), 10);
      await esperar(2000);
      const desligado = await estado(ana);
      conferirQue('instalado e desligado: ninguém tem XP', desligado.active === false && q('select count(*) from public.experience_events') === '0', desligado);
    },

    async ativacao() {
      const arquivo = lerSql('ACTIVATE-PROD-evolucao-xp.sql');
      const com = (data) => arquivo.replace('chosen constant date := null;', `chosen constant date := date '${data}';`);
      const proxima = segunda(1);
      q('update public.experience_settings set activated_on = null, paused = false');
      conferirQue('data passada é recusada', recusado(com(dia(-1)), /já passou/));
      conferirQue(`data futura agendada (${proxima})`, /AGENDADO/.test(psql(com(proxima))));
      conferirQue('pode ser remarcada antes de chegar', /AGENDADO/.test(psql(com(segunda(2)))));
      const ana = { apelido: 'antes', endereco: email('antes') };
      conferirQue('até a data chegar, o aplicativo não mostra XP', (await estado(ana)).active === false);
      conferirQue('até a data chegar, o agendamento não credita', q('select public.experience_run()') === 'inativo');
      conferirQue('sem editar, liga hoje', new RegExp(`ATIVO\\|${hoje().split('-').reverse().join('/')}`).test(psql(arquivo)));
      conferirQue('ligar de novo é recusado', recusado(arquivo, /já está ATIVO/));
      const ligado = await estado(ana);
      conferirQue('logo depois de ligar: ativo, 0 XP, nível 1, sem comemoração', ligado.active === true && ligado.balance === 0 && ligado.level === 1 && ligado.lastCredit === null && ligado.pending.level === null && ligado.pending.seals.length === 0, ligado);
    },

    async agendamento() {
      conferirQue('AGENDADO', /AGENDADO/.test(arquivoSql('APPLY-PROD-evolucao-xp-CRON.sql')));
      conferirQue('repetir não cria outro', /AGENDADO/.test(arquivoSql('APPLY-PROD-evolucao-xp-CRON.sql')) && trabalhos().filter((item) => item.nome === 'experience-close-all').length === 1);
      conferirQue('PAUSADO', /PAUSADO\|.*\|f/.test(arquivoSql('PAUSE-PROD-evolucao-xp-CRON.sql')));
      conferirQue('situação mostra a pausa', /experience-close-all\|PAUSADO/.test(arquivoSql('STATUS-PROD-evolucao-xp-CRON-READ-ONLY.sql')));
      conferirQue('volta a ligar', /AGENDADO/.test(arquivoSql('APPLY-PROD-evolucao-xp-CRON.sql')) && trabalhos().find((item) => item.nome === 'experience-close-all').ligado === true);
      const horarios = trabalhos();
      conferirQue('um minuto próprio, sem coincidir com contratos e ranking', new Set(horarios.map((item) => item.quando)).size === horarios.length, horarios);
    },

    async regras() {
      ativarEm(dia(-367));

      const ana = pessoa('dias');
      rotina(ana, 4, 3, 3);
      DIAS.forEach(([feitos], indice) => {
        const quando = dia(-2 * (DIAS.length - indice));
        dias(ana, quando, quando, feitos);
      });
      await estado(ana);
      const doDia = creditos(ana);
      for (const [indice, [feitos, habitos, equilibrio]] of DIAS.entries()) {
        const quando = dia(-2 * (DIAS.length - indice));
        const obtido = ['daily_habits', 'daily_balance'].map((categoria) => soma(doDia.filter((item) => item.reference_date === quando), categoria));
        conferirQue(`dia com ${feitos.reduce((a, b) => a + b, 0)} de 10 (${feitos.join('+')}): ${habitos} + ${equilibrio} XP`, igual(obtido, [habitos, equilibrio]), obtido);
      }

      const bia = pessoa('sequencia', { jornada: 'womantime' });
      rotina(bia, 1, 1, 1);
      dias(bia, dia(-366), dia(-1), [1, 1, 1]);
      const comeco = Date.now();
      const longa = await estado(bia);
      dizer(`  366 dias fechados numa única abertura em ${((Date.now() - comeco) / 1000).toFixed(1)} s`);
      const daSequencia = creditos(bia).filter((item) => item.category === 'consistency_bonus');
      for (const [marco, xp] of SEQUENCIAS) {
        const item = daSequencia.find((credito) => credito.metadata.days === marco);
        conferirQue(`sequência de ${marco} dias: ${xp} XP no dia certo`, item?.xp === xp && item.reference_date === dia(-367 + marco), item);
      }
      conferirQue('nenhum outro bônus de sequência', daSequencia.length === 9, daSequencia.length);
      conferirQue('saldo = 366 x 60 + 9.065', longa.balance === 366 * 60 + 9065 && longa.streak.days === 366, [longa.balance, longa.streak]);

      const caio = pessoa('niveis');
      await estado(caio);
      let saldo = 0;
      for (const [indice, limite] of NIVEIS.entries()) {
        if (!indice) continue;
        for (const alvo of [limite - 1, limite, limite + 1]) {
          q(`select public.experience_grant('${caio.id}', 'consistency_bonus', 'teste:${alvo}', ${alvo - saldo}, ${lit(dia(-1))}, null, null, now(), now(), gen_random_uuid(), '{"days": 365}')`);
          saldo = alvo;
          const atual = await estado(caio);
          const esperado = alvo < limite ? indice : indice + 1;
          conferirQue(`${alvo.toLocaleString('pt-BR')} XP = nível ${esperado}`, atual.balance === alvo && atual.level === esperado, [atual.balance, atual.level]);
        }
      }

      const davi = pessoa('contratos');
      let inicio = -80;
      for (const [duracao, xp, selo] of CONTRATOS) {
        const id = contrato(davi, duracao, dia(inicio), dia(inicio + duracao - 1));
        inicio += duracao + 1;
        await estado(davi);
        const item = creditos(davi).filter((credito) => credito.category === 'contract_completed' && credito.metadata.days === duracao);
        const selos = json(`select coalesce(json_agg(duration_days), '[]') from public.user_contract_seals where contract_id = '${id}'`);
        conferirQue(`contrato de ${duracao} dias: ${xp} XP e um Selo de ${selo}`, item.length === 1 && item[0].xp === xp && igual(selos, [duracao]), [item.length, item[0]?.xp, selos]);
      }
      contrato(davi, 7, dia(-10), dia(-8));
      await estado(davi);
      conferirQue('contrato não cumprido não dá XP nem selo', creditos(davi).filter((item) => item.category === 'contract_completed').length === 4);

      const semana = segunda(-1);
      q(`delete from public.circle_results where period_kind = 'semana' and period_start = ${lit(semana)}; delete from public.circle_closures where period_kind = 'semana' and period_start = ${lit(semana)};`);
      const roda = [5, 4, 3, 2, 1, 0].map((ativos, indice) => ({ ...pessoa(`circulo${indice + 1}`), ativos }));
      for (const quem of roda) {
        rotina(quem, 2, 2, 1);
        q(`insert into public.circle_memberships (user_id, joined_at) values ('${quem.id}', now() - interval '40 days');
           insert into public.circle_events (user_id, user_habit_id, occurred_on, relevance, recorded_at)
           select user_id, id, date ${lit(semana)} + n, 'alta', (date ${lit(semana)} + n + time '15:00') at time zone 'America/Sao_Paulo'
           from public.user_habits, generate_series(1, ${quem.ativos}) n where user_id = '${quem.id}'`);
      }
      const aberta = await rpc(roda[0], 'evolution_state');
      conferirQue('semana ainda sem fechamento oficial não credita', aberta.ok && soma(creditos(roda[0]), 'weekly_ranking') === 0);
      q('select public.circle_close_elapsed()');
      // Cinco pontuam: 1º, 2º e 3º no pódio; 4º em 80% e 5º em 100% recebem participação; zero ponto não recebe.
      for (const [indice, xp] of [150, 125, 100, 20, 20, 0].entries()) {
        await estado(roda[indice]);
        const recebido = soma(creditos(roda[indice]), 'weekly_ranking');
        conferirQue(`ranking semanal, ${indice < 5 ? `${indice + 1}º de 5` : 'sem pontos'}: ${xp} XP`, recebido === xp, recebido);
      }
      const faixas = json("select json_agg(public.experience_ranking_xp(p, 100) order by p) from unnest(array[4, 10, 11, 25, 26, 50, 51, 100]) p");
      conferirQue('faixas do ranking com 100 pessoas: 80, 80, 50, 50, 30, 30, 20, 20', igual(faixas, [80, 80, 50, 50, 30, 30, 20, 20]), faixas);
      const placar = await rpc(roda[0], 'circle_board', { period_kind: 'semana', period_start: semana, scope: 'todos' });
      const posicoes = (placar.dados ?? []).filter?.((linha) => roda.some((quem) => quem.id === linha.user_id)).map((linha) => linha.rank_position) ?? [];
      conferirQue('ranking competitivo responde com as mesmas posições', placar.ok && [1, 2, 3, 4, 5].every((lugar) => posicoes.includes(lugar)), `${placar.status} ${posicoes}`);

      const antes = historico();
      const muitas = await Promise.all(Array.from({ length: 12 }, () => rpc(bia, 'evolution_state')));
      q('select public.experience_run(); select public.experience_run()');
      conferirQue('12 aberturas ao mesmo tempo e 2 fechamentos: nada duplicado', muitas.every((item) => item.ok) && historico().digital === antes.digital, [muitas.map((item) => item.status), antes, historico()]);
      conferirQue('saldo sempre igual à soma do extrato', q('select count(*) from public.user_experience u where balance <> coalesce((select sum(xp) from public.experience_events e where e.user_id = u.user_id), 0)') === '0');
    },

    async 'uso-real'() {
      const eva = pessoa('uso', { jornada: 'womantime' });
      rotina(eva, 5, 5, 5);
      q(`update public.user_habits set relevance = case when sort_order = 1 then 'alta' when sort_order < 4 then 'media' else 'baixa' end where user_id = '${eva.id}'`);
      const habito = q(`select id from public.user_habits where user_id = '${eva.id}' order by pillar limit 1`);
      const gravar = (quando, feito) => rest(eva, 'habit_day_logs?on_conflict=user_id,user_habit_id,occurred_on', {
        metodo: 'POST', cabecalhos: { prefer: 'resolution=merge-duplicates,return=representation' }, corpo: { user_id: eva.id, user_habit_id: habito, occurred_on: quando, completed: feito },
      });
      const marcado = await gravar(hoje(), true);
      conferirQue('marcar hábito de hoje', marcado.ok && marcado.dados[0].completed === true, marcado.texto.slice(0, 200));
      const antes = await estado(eva);
      conferirQue('hoje só vale depois da meia-noite de Brasília', creditos(eva).every((item) => item.reference_date < hoje()) && antes.lastClosedOn < hoje());
      conferirQue('desmarcar hábito de hoje', (await gravar(hoje(), false)).ok);
      const ontem = await gravar(dia(-1), true);
      conferirQue('dia encerrado não pode ser alterado', !ontem.ok, ontem.status);

      const pedido = { client_key: randomUUID(), duration_days: 7, commitments: compromissos, signature_mode: 'typed', signature_text: 'Eva Teste', signature_strokes: null, accepted: true };
      const assinatura = await rpc(eva, 'challenge_sign', pedido);
      conferirQue('assinar contrato de 7 dias', assinatura.ok && typeof assinatura.dados === 'string', assinatura.texto.slice(0, 200));
      conferirQue('reenviar a mesma assinatura devolve o mesmo contrato', (await rpc(eva, 'challenge_sign', pedido)).dados === assinatura.dados);
      const registro = await rpc(eva, 'challenge_checkin', { contract_id: assinatura.dados, pillar: 'corpo' });
      conferirQue('registrar compromisso do contrato', registro.ok, registro.texto.slice(0, 200));
      const entrada = await rpc(eva, 'circle_enroll');
      conferirQue('entrar no Círculo', entrada.ok, `${entrada.status} ${entrada.texto.slice(0, 200)}`);
      for (const [nome, corpo] of [['evolution_history', { p_before: null, p_limit: 30 }], ['evolution_period', { p_start: dia(-6), p_end: hoje() }], ['evolution_seals', {}], ['evolution_weekly_bonus', { p_week: null }], ['evolution_public_levels', { ids: [eva.id] }], ['evolution_mark_seen', { p_ids: [] }], ['circle_state', {}], ['challenge_state', {}], ['utime_my_plan', {}]]) {
        const resposta = await rpc(eva, nome, corpo);
        conferirQue(`leitura ${nome}`, resposta.ok, `${resposta.status} ${resposta.texto.slice(0, 160)}`);
      }

      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
      const foto = `${eva.id}/${randomUUID()}.png`;
      const enviar = async (caminho) => http(`/storage/v1/object/avatars/${caminho}`, { metodo: 'POST', token: await entrar(eva), bruto: png, cabecalhos: { 'content-type': 'image/png' } });
      conferirQue('enviar a própria foto', (await enviar(foto)).ok);
      conferirQue('foto não entra na pasta de outra pessoa', !(await enviar(`${randomUUID()}/${randomUUID()}.png`)).ok);
      conferirQue('foto aparece pelo endereço público', (await http(`/storage/v1/object/public/avatars/${foto}`)).ok);
      conferirQue('salvar a foto no perfil', (await rest(eva, `profiles?user_id=eq.${eva.id}`, { metodo: 'PATCH', corpo: { avatar_path: foto } })).ok);
    },

    async seguranca() {
      const eva = { ...json(`select json_build_object('id', id) from auth.users where email = ${lit(email('uso'))}`), apelido: 'uso', endereco: email('uso') };
      const alvo = q(`select id from auth.users where email = ${lit(email('sequencia'))}`);
      const antes = historico();
      for (const tabela of ['experience_events', 'user_experience', 'user_level_history', 'user_contract_seals', 'experience_presentations', 'experience_settings', 'experience_runs']) {
        const leitura = await rest(eva, `${tabela}?select=*&limit=50`);
        const alheio = leitura.ok && leitura.dados.some((linha) => linha.user_id && linha.user_id !== eva.id);
        conferirQue(`${tabela}: ninguém lê dados de outra pessoa`, !alheio, leitura.status);
        const escrita = await rest(eva, tabela, { metodo: 'POST', corpo: { user_id: eva.id, xp: 5000, balance: 5000 } });
        conferirQue(`${tabela}: gravação direta recusada`, !escrita.ok, escrita.status);
      }
      for (const [nome, corpo] of [
        ['experience_grant', { p_user: eva.id, p_category: 'daily_habits', p_key: 'x', p_xp: 5000, p_reference: hoje(), p_period_start: null, p_period_end: null, p_occurred: null, p_now: null, p_batch: null, p_metadata: {} }],
        ['experience_reconcile_user', { p_user: alvo }], ['experience_run', {}], ['experience_close_all', {}], ['experience_activate', { p_on: hoje() }],
      ]) {
        const resposta = await rpc(eva, nome, corpo);
        conferirQue(`${nome}: pessoa comum não executa`, [401, 403, 404].includes(resposta.status), resposta.status);
      }
      const visita = await rpc(null, 'evolution_state');
      conferirQue('sem login não há leitura de XP', !visita.ok, visita.status);
      conferirQue('nada mudou no extrato', historico().digital === antes.digital);
    },

    async planos() {
      ativarEm(dia(-367));
      const plano = (quem, valor) => q(`update public.profiles set plan = ${lit(valor)} where user_id = '${quem.id}'`);
      const gil = pessoa('plano', { plano: 'free', criadaHa: 10 });
      rotina(gil, 1, 1, 1);
      dias(gil, dia(-10), dia(-1), [1, 1, 1]);
      const gratis = await estado(gil);
      conferirQue('gratuito acumula XP e nível', gratis.premium === false && gratis.balance === 10 * 60 + 65 && gratis.level === 2, [gratis.premium, gratis.balance, gratis.level]);
      conferirQue('extrato detalhado é Premium', !(await rpc(gil, 'evolution_history', { p_before: null, p_limit: 5 })).ok);
      await rest(gil, `profiles?user_id=eq.${gil.id}`, { metodo: 'PATCH', corpo: { plan: 'premium' } });
      conferirQue('a pessoa não consegue se dar Premium', q(`select plan from public.profiles where user_id = '${gil.id}'`) === 'free');
      plano(gil, 'premium');
      const pago = await estado(gil);
      conferirQue('Premium abre o extrato e mantém o saldo', pago.premium === true && pago.balance === gratis.balance && (await rpc(gil, 'evolution_history', { p_before: null, p_limit: 5 })).dados.length === 5);
      plano(gil, 'free');
      const vencido = await estado(gil);
      conferirQue('Premium vencido: fecha o extrato, mantém saldo e nível', vencido.premium === false && vencido.balance === gratis.balance && vencido.level === gratis.level && !(await rpc(gil, 'evolution_history', { p_before: null, p_limit: 5 })).ok);
      const vita = pessoa('vitalicia', { endereco: 'premium.teste@example.test', plano: 'premium' });
      plano(vita, 'free');
      conferirQue('vitalício continua Premium mesmo se o servidor mandar encerrar', (await estado(vita)).premium === true && (await rpc(vita, 'utime_my_plan')).ok);
    },

    async cron() {
      ativarEm(dia(-367));
      const novo = (apelido) => {
        const quem = pessoa(apelido, { criadaHa: 10 });
        rotina(quem, 1, 1, 1);
        dias(quem, dia(-10), dia(-1), [1, 1, 1]);
        return quem;
      };
      const minuto = (quando) => q(`select cron.alter_job(jobid, schedule := ${lit(quando)}) from cron.job where jobname = 'experience-close-all'`);
      const ligadaAntes = execucoes();
      const ausente = novo('ausente');
      minuto('* * * * *');
      dizer('  agendamento a cada minuto, só durante esta prova');
      conferirQue('três execuções reais do pg_cron', await esperarCron(ligadaAntes.certas + 3), execucoes());
      conferirQue('dez dias pendentes creditados sem abrir o aplicativo', soma(creditos(ausente), 'daily_habits') === 400 && soma(creditos(ausente), 'consistency_bonus') === 65, creditos(ausente).length);
      const antes = historico();
      arquivoSql('PAUSE-PROD-evolucao-xp-CRON.sql');
      await esperar(3000);
      const parado = execucoes();
      const parada = novo('parada');
      await esperar(70000);
      conferirQue('pausado: nenhuma execução em 70 segundos', execucoes().certas === parado.certas && creditos(parada).length === 0);
      q("select cron.alter_job(jobid, active := true) from cron.job where jobname = 'experience-close-all'");
      conferirQue('religado: volta a executar', await esperarCron(parado.certas + 2));
      conferirQue('recupera o período parado', soma(creditos(parada), 'daily_habits') === 400);
      const outros = json(`select count(*) from public.experience_events where user_id <> '${parada.id}'`);
      conferirQue('execuções repetidas não duplicam nada', outros === antes.creditos, [outros, antes.creditos]);
      conferirQue('nenhuma falha no pg_cron', execucoes().falhas === ligadaAntes.falhas, execucoes());
      conferirQue('registro das execuções sem erro', q('select coalesce(sum(failed), 0) from public.experience_runs where started_at > now() - interval \'15 minutes\'') === '0');
      arquivoSql('APPLY-PROD-evolucao-xp-CRON.sql');
      conferirQue('volta ao horário oficial', trabalhos().find((item) => item.nome === 'experience-close-all').quando === '15 * * * *');
      for (const linha of arquivoSql('STATUS-PROD-evolucao-xp-CRON-READ-ONLY.sql').split('\n')) dizer(`    ${linha}`);
    },

    async reversao() {
      const gil = { apelido: 'plano', endereco: email('plano') };
      const antes = historico();
      const saldo = (await estado(gil)).balance;
      arquivoSql('ROLLBACK-PROD-evolucao-xp.sql');
      await esperar(2500);
      conferirQue('reversão: o aplicativo esconde o XP', (await rpc(gil, 'evolution_state')).status === 404);
      conferirQue('reversão: agendamento removido', !trabalhos().some((item) => item.nome === 'experience-close-all'));
      conferirQue('reversão: extrato, selos e níveis intactos', igual(historico(), antes), [historico(), antes]);
      conferirQue('reversão: perfil e hábitos seguem funcionando', (await rest(gil, 'profiles?select=first_name')).dados?.length === 1 && (await rest(gil, 'user_habits?select=id')).dados?.length === 3);
      for (const parte of PARTES) arquivoSql(`APPLY-PROD-evolucao-xp-PARTE-${parte}-de-7.sql`);
      arquivoSql('APPLY-PROD-evolucao-xp-CRON.sql');
      await esperar(2500);
      const volta = await estado(gil);
      conferirQue('reinstalação: mesmo saldo e mesmo histórico', volta.active === true && volta.balance === saldo && igual(historico(), antes), [volta.balance, saldo, historico(), antes]);
      linhasOk(arquivoSql('VERIFY-AFTER-PROD-evolucao-xp-READ-ONLY.sql'), 10);
    },

    async conta() {
      const eva = { id: q(`select id from auth.users where email = ${lit(email('uso'))}`), apelido: 'uso', endereco: email('uso') };
      sessoes.delete('uso');
      const ficha = await entrar(eva);
      const foto = q(`select avatar_path from public.profiles where user_id = '${eva.id}'`);
      conferirQue('apagar a própria foto', (await http('/storage/v1/object/avatars', { metodo: 'DELETE', token: ficha, corpo: { prefixes: [foto] } })).ok);
      const outros = json(`select count(*) from public.experience_events where user_id <> '${eva.id}'`);
      const saida = await rpc(eva, 'delete_own_account', { reason: 'prefer_not', note: null, survey_version: '1' });
      conferirQue('excluir a própria conta com XP', saida.ok, saida.texto.slice(0, 200));
      const restos = q(`select (select count(*) from auth.users where id = '${eva.id}') + (select count(*) from public.profiles where user_id = '${eva.id}')
        + (select count(*) from public.user_experience where user_id = '${eva.id}') + (select count(*) from public.experience_events where user_id = '${eva.id}')
        + (select count(*) from public.user_level_history where user_id = '${eva.id}') + (select count(*) from public.user_contract_seals where user_id = '${eva.id}')`);
      conferirQue('nenhum dado de XP da conta excluída', restos === '0', restos);
      conferirQue('XP das outras pessoas intacto', json('select count(*) from public.experience_events') === outros);
      sessoes.delete('uso');
      conferirQue('a conta excluída não entra mais', !(await http('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email: eva.endereco, password: acesso.senhaDasPessoas } })).ok);
    },

    async demonstracao() {
      apagar("email like 'xp-%@example.test' or email like 'demo%@example.test'");
      sessoes.clear();
      ativarEm(dia(-150));
      const elenco = [
        ['Rafael Monteiro', 'metime', 'premium', 5850], ['Helena Duarte', 'womantime', 'premium', 1700], ['Bruno Tavares', 'metime', 'premium', 12600],
        ['Lívia Campos', 'womantime', 'premium', 800], ['Otávio Reis', 'metime', 'premium', 61000], ['Maria Eduarda Vasconcelos', 'womantime', 'premium', 35500], ['Caio Nunes', 'metime', 'free', 3100],
      ].map(([nome, jornada, plano, xp], indice) => ({ ...pessoa(`demo${indice + 1}`, { nome, jornada, plano, endereco: `demo${indice + 1}@example.test`, criadaHa: 200 }), plano, xp, ordem: indice + 1 }));
      for (const quem of elenco) {
        q(`insert into public.habit_routines (user_id, personalized) values ('${quem.id}', true);
          insert into public.user_habits (user_id, custom_label, period, pillar, sort_order, relevance, minutes)
          select '${quem.id}', l, p, k, o, r, m from (values ('Treino de força','manha','corpo',1,'alta',45), ('Almoço equilibrado','tarde','corpo',2,'media',30), ('Alongamento','noite','corpo',3,'baixa',10),
            ('Estudar inglês','manha','mente',4,'alta',30), ('Planejar o dia','manha','mente',5,'media',10), ('Leitura','noite','mente',6,'baixa',20),
            ('Meditação','manha','espirito',7,'alta',10), ('Conversa em família','tarde','espirito',8,'media',20), ('Diário de gratidão','noite','espirito',9,'baixa',5)) t(l, p, k, o, r, m);
          select public.experience_reconcile_user('${quem.id}', now());`);
      }
      const [rafael, helena, , , otavio] = elenco;
      let inicio = -150;
      for (const duracao of [7, 7, 14, 21, 28]) {
        contrato(otavio, duracao, dia(inicio), dia(inicio + duracao - 1));
        inicio += duracao + 1;
        q('select public.settle_challenge_contracts(now())');
      }
      contrato(rafael, 7, dia(-20), dia(-14));
      q('select public.settle_challenge_contracts(now())');
      contrato(rafael, 7, dia(-6), dia(-1));
      for (const quem of elenco) {
        q(`select public.experience_reconcile_user('${quem.id}', now())`);
        let falta = quem.xp - Number(q(`select balance from public.user_experience where user_id = '${quem.id}'`));
        // Só valores que existem na tabela de constância: um crédito "90 dias" com outro valor confunde quem confere.
        for (const [marco, xp] of [[365, 5000], [180, 2000], [90, 1000], [60, 500], [30, 250], [21, 150], [14, 100], [7, 50], [3, 15]]) {
          for (let vez = 1; falta >= xp; vez += 1, falta -= xp) {
            q(`select public.experience_grant('${quem.id}', 'consistency_bonus', 'demo:${marco}:${vez}', ${xp}, ${lit(dia(-1))}, null, null, now(), now(), gen_random_uuid(), '{"days": ${marco}}')`);
          }
        }
      }
      q(`set session_replication_role = replica;
        insert into public.habit_day_logs (user_id, user_habit_id, occurred_on, completed)
        select h.user_id, h.id, g::date, (('x' || substr(md5(h.id::text || g::text), 1, 4))::bit(16)::int % 100) < 82
        from public.user_habits h join auth.users u on u.id = h.user_id and u.email like 'demo%', generate_series(date ${lit(dia(-24))}, date ${lit(dia(-1))}, interval '1 day') g;
        insert into public.habit_day_logs (user_id, user_habit_id, occurred_on, completed)
        select h.user_id, h.id, ${lit(hoje())}, h.sort_order <= 6 from public.user_habits h join auth.users u on u.id = h.user_id and u.email like 'demo%';
        insert into public.circle_memberships (user_id, joined_at) select id, now() - interval '60 days' from auth.users where email like 'demo%' and email <> 'demo7@example.test';
        insert into public.circle_events (user_id, user_habit_id, occurred_on, relevance, recorded_at)
        select l.user_id, l.user_habit_id, l.occurred_on, h.relevance, l.occurred_on + time '15:00'
        from public.habit_day_logs l join public.user_habits h on h.id = l.user_habit_id join auth.users u on u.id = l.user_id
        where l.completed and u.email like 'demo%' and u.email <> 'demo7@example.test' and h.sort_order <= 10 - substr(u.email, 5, 1)::int;
        update public.profiles p set public_handle = split_part(u.email, '@', 1) from auth.users u where u.id = p.user_id and u.email like 'demo%';
        insert into public.circle_friends (owner_id, friend_id) values ('${rafael.id}', '${helena.id}'), ('${helena.id}', '${rafael.id}');`);
      for (const quem of elenco) visto(quem);
      const atual = await estado(rafael);
      conferirQue('sete pessoas fictícias prontas para o preview', Number(q("select count(*) from auth.users where email like 'demo%@example.test'")) === 7 && atual.active === true, atual.balance);
      dizer('  entrar no preview com demo1@example.test até demo7@example.test e a senha guardada em STAGING_TEST_PASSWORD');
    },
  };
}
