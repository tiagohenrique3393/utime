import { exactDailyPercent } from '@/lib/habit-day';
import { progressReport, type HabitLog } from '@/lib/progress-view';
import {
  cumulativeAverage,
  cumulativeContribution,
  currentPeriodDates,
  monthCalendarWeeks,
  moodAverage,
  previousPeriodDates,
  sleepAverage,
  wellbeingSeries,
} from '@/lib/progress-wellbeing';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assert(condition: boolean, label: string) {
  if (!condition) {
    throw new Error(label);
  }
}

function assertClose(actual: number | null, expected: number, label: string) {
  if (actual == null || Math.abs(actual - expected) > 0.01) {
    throw new Error(`${label}: expected ${expected}, got ${String(actual)}`);
  }
}

const sleep = [
  { localDate: '2026-11-26', score: 70, hours: 7, quality: 6 },
  { localDate: '2026-11-27', score: 90, hours: 8, quality: 10 },
];
const mood = [
  { localDate: '2026-11-27', period: 'manha' as const, score: 80, level: 8 },
  { localDate: '2026-11-27', period: 'tarde' as const, score: 100, level: 10 },
];

assertEqual(sleepAverage(['2026-11-27'], sleep), 90, 'sono dia');
assertEqual(moodAverage(['2026-11-27'], mood), 90, 'humor média períodos');
assertEqual(moodAverage(['2026-11-26'], mood), null, 'sem humor não vira 0');

// Helper de média por intervalo (não ÷ N do período inteiro).
const contribOf = (key: string) => ({ '2026-11-23': 40, '2026-11-27': 36.36 }[key] ?? null);
assertEqual(
  cumulativeAverage(['2026-11-23'], contribOf),
  40,
  '1º dia = % real do dia (não 40/N)',
);
assertEqual(
  cumulativeAverage(['2026-11-23', '2026-11-27'], contribOf),
  38.18,
  'média só dos dias com registro',
);
assertEqual(
  cumulativeAverage(['2026-11-23', '2026-11-24'], contribOf),
  40,
  'dia sem registro fora da média',
);
assertEqual(cumulativeAverage(['2026-11-22'], contribOf), null, 'antes do 1º registro = null');

// Fórmula antiga (÷ N do período) documentada para contraste — não usada no gráfico.
assertEqual(
  cumulativeContribution(['2026-11-23'], ['2026-11-23', '2026-11-27'], contribOf),
  20,
  'fórmula antiga: 1º dia = contribuição/N',
);

const series = wellbeingSeries({
  today: '2026-11-27',
  period: 'dia',
  sleep,
  mood,
  habits: [{ key: '2026-11-27', label: 'Hoje', value: 36.36 }],
});
assertEqual(series.labels, ['00h', '06h', '12h', '18h', '23:59'], 'eixo dia');
assertEqual(series.lineStyle, 'curve', 'dia com curva suave (padrão visual da semana)');
assertEqual(series.sleepScore, 90, 'sono score');
assertEqual(series.moodScore, 90, 'humor score');
assert(series.timed?.sleep?.[0]?.value === 90, 'sono timed');
assert(series.timed?.mood?.length === 2, 'humor timed slots');
assertEqual(series.timed?.habits?.[0], { fraction: 0, value: 0 }, 'hábitos começam em 0');
assertEqual(series.timed!.mood![0].fraction, 6 / 24, 'humor manhã em 06h');
assertEqual(series.timed!.sleep![0].fraction, 7 / 24, 'sono ~07h');
assert(series.timed!.mood![0].fraction < series.timed!.mood![1].fraction, 'humor cronológico');
assertEqual(series.timed!.mood![0].value, 80, 'humor manhã real');
assertEqual(series.timed!.mood![1].value, 90, 'ponta humor = score do card');
assertEqual(series.moodScore, 90, 'card humor');
assertEqual(series.timed!.sleep![0].value, series.sleepScore, 'ponta sono = card');

const shuffledMood = wellbeingSeries({
  today: '2026-11-27',
  period: 'dia',
  sleep: [],
  mood: [
    { localDate: '2026-11-27', period: 'noite' as const, score: 70, level: 7 },
    { localDate: '2026-11-27', period: 'manha' as const, score: 90, level: 9 },
    { localDate: '2026-11-27', period: 'tarde' as const, score: 80, level: 8 },
  ],
  habits: [{ key: '2026-11-27', label: 'Hoje', value: 0 }],
});
assertEqual(
  shuffledMood.timed!.mood!.map((row) => row.fraction),
  [6 / 24, 15 / 24, 21 / 24],
  'humor sempre manhã→tarde→noite',
);
assertEqual(shuffledMood.timed!.mood![2].value, shuffledMood.moodScore, 'ponta = card após shuffle');

