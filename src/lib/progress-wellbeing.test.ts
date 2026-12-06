import { progressReport } from '@/lib/progress-view';
import {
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

// Crescimento acumulado ≠ média progressiva: soma/N fixo do período.
const contribOf = (key: string) => ({ '2026-11-23': 40, '2026-11-27': 36.36 }[key] ?? null);
assertEqual(
  cumulativeContribution(['2026-11-23'], ['2026-11-23', '2026-11-27'], contribOf),
  20,
  '1º dia = contribuição/N (não 40)',
);
assertEqual(
  cumulativeContribution(['2026-11-23', '2026-11-27'], ['2026-11-23', '2026-11-27'], contribOf),
  38.18,
  'ponta = média oficial',
);
assertEqual(
  cumulativeContribution(['2026-11-23', '2026-11-24'], ['2026-11-23', '2026-11-27'], contribOf),
  20,
  'dia sem registro mantém acumulado',
);
assertEqual(
  cumulativeContribution(['2026-11-22'], ['2026-11-23', '2026-11-27'], contribOf),
  null,
  'antes do 1º registro = null',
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
// Horários reais distintos por tipo de check-in (manhã 6h, sono ~7h, tarde 15h)
assertEqual(series.timed!.mood![0].fraction, 6 / 24, 'humor manhã em 06h');
assertEqual(series.timed!.sleep![0].fraction, 7 / 24, 'sono ~07h');
assert(series.timed!.mood![0].fraction < series.timed!.mood![1].fraction, 'humor cronológico');
// Ponta do humor = média do card (90); primeiro ponto preserva o check-in real (80)
assertEqual(series.timed!.mood![0].value, 80, 'humor manhã real');
assertEqual(series.timed!.mood![1].value, 90, 'ponta humor = score do card');
assertEqual(series.moodScore, 90, 'card humor');
assertEqual(series.timed!.sleep![0].value, series.sleepScore, 'ponta sono = card');

// Ordem invertida na origem dos dados não pode cruzar a curva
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
// Crescimento acumulado: soma/N do período (N=2). SEG=40/2=20; SEX=(40+36.36)/2.
assertEqual(week.habit[0], 20, 'semana SEG = contribuição/N (não média isolada)');
assertEqual(week.habit[4], 38.18, 'semana SEX = ponta oficial');
assertEqual(week.habit[5], null, 'semana SÁB futuro');
assertEqual(week.habit[6], null, 'semana DOM futuro');
assertEqual(week.habit[4], week.habitScore, 'semana última ponta hábitos = card');
assertEqual(week.sleep[4], week.sleepScore, 'semana última ponta sono = card');
assertEqual(week.mood[4], week.moodScore, 'semana última ponta humor = card');
assertEqual(week.habitScore, 38.18, 'semana hábitos oficiais intactos');
assertEqual(week.sleepScore, 80, 'semana sono média (70+90)/2');
assertEqual(week.moodScore, 90, 'semana humor só dia com registro');
assertEqual(week.habit[1], 20, 'terça sem dado mantém acumulado de SEG');
assertEqual(week.sleep[0], null, 'SEG sem sono ≠ 0');
assertEqual(week.sleep[3], 35, 'QUI sono = 70/2 (crescimento, não 70 isolado)');
assert(week.habit[0]! < week.habit[4]!, 'hábitos sobe ao longo da semana');
assert(week.sleep[3]! < week.sleep[4]!, 'sono sobe com 2º registro');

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
assertEqual(year.habit[10], 70, 'nov = soma/N do ano (60+80)/2');
assertEqual(year.habit[10], year.habitScore, 'ano última ponta hábitos = card');
assertEqual(year.sleep[10], year.sleepScore, 'ano última ponta sono = card');
assertEqual(year.mood[10], year.moodScore, 'ano última ponta humor = card');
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

// MÊS: acumulado até cada agrupamento 1ª–4ª SEM (dias 29–31 na 4ª).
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
// N=4 registros: 1ª=50/4; 2ª=(50+70)/4; 3ª=(50+70+80)/4; 4ª=média oficial.
assertEqual(monthSeries.habit[0], 12.5, '1ª SEM = 50/4 (crescimento, não 50 isolado)');
assertEqual(monthSeries.habit[1], 30, '2ª SEM = (50+70)/4');
assertEqual(monthSeries.habit[2], 50, '3ª SEM = (50+70+80)/4');
assertEqual(monthSeries.habit[3], monthSeries.habitScore, '4ª SEM = card hábitos');
assertEqual(monthSeries.habitScore, 72.5, 'mês hábitos oficiais intactos');
assertEqual(monthSeries.sleep[3], monthSeries.sleepScore, '4ª SEM = card sono');
assertEqual(monthSeries.mood[3], monthSeries.moodScore, '4ª SEM = card humor');
assert(monthSeries.habit[0]! < monthSeries.habit[1]!, 'mês hábitos cresce bucket a bucket');
assert(monthSeries.habit[1]! < monthSeries.habit[2]!, 'mês hábitos 2ª→3ª');
assert(fullMonth[3]!.dates.includes('2026-11-29'), '4ª SEM inclui dia 29');
assert(fullMonth[3]!.dates.includes('2026-11-30'), '4ª SEM inclui dia 30');

// Referências numéricas controladas (layouts SEMANA / MÊS / ANO) — não hardcode de produção.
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
assertEqual(refWeek.habit[6], 79.22, 'ref SEMANA ponta = card');
assertEqual(refWeek.sleep[6], 73.54, 'ref SEMANA sono ponta');
assertEqual(refWeek.mood[6], 56.67, 'ref SEMANA humor ponta');

const refMonth = wellbeingSeries({
  today: '2026-11-29',
  period: 'mes',
  sleep: refSleep,
  mood: refMood,
  habits: [{ key: '2026-11-29', label: '29', value: 73.8 }],
});
assertEqual(refMonth.habitScore, 73.8, 'ref MÊS hábitos');
assertEqual(refMonth.habit[3], 73.8, 'ref MÊS ponta = card');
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
assertEqual(refYear.habit[10], 69.19, 'ref ANO ponta Nov = card');
assertEqual(refYear.sleepScore, 73.54, 'ref ANO sono');
assertEqual(refYear.moodScore, 56.67, 'ref ANO humor');

// DIA permanece intacto (não usa acumulado semanal/mensal/anual).
assertEqual(series.habitScore, 36.36, 'dia habitScore intacto');
assert(series.timed != null, 'dia mantém timed');

// Integração com progressReport: card oficial = última ponta (fonte única).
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
  });
  assertEqual(chart.habitScore, report[period], `${period} habitScore = report`);
  const lastHabit = [...chart.habit].reverse().find((value) => value != null) ?? null;
  assertEqual(lastHabit, chart.habitScore, `${period} última ponta = habitScore`);
}

console.log('progress-wellbeing-ok');
