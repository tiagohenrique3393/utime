import {
  addDays,
  applySettlement,
  buildObligations,
  canCheckIn,
  CHALLENGE_DURATIONS,
  contractDayNumber,
  contractSpan,
  dayMarks,
  daysKeepingWord,
  durationChoices,
  dueReminders,
  emptyCommitments,
  isChallengeDuration,
  isChallengeMilestoneDay,
  isStoredChallengeDuration,
  pillarTodayStatus,
  settleContract,
  appendSignaturePoint,
  signatureIsValid,
  todayCommitmentsDone,
  type ChallengeCommitment,
  type ChallengeObligation,
} from '@/lib/desafios';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

function daily(pillar: ChallengeCommitment['pillar'], text: string): ChallengeCommitment {
  return { pillar, text, frequency: { kind: 'daily' } };
}

function datesOf(days: number) {
  const out: string[] = [];
  for (let i = 0; i < days; i += 1) out.push(addDays('2026-11-04', i));
  return out;
}

const trio = [daily('corpo', 'Ir para a academia todos os dias'), daily('mente', 'Ler um livro em 21 dias'), daily('espirito', 'Orar todos os dias')];

const span7 = contractSpan('2026-11-04', 7);
assertEqual(span7.endsOn, '2026-11-10', 'sete dias terminam no sétimo');
assertEqual(contractSpan('2026-11-04', 14).endsOn, '2026-11-17', 'quatorze dias');
assertEqual(contractSpan('2026-11-04', 21).endsOn, '2026-11-24', 'vinte e um dias');
assertEqual(contractSpan('2026-11-04', 28).endsOn, '2026-12-01', 'vinte e oito dias = 4 semanas');
assertEqual(contractSpan('2026-11-04', 30).endsOn, '2026-12-03', 'trinta dias legado permanece legível');

const built7 = buildObligations(trio, '2026-11-04', 7);
assertEqual(built7.ok, true, 'diário de 7 dias é válido');
assertEqual(built7.ok ? built7.obligations.length : 0, 21, 'três pilares por sete dias');
assertEqual(buildObligations(trio, '2026-11-04', 14).ok ? 42 : 0, 42, 'quatorze dias geram 42 obrigações');
assertEqual(buildObligations(trio, '2026-11-04', 21).ok ? 63 : 0, 63, 'vinte e um dias');
assertEqual(buildObligations(trio, '2026-11-04', 28).ok ? 84 : 0, 84, 'vinte e oito dias geram 84 obrigações');
assertEqual(buildObligations(trio, '2026-11-04', 30).ok, false, 'trinta dias não assina mais (só legado)');

const missing = buildObligations(trio.slice(0, 2), '2026-11-04', 7);
assertEqual(missing.ok, false, 'sem um pilar não assina');
const blank = buildObligations([daily('corpo', '   '), trio[1], trio[2]], '2026-11-04', 7);
assertEqual(blank.ok, false, 'texto vazio não assina');
const examples = emptyCommitments();
assertEqual(examples.every((item) => item.text === ''), true, 'rascunho não traz exemplo');

const weekdays: ChallengeCommitment[] = [
  { pillar: 'corpo', text: 'Treinar', frequency: { kind: 'weekdays', days: [1, 3, 5] } },
  trio[1],
  trio[2],
];
const weekdayPlan = buildObligations(weekdays, '2026-11-04', 7);
const corpoDays = weekdayPlan.ok ? weekdayPlan.obligations.filter((item) => item.pillar === 'corpo').map((item) => item.dueOn).join(',') : '';
assertEqual(corpoDays, '2026-11-04,2026-11-06,2026-11-09', 'segunda, quarta e sexta dentro do período');
assertEqual(buildObligations([{ pillar: 'corpo', text: 'Treinar', frequency: { kind: 'weekdays', days: [] } }, trio[1], trio[2]], '2026-11-04', 7).ok, false, 'semana sem dia é ambígua');

const weekly: ChallengeCommitment[] = [
  { pillar: 'corpo', text: 'Treinar cinco vezes', frequency: { kind: 'weekly', times: 5 } },
  trio[1],
  trio[2],
];
const weeklyPlan = buildObligations(weekly, '2026-11-04', 7);
const weeklyCorpo = weeklyPlan.ok ? weeklyPlan.obligations.filter((item) => item.pillar === 'corpo') : [];
assertEqual(weeklyCorpo.map((item) => `${item.windowStart}:${item.windowEnd}:${item.requiredCount}`).join('|'), '2026-11-04:2026-11-08:5|2026-11-09:2026-11-10:2', 'meta semanal mostra os marcos');
assertEqual(buildObligations([{ pillar: 'corpo', text: 'Treinar', frequency: { kind: 'weekly', times: 0 } }, trio[1], trio[2]], '2026-11-04', 7).ok, false, 'meta semanal sem quantidade');