const steppedDay = wellbeingSeries({
  today: '2026-11-27',
  period: 'dia',
  sleep: [],
  mood: [],
  habits: [{ key: '2026-11-27', label: 'Hoje', value: 50 }],
  dayPlanned: 4,
  dayCompletedIds: ['a', 'b'],
  dayEvents: [
    { habitId: 'a', completed: true, recordedAt: '2026-11-27T09:00:00.000Z' },
    { habitId: 'b', completed: true, recordedAt: '2026-11-27T15:00:00.000Z' },
  ],
  now: new Date('2026-11-27T18:00:00.000Z'),
});
assertEqual(steppedDay.timed?.habits?.[0]?.value, 0, 'step 0');
assertEqual(steppedDay.timed?.habits?.[steppedDay.timed.habits.length - 1]?.value, 50, 'step = anel');
assert(steppedDay.timed!.habits.length >= 3, 'vários degraus');

const week = wellbeingSeries({
  today: '2026-11-27',
  period: 'semana',
  sleep,
  mood,
  habits: [
    { key: '2026-11-23', label: 'Seg', value: 40 },
    { key: '2026-11-27', label: 'Sex', value: 36.36 },
  ],
});
assertEqual(week.labels.length, 7, 'semana 7 dias');
assertEqual(week.labels[0], 'SEG', 'semana começa segunda');
assertEqual(week.labels[6], 'DOM', 'semana termina domingo');
assertEqual(week.lineStyle, 'curve', 'semana curva');
// Ponto = % individual do dia; card = média consolidada do período.
assertEqual(week.habit[0], 40, 'semana SEG = % individual do dia');
assertEqual(week.habit[4], 36.36, 'semana SEX = % individual do dia');
assertEqual(week.habit[5], null, 'semana SÁB futuro');
assertEqual(week.habit[6], null, 'semana DOM futuro');
assertEqual(week.habitScore, 38.18, 'semana hábitos oficiais intactos');
assert(week.habit[4] !== week.habitScore, 'ponta individual pode ≠ card');
assertEqual(week.sleepScore, 80, 'semana sono média (70+90)/2');
assertEqual(week.moodScore, 90, 'semana humor só dia com registro');
assertEqual(week.habit[1], null, 'terça sem dado ≠ 0 e não carrega SEG');
assertEqual(week.sleep[0], null, 'SEG sem sono ≠ 0');
assertEqual(week.sleep[3], 70, 'QUI sono = % individual do dia');
assertEqual(week.sleep[4], 90, 'SEX sono = % individual do dia');
assertEqual(week.mood[4], 90, 'SEX humor = média do dia');
assertEqual(week.mood[3], null, 'QUI sem humor ≠ 0');

const year = wellbeingSeries({
  today: '2026-11-27',
  period: 'ano',
  sleep,
  mood,
  habits: [
    { key: '2026-11-26', label: '26', value: 60 },
    { key: '2026-11-27', label: '27', value: 80 },
  ],
});
assertEqual(year.labels.length, 12, 'ano 12 meses');
assertEqual(year.labels[0], 'Jan', 'jan');
assertEqual(year.labels[9], 'Out', 'outubro presente nos labels');
assertEqual(year.labels[11], 'Dez', 'dez');
assertEqual(year.habit[11], null, 'dezembro futuro sem dado');
assertEqual(year.habit[0], null, 'jan sem registro ≠ 0');
assertEqual(year.habit[10], 70, 'nov = média individual do mês (60+80)/2');
assertEqual(year.habit[10], year.habitScore, 'nov = único mês com dados → igual card');
assertEqual(year.sleep[10], 80, 'nov sono = média do mês');
assertEqual(year.mood[10], 90, 'nov humor = média do mês');
assertEqual(year.sleepScore, 80, 'ano sono card');
assertEqual(year.moodScore, 90, 'ano humor card');
assertEqual(
  year.labels,
  ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  'eixo ano com os 12 meses',
);

