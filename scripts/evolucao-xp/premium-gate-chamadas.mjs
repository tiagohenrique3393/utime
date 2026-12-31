/**
 * O que o cliente alcança e o que cada plano pode. Uma lista só para o teste local
 * (premium-gate.test.ts) e para a API do projeto de teste (premium-gate-rest.mjs).
 */
const PREMIUM = /função Premium/;

export const compromissos = ['corpo', 'mente', 'espirito'].map((pillar) => ({ pillar, text: `Meta de ${pillar}`, frequency: { kind: 'daily' } }));

/**
 * [função, argumentos, erro de regra aceito para quem é Premium, resposta de quem é gratuito quando não é erro]
 * A ordem importa: o contrato é assinado, usado e encerrado.
 */
export function chamadas({ outro, contrato, semana, chave }) {
  return [
    ['challenge_state', {}, null, (dados) => JSON.stringify(dados) === '{"plan":"free"}'],
    ['challenge_sign', { client_key: chave, duration_days: 7, commitments: compromissos, signature_mode: 'typed', signature_text: 'Pessoa Teste', signature_strokes: null, accepted: true }],
    ['challenge_contract', { contract_id: contrato }],
    ['challenge_checkin', { contract_id: contrato, pillar: 'corpo' }],
    ['challenge_acknowledge', { contract_id: contrato }],
    ['challenge_replace', { contract_id: contrato }],
    ['circle_enroll', {}, /circle requirements missing/],
    ['circle_state', {}],
    ['circle_board', { period_kind: 'semana', period_start: semana, scope: 'todos' }],
    ['circle_trajectory', { period_kind: 'semana', period_start: semana, scope: 'todos' }],
    ['circle_rank_as_of', { period_kind: 'semana', period_start: semana, as_of: semana, scope: 'todos' }],
    ['circle_history', { kind: 'semana' }],
    ['circle_friend_faces', {}],
    ['circle_avatars', { ids: [outro] }],
    ['circle_decline_friend', { friend_id: outro }, /friend request missing/],
    ['circle_leave', {}],
    ['profile_public', { target: outro }],
    ['evolution_public_levels', { ids: [outro] }],
    ['evolution_history', {}],
    ['evolution_seals', {}],
    ['evolution_weekly_bonus', {}],
    ['evolution_state', {}, null, (dados) => dados.active === true && dados.premium === false && dados.sealCounts === null && dados.pending.seals.length === 0],
    ['evolution_period', { p_start: semana, p_end: somar(semana, 6) }, null, (dados) => dados.complete === false && dados.total === null && Object.keys(dados.categories).every((nome) => nome === 'daily_balance')],
  ];
}

export function somar(data, dias) {
  return new Date(Date.parse(`${data}T00:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);
}

/** Abertas a qualquer pessoa com sessão, de propósito. */
export const ABERTAS = [
  'challenge_sao_paulo_date', 'circle_date_frozen', 'circle_day_points', 'circle_ensure_handle', 'circle_habit_counts', 'circle_period_end',
  'circle_period_start', 'circle_ranking_habit', 'circle_today', 'delete_own_account', 'evolution_mark_seen', 'profile_handle_status',
  'profile_set_bio', 'profile_set_handle', 'utime_current_civil_date', 'utime_my_plan',
];

/**
 * Sem trava de Premium na base do repositório, anteriores ao XP. A tela bloqueia, o banco não.
 * As de amizade ainda exigem participar do círculo ou ter um convite, o que só o Premium inicia.
 * Se o banco oficial tiver a trava, a comparação do diagnóstico ("QUEM CHAMA") mostra.
 */
export const SEM_TRAVA_NO_REPOSITORIO = ['circle_accept_friend', 'circle_add_friend', 'circle_remove_friend', 'circle_search', 'utime_ranking'];

export function resultado({ erro, dados }, [nome, , regra, gratuito]) {
  return {
    recusada: erro ? PREMIUM.test(erro) : Boolean(gratuito?.(dados)),
    aceita: erro ? Boolean(regra?.test(erro)) : !gratuito || !gratuito(dados),
    detalhe: `${nome}: ${erro ? String(erro).split('\n')[0] : JSON.stringify(dados)?.slice(0, 160)}`,
  };
}