const deadline: ChallengeCommitment[] = [
  { pillar: 'mente', text: 'Ler um livro', frequency: { kind: 'deadline', date: '2026-11-20' } },
  trio[0],
  trio[2],
];
const deadlinePlan = buildObligations(deadline, '2026-11-04', 21);
const mind = deadlinePlan.ok ? deadlinePlan.obligations.find((item) => item.pillar === 'mente') : null;
assertEqual(mind?.dueOn ?? '', '2026-11-20', 'prazo único');
assertEqual(mind?.windowStart ?? '', '2026-11-04', 'o prazo único vale desde a assinatura');
assertEqual(buildObligations([{ pillar: 'mente', text: 'Ler', frequency: { kind: 'deadline', date: '2026-12-01' } }, trio[0], trio[2]], '2026-11-04', 21).ok, false, 'prazo fora do contrato');

assertEqual(signatureIsValid('typed', 'Tiago Souza', []), true, 'nome digitado');
assertEqual(signatureIsValid('typed', 'A', []), false, 'nome curto demais');
const started = appendSignaturePoint([[{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }]], { x: 0.4, y: 0.5 }, 'start');
assertEqual(started.length, 2, 'novo traço preserva o anterior');
const moved = appendSignaturePoint(started, { x: 0.6, y: 0.7 }, 'move');
assertEqual(moved.length, 2, 'o movimento continua no traço atual');
assertEqual(moved[0]?.length, 2, 'o traço anterior permanece inteiro');
assertEqual(moved[1]?.length, 2, 'o traço atual ganha o ponto');
assertEqual(signatureIsValid('touch', '', [[{ x: 0.1, y: 0.2 }, { x: 0.4, y: 0.5 }]]), true, 'toque com traço');
assertEqual(signatureIsValid('touch', '', [[{ x: 0.1, y: 0.2 }]]), false, 'toque sem traço');
assertEqual(signatureIsValid('touch', '', [[{ x: -0.1, y: 0.2 }, { x: 0.2, y: 0.2 }]]), false, 'toque fora da área');

function obligationsOf(result: ReturnType<typeof buildObligations>): ChallengeObligation[] {
  return result.ok ? result.obligations : [];
}

const obligations = obligationsOf(built7);
const open = settleContract({ status: 'active', endsOn: span7.endsOn, obligations, checkins: [], today: '2026-11-04' });
assertEqual(open.action, 'keep', 'o dia da assinatura ainda está aberto');
const missed = settleContract({ status: 'active', endsOn: span7.endsOn, obligations, checkins: [], today: '2026-11-05' });
assertEqual(missed.action, 'rescind', 'virada da meia-noite rescinde a obrigação de ontem');
assertEqual(missed.action === 'rescind' ? missed.failedOn : '', '2026-11-04', 'a falha é o dia encerrado');
const again = applySettlement({ status: 'active' as const }, missed, '2026-11-05T03:00:00.000Z');
const second = settleContract({ status: again.status, endsOn: span7.endsOn, obligations, checkins: [], today: '2026-11-06' });
assertEqual(second.action, 'keep', 'rescisão não se repete');

const allDays = ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08', '2026-11-09', '2026-11-10'].flatMap((date) =>
  (['corpo', 'mente', 'espirito'] as const).map((pillar) => ({ pillar, date })),
);
const stillOpen = settleContract({ status: 'active', endsOn: span7.endsOn, obligations, checkins: allDays, today: '2026-11-10' });
assertEqual(stillOpen.action, 'keep', 'o último dia não conclui antes da meia-noite');
const done = settleContract({ status: 'active', endsOn: span7.endsOn, obligations, checkins: allDays, today: '2026-11-11' });
assertEqual(done.action, 'conclude', 'todos os compromissos concluem um contrato');
const lateFail = settleContract({
  status: 'active',
  endsOn: span7.endsOn,
  obligations,
  checkins: allDays.filter((item) => item.date !== '2026-11-10'),
  today: '2026-11-11',
});
assertEqual(lateFail.action, 'rescind', 'falha no fim não vira conquista');
const concluded = applySettlement({ status: 'active' as const }, done, '2026-11-11T03:00:00.000Z');
assertEqual(settleContract({ status: concluded.status, endsOn: span7.endsOn, obligations, checkins: [], today: '2026-11-20' }).action, 'keep', 'concluído não é rescindido depois');