const weeks = monthCalendarWeeks('2026-11-27');
assertEqual(weeks.length, 4, 'mês exatamente 4 divisões');
assertEqual(
  weeks.map((bucket) => bucket.label),
  ['1ª SEM', '2ª SEM', '3ª SEM', '4ª SEM'],
  'rótulos 1–4ª SEM',
);
assertEqual(weeks[0]?.dates[0], '2026-11-01', '1ª SEM começa no dia 1');
assertEqual(weeks[1]?.dates[0], '2026-11-08', '2ª SEM dia 8');
assertEqual(weeks[2]?.dates[0], '2026-11-15', '3ª SEM dia 15');
assertEqual(weeks[3]?.dates[0], '2026-11-22', '4ª SEM dia 22');
assert(weeks[3]!.dates.includes('2026-11-27'), '4ª SEM inclui dia 27');
assert(!weeks[3]!.dates.includes('2026-11-28'), 'não inclui futuro após hoje');

const fullMonth = monthCalendarWeeks('2026-11-30');
assertEqual(fullMonth.length, 4, 'novembro completo 4 buckets');
assertEqual(fullMonth[3]?.dates[fullMonth[3]!.dates.length - 1], '2026-11-30', '4ª SEM até dia 30');
const feb = monthCalendarWeeks('2026-02-28');
assertEqual(feb.length, 4, 'fevereiro 4 buckets');
assertEqual(feb[3]?.dates[feb[3]!.dates.length - 1], '2026-02-28', 'fev até 28');

assertEqual(previousPeriodDates('2026-11-27', 'dia'), ['2026-11-26'], 'ontem');
assertEqual(currentPeriodDates('2026-11-27', 'dia'), ['2026-11-27'], 'hoje');

const monthSeries = wellbeingSeries({
  today: '2026-11-30',
  period: 'mes',
  sleep: [
    { localDate: '2026-11-05', score: 50 },
    { localDate: '2026-11-12', score: 70 },
    { localDate: '2026-11-20', score: 80 },
    { localDate: '2026-11-30', score: 90 },
  ],
  mood: [
    { localDate: '2026-11-05', period: 'manha' as const, score: 40 },
    { localDate: '2026-11-30', period: 'manha' as const, score: 60 },
  ],
  habits: [
    { key: '2026-11-03', label: '3', value: 50 },
    { key: '2026-11-10', label: '10', value: 70 },
    { key: '2026-11-18', label: '18', value: 80 },
    { key: '2026-11-29', label: '29', value: 90 },
  ],
});
assertEqual(monthSeries.labels, ['1ª SEM', '2ª SEM', '3ª SEM', '4ª SEM'], 'mês rótulos');
// Cada bucket = % individual daquela semana do mês.
assertEqual(monthSeries.habit[0], 50, '1ª SEM = 50 individual');
assertEqual(monthSeries.habit[1], 70, '2ª SEM = 70 individual');
assertEqual(monthSeries.habit[2], 80, '3ª SEM = 80 individual');
assertEqual(monthSeries.habit[3], 90, '4ª SEM = 90 individual');
assertEqual(monthSeries.habitScore, 72.5, 'mês hábitos oficiais intactos');
assert(monthSeries.habit[3] !== monthSeries.habitScore, '4ª SEM individual ≠ card');
assertEqual(monthSeries.sleep[0], 50, '1ª SEM sono individual');
assertEqual(monthSeries.sleep[3], 90, '4ª SEM sono individual');
assertEqual(monthSeries.sleepScore, 72.5, 'mês sono card');
assertEqual(monthSeries.mood[0], 40, '1ª SEM humor individual');
assertEqual(monthSeries.mood[3], 60, '4ª SEM humor individual');
assert(fullMonth[3]!.dates.includes('2026-11-29'), '4ª SEM inclui dia 29');
assert(fullMonth[3]!.dates.includes('2026-11-30'), '4ª SEM inclui dia 30');

const refSleep = [{ localDate: '2026-11-29', score: 73.54 }];
const refMood = [{ localDate: '2026-11-29', period: 'manha' as const, score: 56.67 }];
const refWeek = wellbeingSeries({
  today: '2026-11-29',
  period: 'semana',
  sleep: refSleep,
  mood: refMood,
  habits: [{ key: '2026-11-29', label: 'Dom', value: 79.22 }],
});
assertEqual(refWeek.habitScore, 79.22, 'ref SEMANA hábitos');
assertEqual(refWeek.sleepScore, 73.54, 'ref SEMANA sono');
assertEqual(refWeek.moodScore, 56.67, 'ref SEMANA humor');
assertEqual(refWeek.habit[6], 79.22, 'ref SEMANA DOM = % individual');
assertEqual(refWeek.sleep[6], 73.54, 'ref SEMANA sono DOM');
assertEqual(refWeek.mood[6], 56.67, 'ref SEMANA humor DOM');

const refMonth = wellbeingSeries({
  today: '2026-11-29',
  period: 'mes',
  sleep: refSleep,
  mood: refMood,
  habits: [{ key: '2026-11-29', label: '29', value: 73.8 }],
});
assertEqual(refMonth.habitScore, 73.8, 'ref MÊS hábitos');
assertEqual(refMonth.habit[3], 73.8, 'ref MÊS 4ª SEM = % individual da semana');
assertEqual(refMonth.sleepScore, 73.54, 'ref MÊS sono');
assertEqual(refMonth.moodScore, 56.67, 'ref MÊS humor');

const refYear = wellbeingSeries({
  today: '2026-11-29',
  period: 'ano',
  sleep: refSleep,
  mood: refMood,
  habits: [{ key: '2026-11-29', label: '29', value: 69.19 }],
});
assertEqual(refYear.habitScore, 69.19, 'ref ANO hábitos');
assertEqual(refYear.habit[10], 69.19, 'ref ANO Nov = % individual do mês');
assertEqual(refYear.sleepScore, 73.54, 'ref ANO sono');
assertEqual(refYear.moodScore, 56.67, 'ref ANO humor');

assertEqual(series.habitScore, 36.36, 'dia habitScore intacto');
assert(series.timed != null, 'dia mantém timed');

// ---------------------------------------------------------------------------
// Fixture obrigatória SEMANA 30/11/2026–06/12/2026
// Pontos = % individual do dia; card/etiqueta = 58/77 = 75,32%
// ---------------------------------------------------------------------------
const fixtureToday = '2026-12-06';
const fixtureDays: { key: string; done: number; planned: number; dayPct: number; acum: number }[] = [
  { key: '2026-11-30', done: 8, planned: 11, dayPct: 72.73, acum: 72.73 },
  { key: '2026-12-01', done: 8, planned: 11, dayPct: 72.73, acum: 72.73 },
  { key: '2026-12-02', done: 9, planned: 11, dayPct: 81.82, acum: 75.76 },
  { key: '2026-12-03', done: 9, planned: 11, dayPct: 81.82, acum: 77.27 },
  { key: '2026-12-04', done: 9, planned: 11, dayPct: 81.82, acum: 78.18 },
  { key: '2026-12-05', done: 8, planned: 11, dayPct: 72.73, acum: 77.27 },
  { key: '2026-12-06', done: 7, planned: 11, dayPct: 63.64, acum: 75.32 },
];

function logsForDay(key: string, done: number, planned: number): HabitLog[] {
  return Array.from({ length: planned }, (_, index) => ({
    dateKey: key,
    habitId: `h${index}`,
    completed: index < done,
  }));
}

const fixtureLogs = fixtureDays.flatMap((day) => logsForDay(day.key, day.done, day.planned));
const fixtureReport = progressReport({
  today: fixtureToday,
  period: 'semana',
  logs: fixtureLogs,
  hydration: [],
  todayRoutine: null,
  habits: [],
  todayHabits: null,
});
assertClose(fixtureReport.semana, 75.32, 'fixture card = 58/77');
assertClose(exactDailyPercent(58, 77)!, 75.32467532467533, '58/77 exact');