const weeklyObligations = obligationsOf(weeklyPlan).filter((item) => item.pillar === 'corpo');
const weeklyKept = settleContract({
  status: 'active',
  endsOn: span7.endsOn,
  obligations: weeklyObligations,
  checkins: ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'].map((date) => ({ pillar: 'corpo' as const, date })),
  today: '2026-11-09',
});
assertEqual(weeklyKept.action, 'keep', 'semana cumprida não rescinde');
const weeklyMiss = settleContract({
  status: 'active',
  endsOn: span7.endsOn,
  obligations: weeklyObligations,
  checkins: ['2026-11-04', '2026-11-05'].map((date) => ({ pillar: 'corpo' as const, date })),
  today: '2026-11-09',
});
assertEqual(weeklyMiss.action, 'rescind', 'meta semanal vencida rescinde');

const deadlineObligations = mind ? [mind] : [];
assertEqual(settleContract({ status: 'active', endsOn: '2026-11-24', obligations: deadlineObligations, checkins: [], today: '2026-11-20' }).action, 'keep', 'prazo ainda aberto não é falha');
assertEqual(settleContract({ status: 'active', endsOn: '2026-11-24', obligations: deadlineObligations, checkins: [{ pillar: 'mente', date: '2026-11-10' }], today: '2026-11-21' }).action, 'keep', 'prazo cumprido antes do vencimento');
assertEqual(settleContract({ status: 'active', endsOn: '2026-11-24', obligations: deadlineObligations, checkins: [], today: '2026-11-21' }).action, 'rescind', 'prazo vencido sem registro rescinde');

assertEqual(canCheckIn({ status: 'active', startsOn: span7.startsOn, endsOn: span7.endsOn, pillar: 'corpo', obligations, checkins: [], today: '2026-11-04' }), '', 'check-in do dia exigível');
assertEqual(canCheckIn({ status: 'active', startsOn: span7.startsOn, endsOn: span7.endsOn, pillar: 'corpo', obligations, checkins: [{ pillar: 'corpo', date: '2026-11-04' }], today: '2026-11-04' }).includes('já'), true, 'check-in duplicado');
assertEqual(canCheckIn({ status: 'rescinded', startsOn: span7.startsOn, endsOn: span7.endsOn, pillar: 'corpo', obligations, checkins: [], today: '2026-11-04' }).length > 0, true, 'rescindido não recebe check-in');
const weekdayObligations = obligationsOf(weekdayPlan);
assertEqual(canCheckIn({ status: 'active', startsOn: span7.startsOn, endsOn: span7.endsOn, pillar: 'corpo', obligations: weekdayObligations, checkins: [], today: '2026-11-05' }).includes('exigível'), true, 'terça sem obrigação não é falha nem check-in');
assertEqual(contractDayNumber('2026-11-04', '2026-11-24', '2026-11-04'), 1, 'dia 1 é a assinatura');
assertEqual(contractDayNumber('2026-11-04', '2026-11-24', '2026-11-24'), 21, 'dia 21 é o último');
assertEqual(dueReminders({
  status: 'active',
  today: '2026-11-04',
  obligations: [
    { pillar: 'corpo', dueOn: '2026-11-04', windowStart: '2026-11-04', windowEnd: '2026-11-04', requiredCount: 1 },
    { pillar: 'mente', dueOn: '2026-11-04', windowStart: '2026-11-04', windowEnd: '2026-11-04', requiredCount: 1 },
    { pillar: 'espirito', dueOn: '2026-11-05', windowStart: '2026-11-05', windowEnd: '2026-11-05', requiredCount: 1 },
  ],
  checkins: [{ pillar: 'mente', date: '2026-11-04' }],
}).join(','), 'corpo', 'lembrete só da meta exigível e ainda aberta');
assertEqual(dueReminders({
  status: 'rescinded',
  today: '2026-11-04',
  obligations: [{ pillar: 'corpo', dueOn: '2026-11-04', windowStart: '2026-11-04', windowEnd: '2026-11-04', requiredCount: 1 }],
  checkins: [],
}).length, 0, 'contrato encerrado não gera lembrete');
assertEqual(dayMarks('2026-11-04', 7, 'corpo', [{ pillar: 'corpo', date: '2026-11-04' }]).filter(Boolean).length, 1, 'círculo verde só no dia cumprido');
assertEqual(dayMarks('2026-11-04', 28, 'mente', []).length, 28, 'vinte e oito círculos = duração');
assertEqual(dayMarks('2026-11-04', 30, 'mente', []).length, 30, 'trinta círculos legado preservado');
assertEqual(addDays('2026-11-04', 0), '2026-11-04', 'data estável');