const fixtureChart = wellbeingSeries({
  today: fixtureToday,
  period: 'semana',
  sleep: [],
  mood: [],
  habits: fixtureReport.habitPoints,
  habitLogs: fixtureLogs,
});
assertEqual(fixtureChart.labels, ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'], 'eixo SEG…DOM');
for (let index = 0; index < fixtureDays.length; index += 1) {
  const day = fixtureDays[index]!;
  assertClose(fixtureChart.habit[index], day.dayPct, `${day.key} individual ${day.dayPct}`);
  assertClose(
    Math.round((day.done / day.planned) * 100 * 100) / 100,
    day.dayPct,
    `${day.key} dia ${day.dayPct}`,
  );
}
assert(fixtureChart.habit[6] !== fixtureChart.habitScore, 'DOM individual ≠ card consolidado');
assertClose(fixtureChart.habit[6]!, 63.64, 'DOM Y = % individual');
assertClose(fixtureChart.habitScore, 75.32, 'score ≈ 75,32');
assertEqual(fixtureChart.habitScore, fixtureReport.semana, 'chart card = report');
assertClose(exactDailyPercent(58, 77), fixtureChart.habitScore!, 'card = 58/77');

assert(fixtureChart.habit[0] === fixtureChart.habit[1], 'estabilidade SEG→TER');
assert(fixtureChart.habit[1]! < fixtureChart.habit[2]!, 'crescimento TER→QUA');
assert(fixtureChart.habit[4]! > fixtureChart.habit[5]!, 'queda SEX→SÁB');
assert(fixtureChart.habit[5]! > fixtureChart.habit[6]!, 'queda SÁB→DOM');

const incomplete = wellbeingSeries({
  today: '2026-12-03',
  period: 'semana',
  sleep: [],
  mood: [],
  habits: fixtureReport.habitPoints,
  habitLogs: fixtureLogs,
});
assertEqual(incomplete.habit[4], null, 'SEX futuro = null');
assertEqual(incomplete.habit[5], null, 'SÁB futuro = null');
assertEqual(incomplete.habit[6], null, 'DOM futuro = null');
assertClose(incomplete.habit[3]!, 81.82, 'QUI = % individual do dia');
assertClose(incomplete.habitScore!, 77.27, 'card parcial = acum até QUI');
assert(incomplete.habit[3] !== incomplete.habitScore, 'ponta parcial individual ≠ card');

const absence = wellbeingSeries({
  today: '2026-12-06',
  period: 'semana',
  sleep: [{ localDate: '2026-12-04', score: 80 }],
  mood: [{ localDate: '2026-12-04', period: 'manha' as const, score: 60 }],
  habits: [{ key: '2026-12-04', label: 'Sex', value: 50 }],
});
assertEqual(absence.habit[0], null, 'ausência hábitos ≠ 0');
assertEqual(absence.sleep[0], null, 'ausência sono ≠ 0');
assertEqual(absence.mood[0], null, 'ausência humor ≠ 0');
assertEqual(absence.habit[4], 50, '1º dia com dado = % real');
assertEqual(absence.sleep[4], 80, 'sono no dia do registro');
assertEqual(absence.habit[6], null, 'DOM sem dado ≠ carrega SEX');
assertEqual(absence.sleep[6], null, 'DOM sem sono ≠ carrega SEX');

// Integração: habitScore = report; ponta Y = individual (pode diferir).
const reportHabits = [
  { id: 'c', label: 'Correr', pillar: 'corpo' as const, catalogHabitId: 'corpo-atividade' },
  { id: 'm', label: 'Ler', pillar: 'mente' as const, catalogHabitId: 'mente-leitura' },
];
const reportLogs = [
  { dateKey: '2026-11-24', habitId: 'c', completed: true },
  { dateKey: '2026-11-24', habitId: 'm', completed: true },
  { dateKey: '2026-11-25', habitId: 'c', completed: true },
  { dateKey: '2026-11-25', habitId: 'm', completed: false },
  { dateKey: '2026-11-26', habitId: 'c', completed: false },
  { dateKey: '2026-11-26', habitId: 'm', completed: false },
  { dateKey: '2026-11-27', habitId: 'c', completed: true },
  { dateKey: '2026-11-27', habitId: 'm', completed: true },
];
for (const period of ['semana', 'mes', 'ano'] as const) {
  const report = progressReport({
    today: '2026-11-27',
    period,
    logs: reportLogs,
    hydration: [],
    todayRoutine: null,
    habits: reportHabits,
    todayHabits: null,
  });
  const chart = wellbeingSeries({
    today: '2026-11-27',
    period,
    sleep: [],
    mood: [],
    habits: report.habitPoints,
    habitLogs: reportLogs,
  });
  assertEqual(chart.habitScore, report[period], `${period} habitScore = report`);
  const lastHabit = [...chart.habit].reverse().find((value) => value != null) ?? null;
  assert(lastHabit != null, `${period} tem ponta individual`);
  // Com vários dias, consolidado ≠ último intervalo individual.
  if (period === 'semana') {
    assertClose(lastHabit!, 100, 'semana ponta SEX = 2/2');
    assert(lastHabit !== chart.habitScore, 'semana ponta ≠ consolidado');
  }
}

// ANO: dezembro no MÊS = mesmo % no ponto DEZ.
const decMonth = wellbeingSeries({
  today: '2026-12-06',
  period: 'mes',
  sleep: [],
  mood: [],
  habits: fixtureReport.habitPoints,
  habitLogs: fixtureLogs,
});
const decYear = wellbeingSeries({
  today: '2026-12-06',
  period: 'ano',
  sleep: [],
  mood: [],
  habits: fixtureReport.habitPoints,
  habitLogs: fixtureLogs,
});
// Mês dezembro: buckets cobrem 1–6; consolidado do mês ≠ necessariamente 4ª SEM.
assertClose(decMonth.habitScore!, decYear.habit[11]!, 'DEZ no ANO = consolidado do mês dezembro');
assert(decYear.habitScore !== decYear.habit[11], 'consolidado anual pode ≠ ponto DEZ');

console.log('progress-wellbeing-ok');