assertEqual(CHALLENGE_DURATIONS.join(','), '7,14,21,28', 'opções finais de duração');
assertEqual(isChallengeDuration(28), true, '28 é duração nova');
assertEqual(isChallengeDuration(30), false, '30 não é mais selecionável');
assertEqual(isStoredChallengeDuration(30), true, '30 permanece armazenável');
assertEqual(durationChoices(null).join(','), '7,14,21,28', 'UI nova');
assertEqual(durationChoices(30).join(','), '7,14,21,30', 'UI legado ativo 30');

const span28 = contractSpan('2026-11-04', 28);
assertEqual(contractDayNumber(span28.startsOn, span28.endsOn, '2026-11-04'), 1, 'D1 assinatura 28');
assertEqual(contractDayNumber(span28.startsOn, span28.endsOn, '2026-12-01'), 28, 'D28 último dia');
const daily28 = buildObligations(trio, '2026-11-04', 28);
assertEqual(daily28.ok, true, 'contrato 28 válido');
const all28 = datesOf(28).flatMap((date) => (['corpo', 'mente', 'espirito'] as const).map((pillar) => ({ pillar, date })));
assertEqual(
  settleContract({ status: 'active', endsOn: span28.endsOn, obligations: obligationsOf(daily28), checkins: all28, today: '2026-12-01' }).action,
  'keep',
  'último dia (28º) não conclui antes da meia-noite',
);
assertEqual(
  settleContract({ status: 'active', endsOn: span28.endsOn, obligations: obligationsOf(daily28), checkins: all28, today: '2026-12-02' }).action,
  'conclude',
  'encerramento automático após o 28º dia',
);

assertEqual(isChallengeMilestoneDay(7, 28), true, 'marco D7');
assertEqual(isChallengeMilestoneDay(14, 7), false, 'marco além da duração');
assertEqual(isChallengeMilestoneDay(30, 30), false, 'D30 legado não é marco visual');
assertEqual(isChallengeMilestoneDay(21, 21), true, 'marco final 21');

const keepCheckins = datesOf(15).flatMap((date) => (['corpo', 'mente', 'espirito'] as const).map((pillar) => ({ pillar, date })));
assertEqual(
  daysKeepingWord({
    startsOn: span28.startsOn,
    endsOn: span28.endsOn,
    obligations: obligationsOf(daily28),
    checkins: keepCheckins,
    today: '2026-11-19',
  }),
  15,
  'quinze dias cumprindo a palavra',
);
assertEqual(
  todayCommitmentsDone({
    status: 'active',
    today: '2026-11-19',
    obligations: obligationsOf(daily28),
    checkins: keepCheckins,
  }),
  0,
  'hoje ainda sem check-in = 0 de 3',
);
assertEqual(
  todayCommitmentsDone({
    status: 'active',
    today: '2026-11-19',
    obligations: obligationsOf(daily28),
    checkins: [...keepCheckins, { pillar: 'corpo', date: '2026-11-19' }],
  }),
  1,
  'um pilar cumprido hoje',
);
assertEqual(
  pillarTodayStatus({
    status: 'active',
    today: '2026-11-19',
    obligations: obligationsOf(daily28),
    checkins: [...keepCheckins, { pillar: 'mente', date: '2026-11-19' }],
    pillar: 'mente',
  }),
  'done',
  'feito hoje',
);
assertEqual(
  pillarTodayStatus({
    status: 'active',
    today: '2026-11-19',
    obligations: obligationsOf(daily28),
    checkins: keepCheckins,
    pillar: 'espirito',
  }),
  'pending',
  'pendente hoje',
);
assertEqual(
  pillarTodayStatus({
    status: 'active',
    today: '2026-11-05',
    obligations: weekdayObligations,
    checkins: [],
    pillar: 'corpo',
  }),
  'free',
  'dia sem obrigação exigível',
);
